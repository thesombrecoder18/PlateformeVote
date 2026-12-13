#!/usr/bin/env bash
set -Eeuo pipefail
trap 'printf "::error file=scripts/verify-belenios-revote.sh,line=%s::La vérification synthétique a échoué.\n" "$LINENO"' ERR
umask 077

# All inputs are synthetic. Cryptographic operations use belenios-tool exclusively.
work="$(mktemp -d)"
trap 'cd /; rm -rf -- "$work"' EXIT
cd "$work"

cat > voters.txt <<'EOF'
alice@example.com,alice,1
bob@example.com,bob,1
camille@example.com,camille,1
dominique@example.com,dominique,1
EOF

cat > template.json <<'EOF'
{
  "name": "PlateformeVote synthetic revote",
  "description": "Test only",
  "questions": [
    {"question":"Consultation","answers":["Oui","Non"],"min":0,"max":1},
    {"question":"Présidence","answers":["A","B"],"blank":true,"min":1,"max":1}
  ]
}
EOF

setup_election() {
  uuid="$(belenios-tool setup generate-token)"
  belenios-tool setup generate-credentials --uuid "$uuid" --group Ed25519 --file voters.txt >/dev/null
  mv -- ./*.pubcreds public_creds.json
  mv -- ./*.privcreds private_creds.json
  belenios-tool setup generate-trustee-key --group Ed25519 >/dev/null
  belenios-tool setup generate-trustee-key --group Ed25519 >/dev/null
  cat ./*.pubkey > public_keys.jsons
  belenios-tool setup make-trustees >/dev/null
  belenios-tool setup make-election --uuid "$uuid" --group Ed25519 --template template.json >/dev/null
  belenios-tool archive init >/dev/null
  rm -- election.json trustees.json public_creds.json
  frozen_setup > frozen-setup.json
}

frozen_setup() {
  belenios-tool election compute-checksums |
    jq -ce '{election, public_credentials, num_voters} |
      select((.election | type == "string") and
             (.public_credentials | type == "string") and
             (.num_voters | type == "number"))'
}

setup_election

generate_ballot() {
  local voter="$1"
  local choices="$2"
  jq -er --arg voter "$voter" '.[$voter]' private_creds.json > credential
  printf '%s\n' "$choices" > choices.json
  belenios-tool election generate-ballot --privcred credential --choice choices.json > ballot.json
}

submit() {
  generate_ballot "$@"
  belenios-tool election verify-ballot --ballot ballot.json >/dev/null
  belenios-tool archive add-event --type=Ballot < ballot.json
}

require_invalid_choices() {
  local choices="$1"
  local constraint="$2"
  if generate_ballot dominique "$choices" 2> rejected.log &&
    belenios-tool election verify-ballot --ballot ballot.json > rejected.log 2>&1; then
    printf '::error::A ballot violating %s was accepted.\n' "$constraint"
    return 1
  fi
  printf 'Invalid ballot rejected (%s).\n' "$constraint"
}

verify_result() (
  local directory="$1"
  local expected="$2"
  local key_directory="$PWD"
  cd "$directory"
  belenios-tool archive add-event --type=EndBallots </dev/null
  belenios-tool election compute-encrypted-tally | belenios-tool archive add-event --type=EncryptedTally
  local index=1
  for key in "$key_directory"/*.privkey; do
    belenios-tool election decrypt --privkey "$key" --trustee-id "$index" |
      belenios-tool archive add-event --type=PartialDecryption
    index=$((index + 1))
  done
  belenios-tool election compute-result > result.json
  belenios-tool archive add-event --type=Result < result.json
  belenios-tool election verify >/dev/null
  if [ "$(frozen_setup)" != "$(cat "$key_directory/frozen-setup.json")" ]; then
    echo '::error::Les empreintes du bulletin ou des justificatifs gelés ont changé.'
    return 1
  fi
  belenios-tool election compute-ballot-summary | jq -e 'type == "array" and length == 3' >/dev/null
  jq -e --argjson expected "$expected" '.result | map(map(tonumber)) == $expected' result.json >/dev/null
)

# Validate the control ballot with the same credential without adding it to the archive.
generate_ballot dominique '[[1,0],[0,1,0]]'
belenios-tool election verify-ballot --ballot ballot.json >/dev/null
require_invalid_choices '[[1,1],[0,1,0]]' 'consultation maximum'
require_invalid_choices '[[1,0],[0,0,0]]' 'presidency minimum'
require_invalid_choices '[[1,0],[1,1,0]]' 'blank combined with a candidate'

submit alice '[[1,0],[0,1,0]]'
submit bob '[[1,0],[0,1,0]]'
submit camille '[[0,0],[1,0,0]]'
mkdir baseline
cp "$uuid.bel" baseline/
verify_result baseline '[[2,0],[1,2,0]]'
echo 'Référence vérifiée avec trois bulletins pour quatre électeurs fictifs.'

submit alice '[[0,1],[0,0,1]]'
verify_result . '[[1,1],[1,1,1]]'
echo 'Le nouveau bulletin remplace le premier dans le résultat vérifié.'

if [ -n "${BELENIOS_SYNTHETIC_RESULT:-}" ]; then
  belenios-tool election compute-ballot-summary |
    jq --argjson eligible "$(wc -l < voters.txt)" --slurpfile tally result.json '{
      eligible: $eligible,
      submitted: length,
      questions: ($tally[0].result | map(map(tonumber)))
    }' > "$BELENIOS_SYNTHETIC_RESULT"
fi

# The same per-question totals can describe different numbers of wholly blank ballots.
(
  mkdir blank-ambiguity
  cp voters.txt blank-ambiguity/
  jq '.questions |= map(. + {blank: true, min: 1})' template.json > blank-ambiguity/template.json
  cd blank-ambiguity
  setup_election
  mkdir whole-blank mixed-blank
  cp "$uuid.bel" mixed-blank/

  submit alice '[[1,0,0],[1,0,0]]'
  submit bob '[[0,1,0],[0,1,0]]'
  submit camille '[[0,0,1],[0,0,1]]'
  mv "$uuid.bel" whole-blank/
  verify_result whole-blank '[[1,1,1],[1,1,1]]'

  mv "mixed-blank/$uuid.bel" .
  submit alice '[[1,0,0],[0,1,0]]'
  submit bob '[[0,1,0],[1,0,0]]'
  submit camille '[[0,0,1],[0,0,1]]'
  mv "$uuid.bel" mixed-blank/
  verify_result mixed-blank '[[1,1,1],[1,1,1]]'
  echo 'Deux archives valides ont les mêmes agrégats avec un ou zéro bulletin entièrement blanc.'
)
