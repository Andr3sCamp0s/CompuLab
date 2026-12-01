export type NavigationContext = {
  campusId?: string
  laboratoryId?: string
  weekOffset?: number
}

export type Navigate = (id: string, context?: NavigationContext) => void
