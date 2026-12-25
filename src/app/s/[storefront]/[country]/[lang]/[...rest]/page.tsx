import { notFound } from "next/navigation"

// Asked for here, or the browser puts the shop's bare name back once the scripts run.
export function generateMetadata() { notFound() }
export default function Nothing() { notFound() }
