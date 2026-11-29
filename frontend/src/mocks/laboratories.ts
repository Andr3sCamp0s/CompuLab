import type {
  Campus,
  Laboratory,
  Machine,
} from '../domain/laboratories'

export const campuses: Campus[] = [
  {
    id: 'CAM-001',
    name: 'Campus Central',
  },
  {
    id: 'CAM-002',
    name: 'Campus Regional',
  },
]

export const laboratories: Laboratory[] = [
  {
    id: 'LAB-001',
    campusId: 'CAM-001',
    name: 'Laboratorio 01',
    coordinatorId: 'USR-003',
  },
  {
    id: 'LAB-002',
    campusId: 'CAM-001',
    name: 'Laboratorio 02',
    coordinatorId: 'USR-005',
  },
  {
    id: 'LAB-003',
    campusId: 'CAM-002',
    name: 'Laboratorio 03',
    coordinatorId: 'USR-006',
  },
  {
    id: 'LAB-004',
    campusId: 'CAM-002',
    name: 'Laboratorio 04',
    coordinatorId: 'USR-007',
  },
]

const unavailableMachines = new Set([
  'LAB-001-PC-10',
  'LAB-002-PC-09',
  'LAB-002-PC-10',
  'LAB-004-PC-10',
])

export const machines: Machine[] = laboratories.flatMap(
  (laboratory) =>
    Array.from({ length: 10 }, (_, index): Machine => {
      const number = String(index + 1).padStart(2, '0')
      const identifier = `PC-${number}`
      const id = `${laboratory.id}-${identifier}`

      return {
        id,
        laboratoryId: laboratory.id,
        identifier,
        status: unavailableMachines.has(id)
          ? 'FUERA_DE_SERVICIO'
          : 'DISPONIBLE',
      }
    })
)
