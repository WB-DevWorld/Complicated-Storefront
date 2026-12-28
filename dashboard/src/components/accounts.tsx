import type { Account } from "../opening"
import type { Tone } from "./work"

/** What the pages about receiving accounts share: a store's own, and a seller's. */
export const ACCOUNT: Record<Account["status"], [string, Tone]> = { usable: ["Ready", "on"], look: ["The platform looks at it", "part"], stopped: ["Stopped", "bad"] }
export const nameOf = (a: Account) => (a.service === "main" ? "The platform’s own account" : `${a.bank}, ends in ${a.last}`)
/** Before somebody says where money goes, they prove who they are once more. `to`: the page they come back to. */
export const Confirm = ({ to }: { to: string }) => <><p>This decides where money goes. So confirm first that it is you, with your password or passkey. That counts for a few minutes.</p>
  <p><a className="btn" href={`/auth/sign-in?${new URLSearchParams({ returnTo: to, fresh: "1" })}`}>Confirm that it is you</a></p></>
