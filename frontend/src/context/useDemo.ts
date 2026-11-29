import { useContext } from 'react'
import { DemoContext } from './DemoContext'

export function useDemo() {
  const context = useContext(DemoContext)

  if (!context) {
    throw new Error(
      'useDemo debe utilizarse dentro de DemoProvider'
    )
  }

  return context
}
