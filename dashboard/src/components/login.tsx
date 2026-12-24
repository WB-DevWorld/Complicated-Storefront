import { headers } from "next/headers"
import { missing, sessionOf } from "../auth"

export const Logo = () => <strong style={{ fontSize: 28 }}>Shops</strong>
export const Icon = () => <strong>S</strong>

export async function SignIn() {
  const off = missing()
  if (off.length) return <p>Sign-in is not set up on this server yet, so nobody can come in. Missing: {off.join(", ")}.</p>
  const session = await sessionOf(await headers())
  return <div style={{ maxWidth: 460 }}>
    {session.state === "active" && <div role="alert">
      <h1>You have no access yet</h1>
      <p>You are signed in to AccessLobby{session.person.name ? ` as ${session.person.name}` : ""}. Send this number to the platform owner, who can add you:</p>
      <p><code style={{ userSelect: "all" }}>{session.person.id}</code></p>
    </div>}
    {session.state === "unavailable" && <p role="alert">We can’t check your sign-in right now. Please try again in a minute.</p>}
    <p><a className="btn btn--style-primary btn--size-large" href="/auth/sign-in?returnTo=/admin">{session.state === "active" ? "Try again" : "Sign in with AccessLobby"}</a></p>
  </div>
}
