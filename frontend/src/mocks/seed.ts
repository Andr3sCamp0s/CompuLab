import type { DemoState } from '../domain/state'

import { DEMO_NOW } from './clock'

import {
  campuses,
  laboratories,
  machines,
} from './laboratories'

import { assistants } from './assistants'

import {
  shifts,
  attendance,
  shiftOffers,
  historicalShifts,
  historicalAttendance,
} from './schedules'

import { reservations } from './reservations'

import {
  recruitmentCalls,
  applications,
  interviews,
} from './recruitment'

import {
  rates,
  surchargePolicies,
  monthlyClosures,
} from './payments'

export function createInitialState(): DemoState {
  return structuredClone({
    now: DEMO_NOW,

    campuses,
    laboratories,
    machines,

    assistants,
    shifts: [...historicalShifts, ...shifts],
    attendance: [...historicalAttendance, ...attendance],
    shiftOffers,

    reservations,

    recruitmentCalls,
    applications,
    interviews,

    rates,
    surchargePolicies,
    monthlyClosures,
  })
}
