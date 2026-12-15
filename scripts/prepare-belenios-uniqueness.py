"""Extend only the upstream Firefox test driver in the disposable checkout."""

from pathlib import Path


def replace(path, before, after):
    source = path.read_text(encoding="utf-8")
    if source.count(before) != 1:
        raise ValueError(f"Unexpected upstream test driver: {path}")
    path.write_text(source.replace(before, after), encoding="utf-8")


driver = Path("tests/webdriver")
replace(
    driver / "admin.ml",
    "  let setup_election () =",
    '''  let check_frozen_voters id =
    let@ session = with_admin ~id () in
    let* _ = session#execute ~args:[ `String id ] ~script:
      {|const path = "/api/elections/" + encodeURIComponent(arguments[0]) + "/voters";
        window.recetteVoterFreeze = "pending";
        (async () => {
          const session = await fetch("/api-token");
          if (session.status !== 200) return "session-" + session.status;
          const headers = { Authorization: "Bearer " + await session.text() };
          const before = await fetch(path, { headers, cache: "no-store" });
          if (before.status !== 200) return "initial-read-" + before.status;
          const original = await before.text();
          const proposed = [...JSON.parse(original), "freeze-check@example.org"];
          const edit = await fetch(path, {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify(proposed)
          });
          if (edit.status !== 405) return "update-" + edit.status;
          const after = await fetch(path, { headers, cache: "no-store" });
          if (after.status !== 200) return "final-read-" + after.status;
          return await after.text() === original ? "frozen" : "list-changed";
        })().then(result => { window.recetteVoterFreeze = result; },
                   () => { window.recetteVoterFreeze = "request-failed"; });|}
    in
    let rec wait remaining =
      let* result = session#execute ~args:[] ~script:{|return window.recetteVoterFreeze;|} in
      match result with
      | Some (`String "frozen") ->
          Printf.printf "Opened election voter list is frozen\\n%!";
          Lwt.return_unit
      | Some (`String state) when state <> "pending" ->
          Lwt.fail_with ("Voter list freeze check: " ^ state)
      | _ when remaining > 0 ->
          let* () = Lwt_unix.sleep 0.25 in
          wait (remaining - 1)
      | _ -> Lwt.fail_with "Voter list freeze check timed out"
    in
    wait 40

  let setup_election () =''',
)
replace(
    driver / "admin.mli",
    "  val setup_election : unit -> election_params Lwt.t",
    """  val setup_election : unit -> election_params Lwt.t
  val check_frozen_voters : string -> unit Lwt.t""",
)
replace(
    driver / "vote.ml",
    "    let* () = session#click_on_last_button in",
    '''    let* _ = session#execute ~args:[] ~script:
      {|window.addEventListener("message", ({ origin, data }) => {
          if (origin !== location.origin ||
              typeof data?.belenios?.confirmation !== "string") return;
          try {
            const [kind, detail] = JSON.parse(data.belenios.confirmation);
            if (kind === "Ok") {
              window.recetteCastOutcome = typeof detail?.hash === "string" && /^[0-9a-f]{64}$/.test(detail.hash)
                ? "accepted:" + detail.hash : "missing-acceptance-hash";
            }
            else if (kind === "Error") {
              const code = Array.isArray(detail) ? detail[0] : detail;
              const allowed = [
                "DuplicateBallot", "ExpiredBallot", "InvalidBallot",
                "InvalidCredential", "NonCanonical", "RevoteNotAllowed",
                "SerializationError", "UsedCredential", "WrongCredential",
                "WrongUsername", "WrongWeight", "UnauthorizedVoter",
                "ElectionClosed", "UnexpectedResponse"
              ];
              window.recetteCastOutcome = allowed.includes(code)
                ? { ExpiredBallot: "expired", RevoteNotAllowed: "denied" }[code] || code
                : "unrecognized-server-error";
            } else window.recetteCastOutcome = "unrecognized-server-result";
          } catch { window.recetteCastOutcome = "invalid-server-result"; }
        });|}
    in
    let* () = session#click_on_last_button in''',
)
replace(
    driver / "vote.ml",
    "  let auth_password ~username ~password session =",
    """  let auth_password_at_barrier ~before_submit ~username ~password session =""",
)
replace(
    driver / "vote.ml",
    '    let* () = session#fill_with ~selector:"#password" password in\n'
    '    session#click_on ~selector:"input[type=submit]"',
    '''    let* () = session#fill_with ~selector:"#password" password in
    let* () = before_submit () in
    session#click_on ~selector:"input[type=submit]"

  let auth_password ~username ~password =
    auth_password_at_barrier ~before_submit:Lwt.return ~username ~password''',
)
replace(
    driver / "vote.ml",
    "  let vote ~voter ~credential ~auth =",
    "  let run_vote ~webdriver ~select_first ~finish ~voter ~credential ~auth =",
)
replace(
    driver / "vote.ml",
    "Lwt_list.iteri_s (fun i q -> answer_question session i q) config.questions",
    '''Lwt_list.iteri_s (fun i q ->
        if select_first && i = 0 then (
          let* () = session#click_on ~selector:"label[for=question_0__choice_0]" in
          session#click_on ~selector:".vote-navigation__next-button")
        else answer_question session i q) config.questions''',
)
replace(
    driver / "vote.ml",
    "    let* () = auth session in\n    Lwt.return_unit",
    '''    let* () = auth session in
    finish session

  let vote = run_vote ~webdriver ~select_first:false ~finish:(fun _ -> Lwt.return_unit)

  let vote_outcome = run_vote ~finish:(fun session ->
    let rec wait remaining =
      let* result = session#execute ~args:[] ~script:
        {|if (window.recetteCastOutcome) return "server:" + window.recetteCastOutcome;
          const text = document.body.innerText.toLowerCase();
          if (document.querySelector("#ballot_tracker")) return "accepted";
          if (text.includes("you are not allowed to revote")) return "denied";
          if (text.includes("your ballot has expired")) return "expired";
          if (text.includes("already been used")) return "credential-used";
          if (text.includes("your ballot has already been accepted")) return "duplicate-ballot";
          if (text.includes("server responded unexpectedly")) return "unexpected-response";
          if (document.querySelector("#authentication-done")) return "confirmation-without-outcome";
          if (document.querySelector("#password")) return "password-form";
          if (text.includes("authentication")) return "waiting-for-authentication";
          return "other-page";|}
      in
      match result with
      | Some (`String state) when String.starts_with ~prefix:"server:" state ->
          Lwt.return (String.sub state 7 (String.length state - 7))
      | Some (`String ("accepted" | "denied" | "expired" as outcome)) -> Lwt.return outcome
      | _ when remaining > 0 ->
          let* () = Lwt_unix.sleep 0.25 in
          wait (remaining - 1)
      | Some (`String state) -> Lwt.return state
      | _ -> Lwt.return "missing-webdriver-result"
    in
    wait 80)''',
)
replace(
    driver / "vote.mli",
    "  val auth_email : username:string -> authenticator",
    """  val auth_email : username:string -> authenticator
  val auth_password_at_barrier :
    before_submit:(unit -> unit Lwt.t) ->
    username:string -> password:string -> authenticator
  val vote_outcome :
    webdriver:string ->
    select_first:bool ->
    voter:string -> credential:string -> auth:authenticator -> string Lwt.t""",
)
replace(
    driver / "main.ml",
    "  let module Vote = Vote.Make (Config) in\n  let* () =",
    """  let module Vote = Vote.Make (Config) in
  let uniqueness = Sys.getenv_opt "BELENIOS_UNIQUENESS" in
  let* () =
    match uniqueness, auth, voters with
    | Some scenario, Password, [ voter ] ->
        let* () = Admin.check_frozen_voters e.id in
        let required = function Some value -> value | None -> failwith "Missing test mail" in
        let credential = required (Emails.extract_credential emails voter) in
        let password = required (Emails.extract_password emails voter) in
        let remaining = ref 2 in
        let ready, release = Lwt.wait () in
        let before_submit () =
          if scenario <> "concurrent" then Lwt.return_unit
          else (
            decr remaining;
            if !remaining = 0 then Lwt.wakeup_later release ();
            Lwt.protected ready)
        in
        let submit select_first =
          let auth = Vote.auth_password_at_barrier ~before_submit ~username:voter ~password in
          let webdriver = if select_first then "http://127.0.0.1:4445" else Config.webdriver in
          Vote.vote_outcome ~webdriver ~select_first ~voter ~credential ~auth
        in
        let* outcomes =
          (if scenario = "concurrent" then Lwt_list.map_p else Lwt_list.map_s)
            submit [ false; true ]
        in
        let expected =
          match scenario with
          | "concurrent" -> [ "accepted"; "expired" ]
          | "deny-revote" -> [ "accepted"; "denied" ]
          | "default" -> [ "accepted"; "accepted" ]
          | _ -> failwith "Unknown uniqueness scenario"
        in
        let acceptance_hash outcome =
          let prefix = "accepted:" in
          let length = String.length prefix in
          if String.starts_with ~prefix outcome && String.length outcome > length then
            Some (String.sub outcome length (String.length outcome - length))
          else None
        in
        let statuses = List.map (fun outcome ->
          match acceptance_hash outcome with Some _ -> "accepted" | None -> outcome
        ) outcomes in
        Printf.printf "Ballot outcomes (%s): %s\\n%!" scenario (String.concat ", " statuses);
        if List.sort compare statuses <> expected then failwith "Unexpected ballot outcomes";
        let hash =
          match List.find_map acceptance_hash (List.rev outcomes) with
          | Some hash -> hash
          | None -> failwith "Missing last acceptance hash"
        in
        Out_channel.with_open_text (Sys.getenv "BELENIOS_ACCEPTANCE_FILE")
          (fun file -> output_string file (hash ^ "\\n"));
        check ()
    | Some _, _, _ -> failwith "Uniqueness requires one synthetic password voter"
    | None, _, _ ->
  """,
)
replace(
    driver / "main.ml",
    "    match auth with\n    | Email -> Lwt.return_unit",
    """    match uniqueness, auth with
    | Some _, _ | None, Email -> Lwt.return_unit""",
)
replace(
    driver / "main.ml",
    "    | Password ->\n        let voter = List.hd voters",
    "    | None, Password ->\n        let voter = List.hd voters",
)
