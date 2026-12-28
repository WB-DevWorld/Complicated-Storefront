import { headers } from "next/headers"
import { missing, sessionOf } from "../auth"

/** An awning: the sign of a shop that is open. */
const Mark = ({ size = 24 }: { size?: number }) => <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3.5 4h17L23 10.5a3 3 0 0 1-5.6 1.4 3.1 3.1 0 0 1-5.4 0 3.1 3.1 0 0 1-5.4 0A3 3 0 0 1 1 10.5z" fill="var(--brand)" /><path d="M4 14.6V20h16v-5.4a5 5 0 0 1-2.6-.6 5.2 5.2 0 0 1-5.4 0 5.2 5.2 0 0 1-5.4 0 5 5 0 0 1-2.6.6z" fill="currentColor" />
</svg>
export const Logo = () => <span className="logo"><Mark size={34} /> Storefronts</span>
export const Icon = () => <span title="Home"><Mark /></span>

export async function SignIn() {
  const off = missing()
  if (off.length) return <div className="door"><h1>Sign-in is not set up yet</h1><p>Nobody can come in until this server has values for:</p><ul>{off.map((n) => <li key={n}><code>{n}</code></li>)}</ul></div>
  const session = await sessionOf(await headers())
  return <div className="door">
    {session.state === "active" ? <div role="alert">
      <h1>You have no access yet</h1>
      <p>You are signed in to AccessLobby{session.person.name ? ` as ${session.person.name}` : ""}, but nobody has added you to the staff here. If somebody sent you an invitation link, open it now. Otherwise send this number to the platform owner, who can add you:</p>
      <p><code className="door__number">{session.person.id}</code></p>
    </div> : <><h1>Staff sign-in</h1><p>Change how your shops look, what they say and what customers see. Ask the platform owner if you need access.</p></>}
    {session.state === "unavailable" && <p role="alert" className="desk-bad">We can’t check your sign-in right now. Please try again in a minute.</p>}
    <p><a className="btn btn--style-primary btn--size-large door__in" href="/auth/sign-in?returnTo=/admin">{session.state === "active" ? "Try again" : "Sign in with AccessLobby"}</a></p>
  </div>
}
