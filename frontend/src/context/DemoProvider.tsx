import {
  useState,
  useCallback,
  useMemo,
} from 'react'

import type { ReactNode } from 'react'
import type { DemoState } from '../domain/state'

import { DemoContext } from './DemoContext'
import { createInitialState } from '../mocks/seed'

type DemoProviderProps = {
  children: ReactNode
}

export default function DemoProvider({
  children,
}: DemoProviderProps) {

  const [state, setState] = useState<DemoState>(
    createInitialState
  )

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
