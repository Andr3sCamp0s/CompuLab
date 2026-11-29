import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  CalendarClock,
  Monitor,
  Clock3,
  ArrowLeftRight,
  GraduationCap,
  Building2,
  Users,
  Wallet,
  Settings2,
  AlertTriangle,
} from 'lucide-react'

import type { Role } from '../domain/roles'

import type {
  NavigationItem,
} from '../layouts/Sidebar'

export const navigation: Record<
  Role,
  NavigationItem[]
> = {
  student: [
    {
      id: 'student-home',
      label: 'Inicio',
      icon: LayoutDashboard,
    },
    {
      id: 'reserve-machine',
      label: 'Reservar máquina',
      icon: Monitor,
    },
    {
      id: 'my-reservations',
      label: 'Mis reservas',
      icon: CalendarCheck,
    },
    {
      id: 'applications',
      label: 'Convocatorias',
      icon: GraduationCap,
    },
  ],

  assistant: [
    {
      id: 'attendance',
      label: 'Mi jornada',
      icon: Clock3,
    },
    {
      id: 'my-shifts',
      label: 'Mis turnos',
      icon: CalendarDays,
    },
    {
      id: 'shift-offers',
      label: 'Ofertas de turno',
      icon: ArrowLeftRight,
    },
    {
      id: 'assistant-machines',
      label: 'Máquinas',
      icon: Monitor,
    },
  ],

  'lab-coordinator': [
    {
      id: 'lab-dashboard',
      label: 'Resumen',
      icon: LayoutDashboard,
    },
    {
      id: 'lab-schedules',
      label: 'Horario semanal',
      icon: CalendarDays,
    },
    {
      id: 'shift-requests',
      label: 'Cambios de turno',
      icon: ArrowLeftRight,
    },
    {
      id: 'lab-machines',
      label: 'Máquinas',
      icon: Monitor,
    },
    {
      id: 'incidents',
      label: 'Incidencias',
      icon: AlertTriangle,
    },
  ],

  'support-coordinator': [
    {
      id: 'support-dashboard',
      label: 'Resumen',
      icon: LayoutDashboard,
    },
    {
      id: 'all-schedules',
      label: 'Horarios',
      icon: CalendarClock,
    },
    {
      id: 'shift-requests',
      label: 'Cambios de turno',
      icon: ArrowLeftRight,
    },
    {
      id: 'laboratories',
      label: 'Laboratorios',
      icon: Building2,
    },
    {
      id: 'all-machines',
      label: 'Máquinas',
      icon: Monitor,
    },
    {
      id: 'incidents',
      label: 'Incidencias',
      icon: AlertTriangle,
    },
    {
      id: 'recruitment',
      label: 'Reclutamiento',
      icon: Users,
    },
    {
      id: 'payments',
      label: 'Liquidación',
      icon: Wallet,
    },
    {
      id: 'policies',
      label: 'Tarifas y políticas',
      icon: Settings2,
    },
  ],
}
