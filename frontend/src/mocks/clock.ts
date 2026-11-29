export const DEMO_NOW = '2026-11-28T10:30:00-06:00'

export function getDemoNow(): Date {
  return new Date(DEMO_NOW)
}