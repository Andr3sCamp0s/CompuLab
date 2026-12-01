import type { DemoState } from '../domain/state'
import type { Role } from '../domain/roles'
import { createInitialState } from '../mocks/seed'

export const STORAGE_KEY = 'compulab.demo.v1'
export const PROFILE_KEY = 'compulab.profile.v1'
const roles: Role[] = ['student', 'assistant', 'lab-coordinator', 'support-coordinator']
export type DemoIdentity = { role: Role; assistantId: string | null }

export function decodeDemo(raw: string | null): DemoState {
  const initial = createInitialState()
  try {
    const saved = JSON.parse(raw ?? 'null')
    if (saved?.version !== 1 || !saved.state) return initial
    const candidate = saved.state
    if (typeof candidate.now !== 'string' || !Number.isFinite(Date.parse(candidate.now))) return initial
    for (const key of Object.keys(initial) as (keyof DemoState)[]) {
      if (key !== 'now' && (!Array.isArray(candidate[key]) || candidate[key].some((item: unknown) => !item || typeof item !== 'object'))) return initial
    }
    return candidate as DemoState
  } catch { return initial }
}

export function loadDemo(): DemoState {
  try { return decodeDemo(localStorage.getItem(STORAGE_KEY)) }
  catch { return createInitialState() }
}

export function saveDemo(state: DemoState): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state })); return true }
  catch { return false }
}

export function loadIdentity(): DemoIdentity {
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null')
    if (roles.includes(value?.role)) return { role: value.role, assistantId: typeof value.assistantId === 'string' ? value.assistantId : null }
  } catch { /* storage unavailable */ }
  return { role: 'support-coordinator', assistantId: null }
}

export function saveIdentity(identity: DemoIdentity) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(identity)) } catch { /* optional preference */ }
}
