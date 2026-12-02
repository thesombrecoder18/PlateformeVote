import type { DraftError, DraftField, DraftValues } from './validation'

export type LoginState = { error?: 'credentials' | 'unavailable' }
export type DraftState = {
  values: DraftValues
  errors?: Partial<Record<DraftField, DraftError>>
  issue?: 'unavailable' | 'denied' | 'conflict'
}
