import type { Metadata } from "next"
import { Invitation } from "../../../components/invitation"

export const metadata: Metadata = { title: "Invitation | Storefronts", robots: "noindex, nofollow", referrer: "no-referrer" }
export default function Page() { return <Invitation /> }
