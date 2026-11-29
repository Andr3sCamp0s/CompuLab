import type {
  Role,
  Profile,
} from '../../domain/roles'

import ShiftOfferWorkspace from '../../features/schedules/ShiftOfferWorkspace'

type MyShiftsPageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

export default function MyShiftsPage(
  props: MyShiftsPageProps
) {
  return (
    <ShiftOfferWorkspace
      {...props}
      mode="my-shifts"
    />
  )
}
