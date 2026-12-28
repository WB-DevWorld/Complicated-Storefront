import { notFound } from "next/navigation"
import { SellerInvitation } from "../../../../components/seller-invitation"
import { sellersOn } from "../../../../sellers"

export default async function Page() { if (!await sellersOn()) notFound(); return <SellerInvitation /> }
