import { lazy, Suspense, useEffect, useState } from 'react'
import { useDemo } from './context/useDemo'
import { loadIdentity, saveIdentity } from './context/demoStorage'

import MainLayout from './layouts/MainLayout'

import type { NavigationContext } from './domain/navigation'
import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

// Support coordination

const SupportDashboard = lazy(() => import('./pages/support/SupportDashboard'))
const PaymentsPage = lazy(() => import('./pages/support/PaymentsPage'))
const PoliciesPage = lazy(() => import('./pages/support/PoliciesPage'))
const RecruitmentPage = lazy(() => import('./pages/support/RecruitmentPage'))

// Schedules

const SchedulesPage = lazy(() => import('./pages/schedules/SchedulesPage'))
const ShiftRequestsPage = lazy(() => import('./pages/schedules/ShiftRequestsPage'))

// Student

const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'))
const ReserveMachinePage = lazy(() => import('./pages/student/ReserveMachinePage'))
const MyReservationsPage = lazy(() => import('./pages/student/MyReservationsPage'))
const ApplicationsPage = lazy(() => import('./pages/student/ApplicationsPage'))

// Assistant

const AttendancePage = lazy(() => import('./pages/assistant/AttendancePage'))
const MyShiftsPage = lazy(() => import('./pages/assistant/MyShiftsPage'))
const ShiftOffersPage = lazy(() => import('./pages/assistant/ShiftOffersPage'))

// Laboratories and equipment

const MachinesPage = lazy(() => import('./pages/machines/MachinesPage'))
const LaboratoriesPage = lazy(() => import('./pages/laboratories/LaboratoriesPage'))
const IncidentsPage = lazy(() => import('./pages/laboratories/IncidentsPage'))

function App() {
  const { state } = useDemo()
  const [identity, setIdentity] = useState(loadIdentity)
  const role = identity.role
  const [activeItem, setActiveItem] = useState(() => navigation[role][0].id)
  const [navigationContext, setNavigationContext] = useState<NavigationContext>({})
  const [navigationVersion, setNavigationVersion] = useState(0)
  const assistant = state.assistants.find(item => item.userId === identity.assistantId)
    ?? state.assistants.find(item => item.userId === profiles.assistant.id)
    ?? state.assistants[0]
  const profile = role === 'assistant' && assistant
    ? { ...profiles.assistant, id: assistant.userId, name: assistant.name,
        initials: assistant.name.split(' ').slice(0, 2).map(part => part[0]).join('') }
    : profiles[role]
  const currentProfiles = { ...profiles, [role]: profile }

  useEffect(() => { saveIdentity(identity) }, [identity])
  useEffect(() => { window.scrollTo(0, 0) }, [activeItem, role, profile.id, navigationVersion])

  const navigationItems = navigation[role]

  const currentPage = navigationItems.find(
    (item) => item.id === activeItem
  )

  function handleRoleChange(newRole: Role) {
    setIdentity(previous => ({ ...previous, role: newRole }))

    setNavigationContext({})
    setNavigationVersion(value => value + 1)
    setActiveItem(
      navigation[newRole][0].id
    )
  }

  function handleNavigate(id: string, context: NavigationContext = {}) {
    const isAllowed = navigationItems.some(
      (item) => item.id === id
    )

    if (isAllowed) {
      setNavigationContext(context)
      setNavigationVersion(value => value + 1)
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
            key={`${role}-${profile.id}-${navigationVersion}`}
            initialContext={navigationContext}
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
            key={`${role}-${profile.id}-${navigationVersion}`}
            initialContext={navigationContext}
            role={role}
            profile={profile}
          />
        )

      case 'laboratories':
      case 'lab-dashboard':
        return (
          <LaboratoriesPage
            key={`${role}-${profile.id}-${navigationVersion}`}
            initialContext={navigationContext}
            role={role}
            profile={profile}
            onNavigate={handleNavigate}
          />
        )

      case 'incidents':
        return (
          <IncidentsPage
            key={`${role}-${profile.id}-${navigationVersion}`}
            initialContext={navigationContext}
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
      <Suspense fallback={<div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">Cargando sección…</div>}>
        {renderPage()}
      </Suspense>
    </MainLayout>
  )
}

export default App
