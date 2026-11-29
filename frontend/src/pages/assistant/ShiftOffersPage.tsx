import type {
  Role,
  Profile,
} from '../../domain/roles'

import ShiftOfferWorkspace from '../../features/schedules/ShiftOfferWorkspace'

type ShiftOffersPageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

export default function ShiftOffersPage(
  props: ShiftOffersPageProps
) {
  return (
    <ShiftOfferWorkspace
      {...props}
      mode="offers"
    />
  )
}
