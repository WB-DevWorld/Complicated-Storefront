import { readFile } from "node:fs/promises"
import { alerts, checkOf } from "@/lib/trouble"
import { backendOf } from "../../../backend"

export const dynamic = "force-dynamic"
/** The back end has no public address, so this says for it whether it answers, and whether a job waits too long or was given up. */
async function backend() {
  const to = backendOf()
  if (!to) return { backEnd: "off", jobs: "off" } as const
  try {
    const answer = await fetch(`${to.url}/healthz`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2000) })
    if (!answer.ok) throw new Error()
    const { jobs } = await answer.json() as { jobs?: { late: number; gaveUp: number } }
    return { backEnd: "ok", jobs: !jobs ? "unknown" : jobs.late + jobs.gaveUp > 0 ? "attention" : "ok" } as const
  } catch { return { backEnd: "attention", jobs: "unknown" } as const }
}
/** deploy/dashboard.yml writes "failed" here when a database could not be copied on this server. */
async function copies() {
  const marks = await Promise.all(["dashboard", "backend"].map((name) => readFile(`/copied/${name}`, "utf8").catch(() => "")))
  return marks.some((mark) => mark.startsWith("failed")) ? "attention" : marks[0] ? "ok" : "unknown"
}
export const GET = async () => alerts({ serverErrors: checkOf("serverErrors"), signInFailures: checkOf("signInFailures"), ...await backend(), copies: await copies() })
