import type { MachineIncident, OperationalNotice } from './operationalEvents'

import type {
  Campus,
  Laboratory,
  Machine,
} from './laboratories'

import type { Assistant } from './assistants'

import type {
  Shift,
  Attendance,
  ShiftOffer,
} from './schedules'

import type { Reservation } from './reservations'

import type {
  RecruitmentCall,
  Application,
  Interview,
} from './recruitment'

import type {
  Rate,
  SurchargePolicy,
  MonthlyClosure,
} from './payments'

export type DemoState = {
  now: string

  campuses: Campus[]
  laboratories: Laboratory[]
  machines: Machine[]
  machineIncidents: MachineIncident[]
  notices: OperationalNotice[]

  assistants: Assistant[]
  shifts: Shift[]
  attendance: Attendance[]
  shiftOffers: ShiftOffer[]

  reservations: Reservation[]

  recruitmentCalls: RecruitmentCall[]
  applications: Application[]
  interviews: Interview[]

  rates: Rate[]
  surchargePolicies: SurchargePolicy[]
  monthlyClosures: MonthlyClosure[]
}
