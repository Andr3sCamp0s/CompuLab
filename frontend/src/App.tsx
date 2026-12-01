import { useEffect, useState } from 'react'
import { useDemo } from './context/useDemo'
import { loadIdentity, saveIdentity } from './context/demoStorage'

import MainLayout from './layouts/MainLayout'

import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

// Support coordination

import SupportDashboard from './pages/support/SupportDashboard'
import PaymentsPage from './pages/support/PaymentsPage'
import PoliciesPage from './pages/support/PoliciesPage'
import RecruitmentPage from './pages/support/RecruitmentPage'

// Schedules

import SchedulesPage from './pages/schedules/SchedulesPage'
import ShiftRequestsPage from './pages/schedules/ShiftRequestsPage'

// Student

import StudentDashboard from './pages/student/StudentDashboard'
import ReserveMachinePage from './pages/student/ReserveMachinePage'
import MyReservationsPage from './pages/student/MyReservationsPage'
import ApplicationsPage from './pages/student/ApplicationsPage'

// Assistant

import AttendancePage from './pages/assistant/AttendancePage'
import MyShiftsPage from './pages/assistant/MyShiftsPage'
import ShiftOffersPage from './pages/assistant/ShiftOffersPage'

// Laboratories and equipment

import MachinesPage from './pages/machines/MachinesPage'
import LaboratoriesPage from './pages/laboratories/LaboratoriesPage'
import IncidentsPage from './pages/laboratories/IncidentsPage'

function App() {
  const { state } = useDemo()
  const [identity, setIdentity] = useState(loadIdentity)
  const role = identity.role
  const [activeItem, setActiveItem] = useState(() => navigation[role][0].id)
  const assistant = state.assistants.find(item => item.userId === identity.assistantId)
    ?? state.assistants.find(item => item.userId === profiles.assistant.id)
    ?? state.assistants[0]
  const profile = role === 'assistant' && assistant
    ? { ...profiles.assistant, id: assistant.userId, name: assistant.name,
        initials: assistant.name.split(' ').slice(0, 2).map(part => part[0]).join('') }
    : profiles[role]
  const currentProfiles = { ...profiles, [role]: profile }

  useEffect(() => { saveIdentity(identity) }, [identity])
  useEffect(() => { window.scrollTo(0, 0) }, [activeItem, role, profile.id])

  const navigationItems = navigation[role]

  const currentPage = navigationItems.find(
    (item) => item.id === activeItem
  )

  function handleRoleChange(newRole: Role) {
    setIdentity(previous => ({ ...previous, role: newRole }))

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
    if (!currentPage) {
      return (
        <section
          role="alert"
          className="rounded-xl border border-border bg-surface p-6"
        >
          <h1 className="font-semibold">
            Sección no disponible
          </h1>

          <p className="mt-2 text-sm text-muted">
            No tenés acceso a la sección seleccionada.
          </p>
        </section>
      )
    }

    switch (activeItem) {
      case 'support-dashboard':
        return (
          <SupportDashboard
            onNavigate={handleNavigate}
          />
        )

      case 'student-home':
        return (
          <StudentDashboard
            key={profile.id}
            role={role}
            profile={profile}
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
            key={`${role}-${activeItem}-${profile.id}`}
            role={role}
            profile={profile}
          />
        )

      case 'laboratories':
      case 'lab-dashboard':
        return (
          <LaboratoriesPage
            key={`${role}-${activeItem}-${profile.id}`}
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
          <section
            role="alert"
            className="rounded-xl border border-border bg-surface p-6"
          >
            <h1 className="font-semibold">
              Sección no encontrada
            </h1>

            <p className="mt-2 text-sm text-muted">
              Seleccioná una opción válida del menú.
            </p>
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
      profiles={currentProfiles}
      assistantId={assistant?.userId ?? ''}
      onAssistantChange={id => setIdentity(previous => ({ ...previous, assistantId: id }))}
      onNavigate={handleNavigate}
      onRoleChange={handleRoleChange}
    >
      {renderPage()}
    </MainLayout>
  )
}

export default App
