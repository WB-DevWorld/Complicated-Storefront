"use client"
/** Shown when Medusa can't be reached. It says nothing about payment, because it doesn't know. */
export default function Trouble({ reset }: { reset: () => void }) {
  const french = typeof document !== "undefined" && document.documentElement.lang.startsWith("fr")
  return <div className="nothing" role="alert">
    <p>{french ? "La boutique ne répond pas. Réessayez dans une minute." : "The shop can't be reached right now. Please try again in a minute."}</p>
    <button onClick={reset}>{french ? "Réessayer" : "Try again"}</button>
  </div>
}
