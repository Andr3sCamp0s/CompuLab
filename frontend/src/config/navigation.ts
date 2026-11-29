import {
  LayoutDashboard,
  CalendarDays,
  Monitor,
  Users,
  Wallet,
  Clock,
  ArrowLeftRight,
  ClipboardList,
  AlertTriangle,
  Settings,
} from 'lucide-react'

import type { Role } from '../domain/roles'
import type { NavigationItem } from '../layouts/Sidebar'

export const navigation: Record<Role, NavigationItem[]> = {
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
      icon: CalendarDays,
    },
    {
      id: 'applications',
      label: 'Convocatorias',
      icon: ClipboardList,
    },
  ],

  assistant: [
    {
      id: 'attendance',
      label: 'Mi jornada',
      icon: Clock,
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
      icon: CalendarDays,
    },
    {
      id: 'laboratories',
      label: 'Laboratorios',
      icon: Monitor,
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
      icon: Settings,
    },
  ],
}
