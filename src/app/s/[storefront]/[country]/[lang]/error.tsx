"use client"
import { useParams } from "next/navigation"
/** Shown when Medusa can't be reached. It says nothing about payment, because it doesn't know. */
export default function Trouble({ retry }: { retry: () => void }) {
  // From the address: when the whole page failed, the html element has no language yet.
  const french = useParams().lang === "fr"
  return <div className="nothing" role="alert">
    <h1>{french ? "La boutique ne répond pas" : "The shop can't be reached right now"}</h1>
    <p>{french ? "Réessayez dans une minute." : "Please try again in a minute."}</p>
    <button onClick={() => retry()}>{french ? "Réessayer" : "Try again"}</button>
  </div>
}
