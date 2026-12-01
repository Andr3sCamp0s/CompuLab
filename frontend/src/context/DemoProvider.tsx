import {
  useState,
  useCallback,
  useMemo,
  useEffect,
} from 'react'

import type { ReactNode } from 'react'
import type { DemoState } from '../domain/state'

import { DemoContext } from './DemoContext'
import { createInitialState } from '../mocks/seed'
import { loadDemo, saveDemo } from './demoStorage'
import { advanceDemoClock, processDemoEvents } from '../services/clock/demoClockService'

type DemoProviderProps = {
  children: ReactNode
}

export default function DemoProvider({
  children,
}: DemoProviderProps) {

  const [state, setState] = useState<DemoState>(
    () => processDemoEvents(loadDemo())
  )

  useEffect(() => {
    // Storage is optional; the application remains usable if it is blocked.
    const saved = saveDemo(state)
    if (!saved) console.warn('CompuLab: no se pudo guardar el estado local.')
  }, [state])

  // Keep the existing dataset's reference date and advance with elapsed time.
  // No manual controls or time jumps when the browser is reopened.
  useEffect(() => {
    let lastTick = performance.now()
    const timer = window.setInterval(() => {
      const current = performance.now()
      const elapsedMinutes = (current - lastTick) / 60000
      lastTick = current
      setState(previous => advanceDemoClock(previous, elapsedMinutes))
    }, 15000)
    return () => window.clearInterval(timer)
  }, [])

  const updateState = useCallback(
    (updater: (previousState: DemoState) => DemoState) => {
      setState(updater)
    },
    []
  )

  const resetDemo = useCallback(() => {
    setState(createInitialState())
  }, [])

  const contextValue = useMemo(
    () => ({
      state,
      updateState,
      resetDemo,
    }),
    [state, updateState, resetDemo]
  )

  return (
    <DemoContext.Provider value={contextValue}>
      {children}
    </DemoContext.Provider>
  )
}
