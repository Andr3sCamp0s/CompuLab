import { createContext } from 'react'
import type { DemoState } from '../domain/state'

export type DemoContextValue = {
  state: DemoState
  updateState: (
    updater: (previousState: DemoState) => DemoState
  ) => void
  resetDemo: () => void
}

export const DemoContext =
  createContext<DemoContextValue | null>(null)
