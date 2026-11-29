import type {
  Role,
  Profile,
} from '../../domain/roles'

import ShiftOfferWorkspace from '../../features/schedules/ShiftOfferWorkspace'

type ShiftRequestsPageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

export default function ShiftRequestsPage(
  props: ShiftRequestsPageProps
) {
  return (
    <ShiftOfferWorkspace
      {...props}
      mode="requests"
    />
  )
}
