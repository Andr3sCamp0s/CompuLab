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
  const localDate = new Date(
    new Date(value).getTime() - 6 * 60 * 60 * 1000
  )

  const day = localDate.getUTCDay()
  const offset = (day + 6) % 7

  localDate.setUTCDate(
    localDate.getUTCDate() - offset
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
