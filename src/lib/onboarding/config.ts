export function onboardingEnabled() {
  return process.env.WORKSPACE_ONBOARDING_ENABLED === 'true'
}
