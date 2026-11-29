import type {
  Rate,
  SurchargePolicy,
  MonthlyClosure,
} from '../domain/payments'

export const rates: Rate[] = [
  {
    id: 'RATE-001',
    category: 'A',
    hourlyRate: 1000,
    validFrom: '2026-01-01',
  },
  {
    id: 'RATE-002',
    category: 'B',
    hourlyRate: 800,
    validFrom: '2026-01-01',
  },
  {
    id: 'RATE-003',
    category: 'A',
    hourlyRate: 1200,
    validFrom: '2026-08-01',
  },
  {
    id: 'RATE-004',
    category: 'B',
    hourlyRate: 1000,
    validFrom: '2026-08-01',
  },
]

export const surchargePolicies: SurchargePolicy[] = [
  {
    id: 'POLICY-001',
    percentage: 20,
    nightStartTime: '18:00',
    appliesOnWeekends: true,
    validFrom: '2026-01-01',
  },
  {
    id: 'POLICY-002',
    percentage: 25,
    nightStartTime: '18:00',
    appliesOnWeekends: true,
    validFrom: '2026-08-01',
  },
]

export const monthlyClosures: MonthlyClosure[] = []
