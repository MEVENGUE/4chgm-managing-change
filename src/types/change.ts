export const levers = ['communication', 'training', 'support'] as const
export const stances = ['champion', 'neutral', 'resistant'] as const
export const impacts = ['low', 'medium', 'high'] as const
export const signals = ['none', 'discourse', 'routines', 'actions', 'symbols'] as const
export const decisions = ['go', 'conditional', 'hold'] as const
export const dimensions = ['informed', 'understand', 'support', 'participate'] as const
export type Lever = typeof levers[number]
export type Dimension = typeof dimensions[number]
export type Group = {
  id: string
  name: string
  size: number
  stance: typeof stances[number]
  impact: typeof impacts[number]
  signal: typeof signals[number]
  evidence: string
  target: number
}
export type Action = {
  id: string
  groupId: string
  lever: Lever
  title: string
  owner: string
  dueDate: string
  done: boolean
}
export type Pulse = {
  id: string
  groupId: string
  date: string
  population: number
  respondents: number
  active: number | null
} & Record<Dimension, number>
export type Review = {
  decision: typeof decisions[number]
  authority: string
  date: string
  reason: string
  rollback: string
}
export type ChangePlan = {
  sponsor: string
  rationale: string
  groups: Group[]
  actions: Action[]
  pulses: Pulse[]
  review: Review | null
}
