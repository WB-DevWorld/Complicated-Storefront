import { notFound } from "next/navigation"
import { businessesOn } from "../../../../businesses"
import { BusinessInvitation } from "../../../../components/business-invitation"

export const dynamic = "force-dynamic"
export default function Page() { if (!businessesOn()) notFound(); return <BusinessInvitation /> }
