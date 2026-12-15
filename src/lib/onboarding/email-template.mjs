const messages = {
  fr: {
    password_recovery: [
      'Réinitialisez votre mot de passe PlateformeVote',
      'Choisir un nouveau mot de passe',
      'Utilisez ce lien à usage unique pour choisir un nouveau mot de passe pour votre compte.',
    ],
    verify: [
      'Confirmez votre demande d’espace',
      'Confirmer la demande',
      'Confirmez votre adresse pour transmettre votre dossier à notre équipe. Le lien est valable 24 heures.',
    ],
    invitation: [
      'Votre invitation PlateformeVote',
      'Ouvrir l’invitation',
      'Vous êtes invité à rejoindre PlateformeVote. Utilisez votre adresse invitée pour accéder à votre espace.',
    ],
    administrator: [
      'Votre invitation à l’administration',
      'Ouvrir l’invitation',
      'Votre adresse e-mail est votre identifiant. Après confirmation, vous pourrez définir votre mot de passe et configurer la vérification en deux étapes.',
    ],
    activate: [
      'Activez votre accès PlateformeVote',
      'Confirmer mon adresse',
      'Confirmez votre adresse e-mail pour poursuivre l’activation de votre accès.',
    ],
    workspace_approved: [
      'Votre espace PlateformeVote est prêt',
      'Accéder à mon espace',
      'Votre demande a été approuvée. Utilisez ce lien pour activer votre accès et rejoindre votre organisation.',
    ],
    team_invitation: [
      'Vous êtes invité à gérer des scrutins',
      'Rejoindre l’équipe',
      'Votre organisation vous invite à rejoindre son équipe comme gestionnaire de scrutin. Utilisez l’adresse e-mail qui a reçu cette invitation.',
    ],
    needs_information: [
      'Votre demande nécessite des compléments',
      'Compléter mon dossier',
      'Notre équipe a besoin des précisions ci-dessous pour poursuivre l’examen de votre demande.',
    ],
    rejected: [
      'Décision concernant votre demande d’espace',
      null,
      'Votre demande a été examinée et votre espace ne sera pas activé. Voici le motif de la décision.',
    ],
  },
  en: {
    password_recovery: [
      'Reset your PlateformeVote password',
      'Choose a new password',
      'Use this one-time link to choose a new password for your account.',
    ],
    verify: [
      'Confirm your workspace request',
      'Confirm request',
      'Confirm your email address to send your request to our team. This link is valid for 24 hours.',
    ],
    invitation: [
      'Your PlateformeVote invitation',
      'Open invitation',
      'You’re invited to join PlateformeVote. Use your invited email address to access your workspace.',
    ],
    administrator: [
      'Your administration invitation',
      'Open invitation',
      'Your email address is your sign-in ID. Once confirmed, you can set your password and enable two-step verification.',
    ],
    activate: [
      'Activate your PlateformeVote access',
      'Confirm my email address',
      'Confirm your email address to continue setting up access.',
    ],
    workspace_approved: [
      'Your PlateformeVote workspace is ready',
      'Open my workspace',
      'Your request was approved. Use this link to activate access and join your organization.',
    ],
    team_invitation: [
      'You are invited to manage elections',
      'Join the team',
      'Your organization invited you to join its team as an election manager. Use the email address that received this invitation.',
    ],
    needs_information: [
      'Your workspace request needs more information',
      'Update my request',
      'Our team needs the details below to continue reviewing your request.',
    ],
    rejected: [
      'Decision on your workspace request',
      null,
      'We reviewed your request and declined to activate your workspace. The reason is below.',
    ],
  },
}

/** @param {string} value */
function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return value.replace(/[&<>"']/g, (character) => entities[character])
}

/** @param {{locale: 'fr' | 'en', message: keyof typeof messages.fr, base: string, path: string | null, value: string, explanation?: string, recoveryCode?: string}} options */
export function renderOnboardingEmail({
  locale,
  message,
  base,
  path,
  value,
  explanation,
  recoveryCode,
}) {
  const origin = new URL(base)
  if (
    origin.username ||
    origin.password ||
    (origin.protocol !== 'https:' &&
      !(
        origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
      ))
  )
    throw new Error('Invalid onboarding email origin')

  const [subject, action, intro] = messages[locale][message]
  const link = path ? new URL('/' + locale + '/' + path, origin.origin) : null
  if (link) link.hash = value
  const href = link ? escapeHtml(link.href) : ''
  const logo = escapeHtml(new URL('/icons/pv-192.png', origin.origin).href)
  const invitation = message === 'invitation' || message === 'administrator'
  const displayCode = recoveryCode ?? (invitation ? value : null)
  const recoveryUrl = recoveryCode
    ? new URL('/' + locale + '/invitation', origin.origin).href
    : null
  const recoveryHint =
    locale === 'fr'
      ? 'Si le lien a expiré, utilisez votre code sur la page d’invitation.'
      : 'If the link has expired, use your code on the invitation page.'
  const codeLabel = locale === 'fr' ? 'Code d’invitation' : 'Invitation code'
  const note =
    locale === 'fr'
      ? 'Gardez votre lien et votre code privés. Si ce message ne vous concerne pas, ignorez-le.'
      : 'Keep your link and code private. If you weren’t expecting this message, you can ignore it.'
  const detail = explanation || (link ? '' : value)
  const textContent = [
    subject,
    intro,
    detail,
    link?.href,
    displayCode ? codeLabel + ' — ' + displayCode : '',
    recoveryUrl ? recoveryHint + '\n' + recoveryUrl : '',
    link ? note : '',
    'PlateformeVote',
  ]
    .filter(Boolean)
    .join('\n\n')

  const htmlContent = `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#f5f4ee;color:#153a2b;font-family:Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(intro)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f5f4ee"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:560px;border:1px solid #d8e1d8;border-radius:12px">
<tr><td style="padding:22px 26px;border-bottom:1px solid #e4e9e4">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="${logo}" width="34" height="34" alt="" style="display:block;border:0"></td>
<td style="padding-left:10px;font-size:19px;font-weight:bold;color:#153a2b">PlateformeVote</td></tr></table></td></tr>
<tr><td style="padding:26px;color:#153a2b;overflow-wrap:anywhere">
<h1 style="margin:0 0 14px;font-size:26px;line-height:1.25">${escapeHtml(subject)}</h1>
<p style="margin:0 0 20px;font-size:16px;line-height:1.6">${escapeHtml(intro)}</p>
${detail ? `<div style="padding:14px;background:#edf3ee;font-size:15px;line-height:1.55">${escapeHtml(detail).replace(/\r?\n/g, '<br>')}</div>` : ''}
${action && link ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0"><tr><td bgcolor="#153a2b" style="border-radius:6px;padding:13px 18px"><a href="${href}" style="color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">${escapeHtml(action)}</a></td></tr></table>` : ''}
${displayCode ? `<p style="font-size:13px">${codeLabel}<br><code style="font-size:14px;word-break:break-all">${escapeHtml(displayCode)}</code></p>` : ''}
${recoveryUrl ? `<p style="font-size:13px"><a href="${escapeHtml(recoveryUrl)}" style="color:#245c3f">${escapeHtml(recoveryHint)}</a></p>` : ''}
${link ? `<p style="font-size:13px;line-height:1.55;color:#42564a">${escapeHtml(note)}</p>` : ''}
</td></tr><tr><td style="padding:16px 26px;border-top:1px solid #e4e9e4;color:#42564a;font-size:13px">PlateformeVote</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`
  return { subject, htmlContent, textContent }
}
