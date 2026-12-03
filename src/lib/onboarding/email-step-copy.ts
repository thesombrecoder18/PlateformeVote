import type { Locale } from '@/types'

const fr = {
  confirm: {
    title: 'Vérifiez votre adresse e-mail',
    description:
      'En confirmant votre adresse, vous transmettez votre demande d’espace à l’équipe PlateformeVote.',
    success: 'Demande transmise',
    next: 'Notre équipe va examiner votre dossier. Vous recevrez la suite par e-mail.',
  },
  supplement: {
    title: 'Des précisions sur votre dossier',
    description:
      'Ajoutez les informations demandées. Elles seront transmises à l’équipe qui examine votre dossier.',
    success: 'Compléments transmis',
    next: 'L’équipe peut reprendre l’examen de votre dossier.',
  },
  activation: {
    title: 'Votre adresse d’invitation',
    description:
      'Confirmez que vous avez accès à cette adresse e-mail pour poursuivre l’activation de votre compte.',
  },
  setPassword: {
    title: 'Sécurisez votre compte',
    description:
      'Choisissez le mot de passe que vous utiliserez pour vous connecter à PlateformeVote.',
  },
  missing: 'Lien incomplet',
  unusable: 'Lien non utilisable',
  useEmail: 'Ouvrez le lien complet dans le dernier e-mail reçu de PlateformeVote.',
  home: 'Retour à l’accueil',
}

const en: typeof fr = {
  confirm: {
    title: 'Verify your email address',
    description: 'Confirming your address sends your workspace request to the PlateformeVote team.',
    success: 'Request submitted',
    next: 'Our team will review your request and email you about the next steps.',
  },
  supplement: {
    title: 'More details for your request',
    description: 'Add the information requested by the team reviewing your workspace request.',
    success: 'Information submitted',
    next: 'The team can now resume reviewing your request.',
  },
  activation: {
    title: 'Your invitation email address',
    description:
      'Confirm you have access to this email address to continue activating your account.',
  },
  setPassword: {
    title: 'Secure your account',
    description: 'Choose the password you’ll use to sign in to PlateformeVote.',
  },
  missing: 'Incomplete link',
  unusable: 'Link unavailable',
  useEmail: 'Open the complete link in the latest email you received from PlateformeVote.',
  home: 'Back to home',
}

export function emailStepCopy(locale: Locale) {
  return locale === 'fr' ? fr : en
}
