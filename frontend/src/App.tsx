import { useState } from 'react'

import MainLayout from './layouts/MainLayout'

import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

import PageHeader from './components/common/PageHeader'

import SupportDashboard from './pages/support/SupportDashboard'
import PaymentsPage from './pages/support/PaymentsPage'
import PoliciesPage from './pages/support/PoliciesPage'
import RecruitmentPage from './pages/support/RecruitmentPage'

import SchedulesPage from './pages/schedules/SchedulesPage'
import ShiftRequestsPage from './pages/schedules/ShiftRequestsPage'

import ReserveMachinePage from './pages/student/ReserveMachinePage'
import MyReservationsPage from './pages/student/MyReservationsPage'
import ApplicationsPage from './pages/student/ApplicationsPage'

import AttendancePage from './pages/assistant/AttendancePage'
import MyShiftsPage from './pages/assistant/MyShiftsPage'
import ShiftOffersPage from './pages/assistant/ShiftOffersPage'

import MachinesPage from './pages/machines/MachinesPage'

import LaboratoriesPage from './pages/laboratories/LaboratoriesPage'
import IncidentsPage from './pages/laboratories/IncidentsPage'

function App() {
  const [role, setRole] = useState<Role>(
    'support-coordinator'
  )

  const [activeItem, setActiveItem] = useState(
    navigation['support-coordinator'][0].id
  )

  const profile = profiles[role]

  const navigationItems = navigation[role]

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

      case 'applications':
        return (
          <ApplicationsPage
            key={profile.id}
            role={role}
            profile={profile}
          />
        )

      case 'recruitment':
        return (
          <RecruitmentPage
            key={profile.id}
            role={role}
            profile={profile}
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

      case 'policies':
        return (
          <PoliciesPage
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
      case 'all-machines':
        return (
          <MachinesPage
            key={`${role}-${activeItem}`}
            role={role}
            profile={profile}
          />
        )

      case 'laboratories':
      case 'lab-dashboard':
        return (
          <LaboratoriesPage
            key={`${role}-${activeItem}`}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'incidents':
        return (
          <IncidentsPage
            key={profile.id}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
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
