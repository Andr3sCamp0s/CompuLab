import { describe, expect, it } from 'vitest'
import { decodeDemo } from './demoStorage'
import { createInitialState } from '../mocks/seed'

describe('persistencia de demostración', () => {
  it('recupera el estado guardado y el reloj simulado', () => {
    const state = createInitialState()
    state.now = '2026-11-30T18:00:00.000Z'
    state.reservations = []
    expect(decodeDemo(JSON.stringify({ version: 1, state }))).toEqual(state)
  })
  it('recupera los datos iniciales si el contenido no es JSON', () => {
    expect(decodeDemo('{')).toEqual(createInitialState())
  })
  it('descarta versiones incompatibles', () => {
    expect(decodeDemo(JSON.stringify({ version: 0, state: createInitialState() }))).toEqual(createInitialState())
  })
  it('descarta estados incompletos o fechas inválidas', () => {
    expect(decodeDemo(JSON.stringify({ version: 1, state: { now: '2026-11-30' } }))).toEqual(createInitialState())
    expect(decodeDemo(JSON.stringify({ version: 1, state: { ...createInitialState(), now: 'invalid' } }))).toEqual(createInitialState())
  })
})
