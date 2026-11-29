import { describe, expect, it } from 'vitest'

import {
  getWeekRange,
  getWeekDays,
  getLocalDateKey,
  getDayOfWeek,
  isInCurrentWeek,
} from './dates'

describe('Convención semanal de CompuLab', () => {
  const referenceDate =
    '2026-11-28T10:30:00-06:00'

  it('inicia la semana el domingo a medianoche', () => {
    const { start } = getWeekRange(referenceDate)

    expect(
      new Date(start).toISOString()
    ).toBe('2026-11-22T06:00:00.000Z')
  })

  it('finaliza la semana el domingo siguiente', () => {
    const { end } = getWeekRange(referenceDate)

    expect(
      new Date(end).toISOString()
    ).toBe('2026-11-29T06:00:00.000Z')
  })

  it('mantiene una duración de siete días', () => {
    const { start, end } =
      getWeekRange(referenceDate)

    expect(end - start).toBe(
      7 * 24 * 60 * 60 * 1000
    )
  })

  it('incluye el domingo inicial', () => {
    expect(
      isInCurrentWeek(
        '2026-11-22T00:00:00-06:00',
        referenceDate
      )
    ).toBe(true)
  })

  it('incluye el último segundo del sábado', () => {
    expect(
      isInCurrentWeek(
        '2026-11-28T23:59:59-06:00',
        referenceDate
      )
    ).toBe(true)
  })

  it('excluye el domingo siguiente', () => {
    expect(
      isInCurrentWeek(
        '2026-11-29T00:00:00-06:00',
        referenceDate
      )
    ).toBe(false)
  })

  it('excluye el sábado de la semana anterior', () => {
    expect(
      isInCurrentWeek(
        '2026-11-21T23:59:59-06:00',
        referenceDate
      )
    ).toBe(false)
  })

  it('genera los días del calendario de domingo a sábado', () => {
    const days = getWeekDays(referenceDate)

    expect(
      days.map(getDayOfWeek)
    ).toEqual([
      'SUNDAY',
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
    ])
  })

  it('conserva la semana cuando abarca dos meses', () => {
    const days = getWeekDays(
      '2026-12-01T12:00:00-06:00'
    )

    expect(
      days.map(getLocalDateKey)
    ).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
  })

  it('conserva la semana cuando abarca dos años', () => {
    const days = getWeekDays(
      '2027-01-01T12:00:00-06:00'
    )

    expect(
      days.map(getLocalDateKey)
    ).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
  })

  it('respeta la medianoche de Costa Rica y no la de UTC', () => {
    const before = getWeekRange(
      '2026-11-29T05:59:59Z'
    )

    const after = getWeekRange(
      '2026-11-29T06:00:00Z'
    )

    expect(before.end).toBe(after.start)
  })
})
