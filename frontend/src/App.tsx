import { useState } from 'react'

import { ArrowLeftRight } from 'lucide-react'

import MainLayout from './layouts/MainLayout'

import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

import PageHeader from './components/common/PageHeader'

import SupportDashboard from './pages/support/SupportDashboard'
import PaymentsPage from './pages/support/PaymentsPage'

import SchedulesPage from './pages/schedules/SchedulesPage'
import ShiftRequestsPage from './pages/schedules/ShiftRequestsPage'

import ReserveMachinePage from './pages/student/ReserveMachinePage'
import MyReservationsPage from './pages/student/MyReservationsPage'

import AttendancePage from './pages/assistant/AttendancePage'
import MyShiftsPage from './pages/assistant/MyShiftsPage'
import ShiftOffersPage from './pages/assistant/ShiftOffersPage'

import MachinesPage from './pages/machines/MachinesPage'

function App() {
  const [role, setRole] = useState<Role>(
    'support-coordinator'
  )

  const [activeItem, setActiveItem] = useState(
    navigation['support-coordinator'][0].id
  )

  const profile = profiles[role]

  const baseNavigation = navigation[role]

  const navigationItems =
    role === 'support-coordinator' &&
    !baseNavigation.some(
      (item) => item.id === 'shift-requests'
    )
      ? [
          ...baseNavigation.slice(0, 2),

          {
            id: 'shift-requests',
            label: 'Cambios de turno',
            icon: ArrowLeftRight,
          },

          ...baseNavigation.slice(2),
        ]
      : baseNavigation

  const currentPage = navigationItems.find(
    (item) => item.id === activeItem
  )

  function handleRoleChange(newRole: Role) {
    setRole(newRole)

    setActiveItem(
      navigation[newRole][0].id
    )
  }

  function handleNavigate(id: string) {
    const isAllowed = navigationItems.some(
      (item) => item.id === id
    )

    if (isAllowed) {
      setActiveItem(id)
    }
  }

  function renderPage() {
    switch (activeItem) {

      case 'support-dashboard':
        return (
          <SupportDashboard
            onNavigate={handleNavigate}
          />
        )

      case 'all-schedules':
      case 'lab-schedules':
        return (
          <SchedulesPage
            key={role}
            role={role}
            profile={profile}
          />
        )

      case 'reserve-machine':
        return (
          <ReserveMachinePage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'my-reservations':
        return (
          <MyReservationsPage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'payments':
        return (
          <PaymentsPage
            key={profile.id}
            role={role}
            profile={profile}
          />
        )

      case 'attendance':
        return (
          <AttendancePage
            key={profile.id}
            role={role}
            profile={profile}
          />
        )

      case 'my-shifts':
        return (
          <MyShiftsPage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'shift-offers':
        return (
          <ShiftOffersPage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'shift-requests':
        return (
          <ShiftRequestsPage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'assistant-machines':
      case 'lab-machines':
      case 'laboratories':
        return (
          <MachinesPage
            key={`${role}-${activeItem}`}
            role={role}
            profile={profile}
          />
        )

      default:
        return (
          <section className="space-y-6">

            <PageHeader
              eyebrow={profile.label}
              title={currentPage?.label ?? 'Inicio'}
              description={`Hola, ${profile.name.split(' ')[0]}. Bienvenido a CompuLab.`}
            />

            <div className="rounded-xl border border-border bg-surface p-8">

              <h2 className="font-semibold">
                {currentPage?.label}
              </h2>

              <p className="mt-2 text-sm text-muted">
                Esta sección se encuentra en desarrollo.
              </p>

            </div>

          </section>
        )
    }
  }

  return (
    <MainLayout
      items={navigationItems}
      activeItem={activeItem}
      title={currentPage?.label ?? 'Inicio'}
      role={role}
      profiles={profiles}
      onNavigate={handleNavigate}
      onRoleChange={handleRoleChange}
    >

      {renderPage()}

    </MainLayout>
  )
}

export default App
