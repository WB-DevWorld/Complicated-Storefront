import type { ReactNode } from "react"
import { NotReached } from "../../../part"

/** What the pages of those who sell share. */
export const SignIn = ({ state, to }: { state: "signed-out" | "unavailable" | "active"; to: string }) => <section className="box"><h1>Selling in our stores</h1>
  {state === "unavailable" ? <p role="alert" className="desk-bad">We can’t check your sign-in right now. Please load this page again in a minute.</p>
    : <><p>Sign in to see your place in a store. To begin selling you need an invitation from the store.</p><span className="people-do"><a className="btn" href={`/auth/sign-in?returnTo=${to}`}>Sign in with AccessLobby</a></span></>}</section>
export const Box = ({ title, tone, done, children }: { title: string; tone?: "bad" | "part"; done?: boolean; children: ReactNode }) => <section className="box" data-tone={tone} data-done={done || undefined}><h2>{title}</h2>{children}</section>
/** A back end that doesn't answer is said in words, instead of a page that looks empty. */
export async function reached(work: () => Promise<ReactNode>) {
  try { return await work() } catch (error) {
    if (!(error instanceof NotReached)) throw error
    return <p role="alert" className="desk-bad">{error.message}</p>
  }
}
