import { expect, test } from '@playwright/test'

const password = process.env.BACKOFFICE_DEMO_PASSWORD
const ready = process.env.BACKOFFICE_E2E === 'true' && Boolean(password)

test('sandbox managers create and persist a draft within their own organization', async ({
  page,
  request,
}) => {
  test.skip(!ready, 'Requires seeded loopback Supabase sandbox')
  test.setTimeout(60_000)
  await page.goto('/fr/backoffice')
  await page.getByLabel('Adresse e-mail').fill('gestion-a@example.com')
  await page.getByLabel('Mot de passe', { exact: true }).fill(password ?? '')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/backoffice\/demo-a$/)
  await page.getByRole('link', { name: 'Équipe', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Équipe de l’organisation' })).toBeVisible()
  await expect(page.getByText('gestion-a@example.com', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Retour aux scrutins' }).click()
  await page.getByRole('link', { name: 'Identité de l’organisation' }).click()
  await page.getByLabel('Nom d’affichage').fill('Organisation de recette')
  await page.getByLabel('Couleur d’accentuation').fill('#fbf5e8')
  await page.getByLabel('Logo de l’organisation').setInputFiles('public/icons/pv-192.png')
  await page.getByRole('button', { name: 'Enregistrer l’identité' }).click()
  await expect(page.getByRole('status')).toContainText('Identité enregistrée.')
  await page.getByRole('link', { name: 'Retour aux scrutins' }).click()

  await page.getByRole('link', { name: 'Créer un scrutin' }).click()
  await expect(page.getByText(/Le titre suffit pour enregistrer le brouillon/)).toBeVisible()
  const title = 'Scrutin fictif ' + Date.now()
  await page.getByLabel('Titre du scrutin').fill(title)
  await page.getByLabel('Date de début prévue').fill('2030-06-01')
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status')).toContainText('Brouillon enregistré')
  const preparation = page.getByRole('region', { name: 'Préparer le scrutin' })
  await page.setViewportSize({ width: 360, height: 800 })
  await expect(preparation).toBeVisible()
  expect(await preparation.evaluate((panel) => panel.scrollWidth)).toBeLessThanOrEqual(
    await preparation.evaluate((panel) => panel.clientWidth + 1),
  )
  const continueWithDates = preparation.getByRole('link', { name: 'Continuer — Fixer les dates' })
  await expect(continueWithDates).toHaveAttribute('href', '#draft-details')
  await expect(
    preparation.getByRole('listitem').filter({ hasText: 'Fixer les dates' }),
  ).toContainText('Renseignez les dates de début et de fin')
  await expect(
    preparation.getByRole('listitem').filter({ hasText: 'Ajouter les électeurs' }),
  ).toContainText('Ajoutez au moins un électeur éligible.')
  await continueWithDates.press('Enter')
  await expect(page.locator('#draft-details')).toBeFocused()
  await page.setViewportSize({ width: 1280, height: 900 })
  const direct = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Retour aux scrutins' }).first().click()
  await expect(page.getByRole('heading', { name: 'Brouillons à préparer' })).toBeVisible()
  const drafts = page.getByRole('region', { name: 'Brouillons à préparer' })
  await expect(drafts.getByRole('listitem').filter({ hasText: title })).toContainText(
    'fin à définir',
  )
  const recentActivity = page.getByRole('region', { name: 'Activité récente de l’organisation' })
  await expect(recentActivity.getByRole('link', { name: title, exact: true })).toHaveAttribute(
    'href',
    `${direct}#draft-activity`,
  )
  await drafts.getByRole('link', { name: title, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  const englishDraft = direct.replace(/^\/fr\//, '/en/')
  const workspaceHeader = page.getByRole('banner')
  await workspaceHeader.getByRole('link', { name: 'English', exact: true }).click()
  await expect(page).toHaveURL(new URL(englishDraft, page.url()).href)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  await workspaceHeader.getByRole('link', { name: 'Français', exact: true }).click()
  await expect(page).toHaveURL(new URL(direct, page.url()).href)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  const otherTab = await page.context().newPage()
  try {
    await otherTab.goto(direct)
    await otherTab.getByLabel('Titre du scrutin').fill(title + ' modifié')
    await otherTab.getByLabel('Date de fin prévue').fill('2030-06-02')
    await otherTab.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
    await expect(otherTab.getByRole('heading', { level: 1 })).toHaveText(title + ' modifié')
  } finally {
    await otherTab.close()
  }
  await page.getByLabel('Titre du scrutin').fill(title + ' ancien onglet')
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Le brouillon a changé' })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Recharger le brouillon' }).click()
  await expect(page).toHaveURL(new URL(direct, page.url()).href)
  await expect(page.getByLabel('Titre du scrutin')).toHaveValue(title + ' modifié')
  await expect(page.getByLabel('Date de fin prévue')).toHaveValue('2030-06-02')
  await expect(
    preparation.getByRole('listitem').filter({ hasText: 'Fixer les dates' }),
  ).toContainText('Vérifié')
  await expect(
    preparation.getByRole('link', { name: 'Continuer — Composer le bulletin' }),
  ).toHaveAttribute('href', '#ballot')

  const newContest = page.locator('details').filter({ hasText: 'Ajouter un poste ou une question' })
  await newContest.getByLabel('Intitulé').fill('Présidence')
  await newContest.getByRole('button', { name: 'Ajouter au bulletin' }).click()
  await expect(page.locator('summary').filter({ hasText: 'Présidence' })).toBeVisible()
  await page.reload()
  const presidency = page.locator('details').filter({
    has: page.locator('summary').filter({ hasText: /^1\. Présidence$/ }),
  })
  await presidency.locator(':scope > summary').click()
  await expect(presidency.getByLabel('Intitulé')).toHaveValue('Présidence')
  await presidency
    .locator('summary')
    .filter({ hasText: /^Ajouter un candidat$/ })
    .click()
  await presidency.getByLabel('Nom du candidat').fill('Candidature fictive')
  await presidency.getByRole('button', { name: 'Ajouter un candidat' }).click()
  await expect(presidency.getByText('1. Candidature fictive', { exact: true })).toBeVisible()
  await page.reload()
  await expect(presidency.getByText('1. Candidature fictive', { exact: true })).toBeVisible()
  const preview = page.getByRole('region', { name: 'Aperçu du bulletin' })
  await expect(preview.getByText('Organisation de recette', { exact: true })).toBeVisible()
  await expect(preview.locator('img')).toHaveJSProperty('naturalWidth', 192)
  await expect(preview.getByText(/moins de deux choix/)).toBeVisible()
  await expect(
    preparation.getByRole('listitem').filter({ hasText: 'Composer le bulletin' }),
  ).toContainText('À compléter')
  await expect(
    preparation.getByRole('listitem').filter({ hasText: 'Ajouter les électeurs' }),
  ).toContainText('À compléter')
  const candidate = preview.getByRole('radio', { name: 'Candidature fictive' })
  await candidate.check()
  await expect(candidate).toBeChecked()
  await preview.getByRole('button', { name: 'Effacer les sélections d’essai' }).click()
  await expect(candidate).not.toBeChecked()
  await page.goto(`${direct}#ballot-preview`)
  await expect(presidency).toHaveJSProperty('open', false)
  await preview.getByRole('link', { name: 'Présidence', exact: true }).click()
  await expect(page).toHaveURL(/\?poste=[\da-f-]+#contest-[\da-f-]+$/)
  await expect(presidency).toHaveJSProperty('open', true)
  await expect(presidency.getByLabel('Intitulé')).toHaveValue('Présidence')
  const voterList = page.getByRole('region', { name: 'Liste électorale' })
  await voterList.getByLabel('Adresses e-mail').fill('electeur@example.com\nELECTEUR@example.com')
  await voterList.getByRole('button', { name: 'Vérifier la liste' }).click()
  await expect(voterList.getByText('Doublons dans la saisie : 1.')).toBeVisible()
  await voterList.getByRole('button', { name: 'Ajouter à la liste' }).click()
  const voter = voterList.getByRole('listitem').filter({ hasText: 'electeur@example.com' })
  await expect(voter.getByText('Éligible', { exact: true })).toBeVisible()
  await voter.getByRole('button', { name: 'Retirer l’éligibilité' }).click()
  await expect(voter.getByText('Non éligible', { exact: true })).toBeVisible()
  await voterList
    .locator('summary')
    .filter({ hasText: /^Rechercher dans la liste$/ })
    .click()
  await voterList.getByLabel('Adresse ou fragment d’adresse').fill('ELECTEUR@')
  await voterList.getByRole('button', { name: 'Rechercher un électeur' }).click()
  const voterSearchLink = voterList.getByRole('link', { name: 'electeur@example.com' })
  await expect(voterSearchLink).toHaveAttribute('href', /\?liste=1#voter-/)
  await voterSearchLink.click()
  const rosterRow = voterList
    .locator('li[id^="voter-"]')
    .filter({ hasText: 'electeur@example.com' })
  await rosterRow
    .locator('summary')
    .filter({ hasText: /^Corriger l’adresse$/ })
    .click()
  await rosterRow.getByLabel('Nouvelle adresse e-mail').fill('electeur-corrige@example.com')
  await rosterRow.getByRole('button', { name: 'Enregistrer l’adresse' }).click()
  const correctedRow = voterList
    .locator('li[id^="voter-"]')
    .filter({ hasText: 'electeur-corrige@example.com' })
  await expect(correctedRow.getByText('Non éligible', { exact: true })).toBeVisible()
  await voterList.getByRole('link', { name: 'Éligibles uniquement', exact: true }).click()
  await expect(correctedRow).toHaveCount(0)
  await voterList.getByRole('link', { name: 'Tous les électeurs', exact: true }).click()
  await expect(correctedRow).toBeVisible()
  const rules = page.getByRole('region', { name: 'Règles électorales' })
  await rules.getByLabel('Quorum en pourcentage').fill('60')
  await rules.getByLabel('Autoriser le bulletin blanc').check()
  await rules.getByLabel('Compter le bulletin blanc dans le quorum').check()
  await rules.getByLabel('Départage en cas d’égalité').selectOption('runoff')
  await rules.getByRole('button', { name: 'Enregistrer les règles' }).click()
  await expect(rules.getByRole('status')).toContainText('Règles enregistrées.')
  await page.reload()
  await expect(rules.getByLabel('Quorum en pourcentage')).toHaveValue('60')
  await expect(rules.getByLabel('Compter le bulletin blanc dans le quorum')).toBeChecked()

  const messages = page.getByRole('region', { name: 'Communications du scrutin' })
  const invitation = messages.locator('details').filter({
    has: page.locator('summary').filter({ hasText: /^Invitation à voter$/ }),
  })
  await invitation.locator('summary').click()
  await invitation.getByLabel('Objet du message').fill('Invitation à {{election}}')
  const unsavedMessage = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.type()).toBe('beforeunload')
    await dialog.dismiss()
  })
  await messages.getByRole('navigation', { name: 'Langue du message' })
    .getByRole('link', { name: 'English' }).click()
  await unsavedMessage
  await expect(invitation.getByLabel('Objet du message')).toHaveValue('Invitation à {{election}}')
  await invitation.getByRole('button', { name: 'Aperçu du message' }).click()
  await expect(
    invitation.getByRole('heading', { name: `Invitation à ${title} modifié` }),
  ).toBeVisible()
  const emailPreviewDownload = page.waitForEvent('download')
  await invitation.getByRole('button', { name: 'Télécharger l’aperçu texte (.eml)' }).click()
  expect((await emailPreviewDownload).suggestedFilename()).toBe('plateformevote-apercu.eml')
  const mailbox = process.env.BACKOFFICE_TEST_MAIL_URL
  if (mailbox) {
    await invitation.getByRole('button', { name: 'Envoyer à la boîte de recette locale' }).click()
    await expect(invitation.getByText('Message reçu par la boîte de recette locale.')).toBeVisible()
    const response = await request.get(new URL('/api/v1/messages', mailbox).href)
    expect(response.ok()).toBe(true)
    const messages = (await response.json()).messages as { ID: string; Subject: string }[]
    const received = messages.find(
      (message) => message.Subject === `[RECETTE] Invitation à ${title} modifié`,
    )
    expect(received).toBeDefined()
    const body = await request.get(new URL(`/view/${received?.ID}.txt`, mailbox).href)
    expect(body.ok()).toBe(true)
    expect(await body.text()).toContain(title + ' modifié')
  }
  await invitation.getByRole('button', { name: 'Enregistrer le message' }).click()
  await expect(invitation.getByText('Message enregistré.', { exact: true })).toBeVisible()
  await page.reload()
  await invitation.locator('summary').click()
  await expect(invitation.getByLabel('Objet du message')).toHaveValue('Invitation à {{election}}')

  const branding = page.getByRole('region', { name: 'Présentation du scrutin' })
  await branding.getByLabel('Nom d’affichage').fill('Bureau de recette')
  await branding.getByRole('button', { name: 'Enregistrer la présentation' }).click()
  await expect(branding.getByRole('status')).toContainText('Présentation enregistrée.')
  await expect(preview.getByText('Bureau de recette', { exact: true })).toBeVisible()
  await page.reload()
  await expect(branding.getByLabel('Nom d’affichage')).toHaveValue('Bureau de recette')

  await page
    .locator('summary')
    .filter({ hasText: /^Dupliquer la configuration$/ })
    .click()
  await page.getByLabel('Titre du nouveau brouillon').fill(`Copie ${title}`)
  await page.getByRole('button', { name: 'Créer une copie' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Copie ${title}`)
  await expect(page.getByLabel('Date de début prévue')).toHaveValue('')
  await expect(voterList.getByText('electeur@example.com', { exact: true })).toHaveCount(0)
  await expect(preview.getByRole('radio', { name: 'Candidature fictive' })).toBeVisible()
  await expect(preview.getByText('Bureau de recette', { exact: true })).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Archiver le brouillon' }).click()
  await expect(page.getByRole('button', { name: 'Restaurer le brouillon' })).toBeVisible()
  await expect(page.getByLabel('Titre du scrutin')).toHaveCount(0)
  await page.getByRole('link', { name: 'Archives', exact: true }).click()
  await page.getByRole('link', { name: `Copie ${title}`, exact: true }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Restaurer le brouillon' }).click()
  await expect(page.getByLabel('Titre du scrutin')).toHaveValue(`Copie ${title}`)
  const activity = page.getByRole('region', { name: 'Historique du brouillon' })
  await expect(activity.getByText('Brouillon restauré', { exact: true })).toBeVisible()
  await expect(activity.getByText('Brouillon archivé', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Retour aux scrutins' }).first().click()
  await page.getByLabel('Rechercher par titre').fill(`copie ${title.toLowerCase()}`)
  await page.getByLabel('Calendrier', { exact: true }).selectOption('incomplete')
  await page.getByRole('button', { name: 'Appliquer les filtres' }).click()
  await expect(page.getByRole('link', { name: `Copie ${title}`, exact: true })).toBeVisible()
  await page.getByLabel('Calendrier', { exact: true }).selectOption('complete')
  await page.getByRole('button', { name: 'Appliquer les filtres' }).click()
  await expect(page.getByText('Aucun brouillon ne correspond à ces filtres')).toBeVisible()
  await page.getByRole('link', { name: 'Effacer les filtres' }).click()
  await page.getByRole('link', { name: 'Créer un scrutin' }).click()
  await page.getByLabel('Titre du scrutin').fill(`Consultation fictive ${Date.now()}`)
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  const ballot = page.getByRole('region', { name: 'Postes et questions' })
  await ballot.getByRole('button', { name: 'Consultation Oui / Non' }).click()
  const seededPreview = page.getByRole('region', { name: 'Aperçu du bulletin' })
  await expect(seededPreview.getByRole('radio', { name: 'Oui', exact: true })).toBeVisible()
  await expect(seededPreview.getByRole('radio', { name: 'Non', exact: true })).toBeVisible()
  const simulation = seededPreview.getByRole('region', { name: 'Simulation de dépouillement' })
  await simulation.getByLabel('Nombre d’électeurs fictifs').fill('2')
  await seededPreview.getByRole('radio', { name: 'Oui', exact: true }).check()
  await simulation.getByRole('button', { name: 'Ajouter un bulletin fictif' }).click()
  await seededPreview.getByRole('radio', { name: 'Non', exact: true }).check()
  await simulation.getByRole('button', { name: 'Ajouter un bulletin fictif' }).click()
  await expect(simulation.getByText(/Égalité au seuil de classement/)).toBeVisible()
  const download = page.waitForEvent('download')
  await simulation.getByRole('button', { name: 'Télécharger les résultats fictifs (CSV)' }).click()
  expect((await download).suggestedFilename()).toBe('plateformevote-simulation.csv')
  await page.reload()
  await expect(simulation.getByText(/Égalité au seuil de classement/)).toHaveCount(0)
  await expect(ballot.getByRole('button', { name: 'Consultation Oui / Non' })).toHaveCount(0)

  await expect(page.getByRole('link', { name: 'Changer d’espace' })).toHaveCount(0)
  await page.locator('summary').filter({ hasText: 'Compte' }).click()
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/connexion$/)
  await page.getByLabel('Adresse e-mail').fill('gestion-b@example.com')
  await page.getByLabel('Mot de passe', { exact: true }).fill(password ?? '')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/backoffice\/demo-b$/)
  expect((await page.goto('/fr/backoffice/demo-b/identite'))?.status()).toBe(404)
  expect((await page.goto('/fr/backoffice/demo-b/equipe'))?.status()).toBe(404)
  await page.goto('/fr/backoffice/demo-b')
  await expect(page.getByRole('link', { name: title + ' modifié' })).toHaveCount(0)
  await expect(recentActivity.getByRole('link', { name: title + ' modifié' })).toHaveCount(0)
  expect((await page.goto(direct))?.status()).toBe(404)
  expect((await page.goto(direct.replace('/demo-a/', '/demo-b/')))?.status()).toBe(404)
})

test('the public configuration does not show sandbox credentials', async ({ page }) => {
  test.skip(
    process.env.BACKOFFICE_E2E === 'true' || process.env.WORKSPACE_ONBOARDING_ENABLED === 'true',
    'This check applies with both backoffice modes disabled',
  )
  await page.goto('/fr/backoffice/connexion')
  await expect(page.getByRole('heading', { name: 'Backoffice de démonstration' })).toBeVisible()
  await expect(page.getByLabel('Mot de passe', { exact: true })).toHaveCount(0)
})
