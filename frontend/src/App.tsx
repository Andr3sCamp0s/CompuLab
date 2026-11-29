import { useState } from 'react'

import MainLayout from './layouts/MainLayout'
import type { Role } from './domain/roles'

import { profiles } from './mocks/profiles'
import { navigation } from './config/navigation'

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
      <section>

        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">
          {profile.label}
        </p>

        <h1 className="text-3xl font-bold tracking-tight">
          Hola, {profile.name.split(' ')[0]}
        </h1>

        <p className="mt-2 text-sm text-muted">
          Bienvenido al sistema de administración de laboratorios.
        </p>

        <div className="mt-8 rounded-xl border border-border bg-surface p-8">
          <h2 className="font-semibold">
            {currentPage?.label}
          </h2>

          <p className="mt-2 text-sm text-muted">
            Esta sección se encuentra en desarrollo.
          </p>
        </div>

      </section>
    </MainLayout>
  )
}

export default App
