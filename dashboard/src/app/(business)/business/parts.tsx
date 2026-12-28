import type { ReactNode } from "react"
import { NotReached } from "../../../part"

/** What these pages share. */
export const Box = ({ title, tone, children }: { title: string; tone?: "bad" | "part"; children: ReactNode }) => <section className="box" data-tone={tone}><h2>{title}</h2>{children}</section>
export const SignIn = ({ state, to }: { state: "signed-out" | "unavailable"; to: string }) => <section className="box"><h1>Businesses and their people</h1>
  {state === "unavailable" ? <p role="alert" className="desk-bad">We can’t check your sign-in right now. Please load this page again in a minute.</p>
    : <><p>Sign in to see where you work and, if that is yours to decide, who works there with you.</p><span className="people-do"><a className="btn" href={`/auth/sign-in?returnTo=${to}`}>Sign in with AccessLobby</a></span></>}</section>
/** A back end that doesn't answer is said in words, instead of a page that looks empty. */
export async function reached(work: () => Promise<ReactNode>) {
  try { return await work() } catch (error) {
    if (!(error instanceof NotReached)) throw error
    return <p role="alert" className="desk-bad">{error.message}</p>
  }
}
