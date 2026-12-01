import type { AssistantCategory } from './assistants'

export type Rate = {
  id: string
  category: AssistantCategory
  hourlyRate: number
  validFrom: string
}

export type SurchargePolicy = {
  id: string
  percentage: number
  nightStartTime: string
  appliesOnWeekends: boolean
  validFrom: string
}

export type PaymentLine = {
  id: string
  assistantId: string
  assistantName: string
  studentId: string
  hourlyRate: number
  surchargePercentage: number
  category: AssistantCategory
  regularMinutes: number
  surchargeMinutes: number
  unpaidMinutes: number
  regularAmount: number
  surchargeAmount: number
  totalAmount: number
}

export type MonthlyClosure = {
  id: string
  year: number
  month: number
  closedAt: string
  closedBy: string
  lines: ReadonlyArray<Readonly<PaymentLine>>
  totalAmount: number
  exportedContent: string
  exportedFileName: string
}

export const PAYMENT_RULES = {
  NIGHT_START_TIME: '18:00',
} as const
