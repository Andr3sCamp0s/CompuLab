export type Role =
  | 'student'
  | 'assistant'
  | 'lab-coordinator'
  | 'support-coordinator'

export type Profile = {
  id: string
  name: string
  initials: string
  label: string
  shortLabel: string
}