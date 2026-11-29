export type AssistantCategory = 'A' | 'B'

export type AssistantStatus =
  | 'ACTIVO'
  | 'INACTIVO'

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY'

export type Availability = {
  day: DayOfWeek
  startTime: string
  endTime: string
}

export type Assistant = {
  id: string
  userId: string
  name: string
  studentId: string
  category: AssistantCategory
  status: AssistantStatus
  weeklyHourLimit: number
  laboratoryIds: string[]
  availability: Availability[]
}