import { useRef } from 'react'
import type { ReactNode } from 'react'

import Sidebar from './Sidebar'
import Header from './Header'

import type { NavigationItem } from './Sidebar'
import type { Role, Profile } from '../domain/roles'

type MainLayoutProps = {
  children: ReactNode
  items: NavigationItem[]
  activeItem: string
  title: string
  role: Role
  profiles: Record<Role, Profile>
  onNavigate: (id: string) => void
  onRoleChange: (role: Role) => void
  assistantId: string
  onAssistantChange: (id: string) => void
}

export default function MainLayout({
  children,
  items,
  activeItem,
  title,
  role,
  profiles,
  onNavigate,
  onRoleChange,
  assistantId,
  onAssistantChange,
}: MainLayoutProps) {

  const menuRef = useRef<HTMLDialogElement>(null)

  function openMenu() {
    menuRef.current?.showModal()
  }

  function closeMenu() {
    menuRef.current?.close()
  }

  function handleMobileNavigate(id: string) {
    onNavigate(id)
    closeMenu()
  }

  return (
    <div className="flex min-h-dvh bg-background">

      {/* Desktop sidebar */}
      <div className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">
        <Sidebar
          items={items}
          activeItem={activeItem}
          onNavigate={onNavigate}
        />
      </div>

      {/* Mobile navigation */}
      <dialog
        ref={menuRef}
        aria-label="Menú de navegación"
        className="mobile-navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeMenu()
          }
        }}
      >
        <div className="h-full">
          <Sidebar
            items={items}
            activeItem={activeItem}
            onNavigate={handleMobileNavigate}
            onClose={closeMenu}
          />
        </div>
      </dialog>

      {/* Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">

        <Header
          title={title}
          role={role}
          profiles={profiles}
          onRoleChange={onRoleChange}
          assistantId={assistantId}
          onAssistantChange={onAssistantChange}
          onMenuOpen={openMenu}
        />

        <main
          id="main-content"
          className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>

      </div>

    </div>
  )
}
