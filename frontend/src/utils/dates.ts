import type { DayOfWeek } from '../domain/assistants'

const TIME_ZONE = 'America/Costa_Rica'

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: TIME_ZONE,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
  }).format(new Date(value))
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value))
}

export function getWeekRange(value: string) {
  // Costa Rica utiliza UTC-6.
  // La semana comienza el domingo a las 00:00.
  const localDate = new Date(
    new Date(value).getTime() - 6 * 60 * 60 * 1000
  )

  const day = localDate.getUTCDay()

  localDate.setUTCDate(
    localDate.getUTCDate() - day
  )

  localDate.setUTCHours(6, 0, 0, 0)

  const start = localDate.getTime()
  const end = start + 7 * 24 * 60 * 60 * 1000

  return { start, end }
}

export function isInCurrentWeek(
  value: string,
  referenceDate: string
): boolean {
  const { start, end } = getWeekRange(referenceDate)
  const timestamp = new Date(value).getTime()

  return timestamp >= start && timestamp < end
}

const DAYS: DayOfWeek[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]

export function getLocalDate(value: string): Date {
  return new Date(
    new Date(value).getTime() - 6 * 60 * 60 * 1000
  )
}

export function getDayOfWeek(value: string): DayOfWeek {
  return DAYS[getLocalDate(value).getUTCDay()]
}

export function getLocalDateKey(value: string): string {
  return getLocalDate(value)
    .toISOString()
    .slice(0, 10)
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)

  return hours * 60 + minutes
}

export function durationInMinutes(
  startAt: string,
  endAt: string
): number {
  return (
    new Date(endAt).getTime() -
    new Date(startAt).getTime()
  ) / 60000
}

export function intervalsOverlap(
  firstStart: string,
  firstEnd: string,
  secondStart: string,
  secondEnd: string
): boolean {
  return (
    new Date(firstStart).getTime() <
      new Date(secondEnd).getTime() &&
    new Date(secondStart).getTime() <
      new Date(firstEnd).getTime()
  )
}

export function addDays(
  value: string,
  days: number
): string {
  const date = new Date(value)

  date.setUTCDate(
    date.getUTCDate() + days
  )

  return date.toISOString()
}

export function getWeekDays(
  referenceDate: string
): string[] {
  const { start } = getWeekRange(referenceDate)

  return Array.from(
    { length: 7 },
    (_, index) =>
      addDays(
        new Date(start).toISOString(),
        index
      )
  )
}

export function formatWeekday(
  value: string
): string {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
  }).format(new Date(value))
}

export function formatDayNumber(
  value: string
): string {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: TIME_ZONE,
    day: 'numeric',
  }).format(new Date(value))
}

export function formatWeekLabel(
  referenceDate: string
): string {
  const days = getWeekDays(referenceDate)

  const formatter = new Intl.DateTimeFormat(
    'es-CR',
    {
      timeZone: TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }
  )

  return formatter.formatRange(
    new Date(days[0]),
    new Date(days[6])
  )
}
