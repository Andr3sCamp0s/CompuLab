import type { Role, Profile } from '../domain/roles'

export const profiles: Record<Role, Profile> = {
  student: {
    name: 'Daniel Mora',
    initials: 'DM',
    label: 'Estudiante',
    shortLabel: 'Estudiante',
  },

  assistant: {
    name: 'Ana Vargas',
    initials: 'AV',
    label: 'Asistente estudiantil',
    shortLabel: 'Asistente',
  },

  'lab-coordinator': {
    name: 'Laura Rojas',
    initials: 'LR',
    label: 'Coordinación de laboratorio',
    shortLabel: 'Laboratorio',
  },

  'support-coordinator': {
    name: 'Carlos Méndez',
    initials: 'CM',
    label: 'Coordinación de soporte',
    shortLabel: 'Soporte',
  },
}
