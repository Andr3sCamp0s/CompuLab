import { useState } from 'react'

import MainLayout from './layouts/MainLayout'
import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

import PageHeader from './components/common/PageHeader'

import SupportDashboard from './pages/support/SupportDashboard'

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
    setActiveItem(navigation[newRole][0].id)
  }

  function renderPage() {
    switch (activeItem) {

      case 'support-dashboard':
        return (
          <SupportDashboard
            onNavigate={setActiveItem}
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
      onNavigate={setActiveItem}
      onRoleChange={handleRoleChange}
    >
      {renderPage()}
    </MainLayout>
  )
}

export default App
