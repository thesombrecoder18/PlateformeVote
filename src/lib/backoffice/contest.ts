import type { Database } from '@/types/database'

export type Contest = Database['public']['Tables']['election_contests']['Row']
export type ContestError = 'invalid' | 'positionUsed' | 'unavailable' | 'conflict'

export function readContest(
  form: FormData,
): Omit<Contest, 'id' | 'election_id' | 'revision'> | null {
  const text = (name: string) => {
    const value = form.get(name)
    return typeof value === 'string' ? value.trim() : ''
  }
  const integer = (name: string) => {
    const value = text(name)
    return /^(?:[1-9][0-9]?|100)$/.test(value) ? Number(value) : null
  }
  const kind = text('kind')
  const title = text('title')
  const description = text('description')
  const position = integer('position')
  const maxSelections = integer('max_selections')
  const seats = kind === 'office' ? integer('seats') : null
  if (
    (kind !== 'office' && kind !== 'question') ||
    !title ||
    title.length > 160 ||
    description.length > 2000 ||
    position === null ||
    maxSelections === null ||
    (kind === 'office' && seats === null)
  )
    return null
  return { kind, title, description, position, max_selections: maxSelections, seats }
}
