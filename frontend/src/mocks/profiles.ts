
import type { Role, Profile } from '../domain/roles'

export const profiles: Record<Role, Profile> = {
  student: {
    id: 'USR-001',
    name: 'Daniel Mora',
    initials: 'DM',
    label: 'Estudiante',
    shortLabel: 'Estudiante',
  },

  assistant: {
    id: 'USR-002',
    name: 'Ana Vargas',
    initials: 'AV',
    label: 'Asistente estudiantil',
    shortLabel: 'Asistente',
  },

  'lab-coordinator': {
    id: 'USR-003',
    name: 'Laura Rojas',
    initials: 'LR',
    label: 'Coordinación de laboratorio',
    shortLabel: 'Laboratorio',
  },

  'support-coordinator': {
    id: 'USR-004',
    name: 'Carlos Méndez',
    initials: 'CM',
    label: 'Coordinación de soporte',
    shortLabel: 'Soporte',
  },
}
