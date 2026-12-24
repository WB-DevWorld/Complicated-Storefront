// Moves the branch that Dokploy deploys for one environment. Used by the release workflows.
//
//   node deploy/release.mjs now     <staging|production>                         what runs there
//   node deploy/release.mjs publish <staging|production> <commit> <image@digest>  release it
//   node deploy/release.mjs back    <staging|production>                         the release before
//   node deploy/release.mjs close   <staging|production>                         nobody can start a payment
//   node deploy/release.mjs open    <staging|production>                         the shop records decide again
//
// "dashboard-staging" is the operator dashboard, in the same way.
//
// The branch `deploy-<environment>` is not a place to work. It holds compose.yml, which names exact
// images, and release.json, which says what they are. It only moves forward: going back is a new
// commit too, and nothing is force-pushed. (The idea is CETECH_Medusa's ops/release-staging.sh.)
import { execFileSync } from "node:child_process"
import { isClosed, render } from "./render.mjs"

/** A release replaces the copy that is not serving. */
export function publish(copies, commit, image) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`not a full commit: ${commit}`)
  const [newest, before] = byAge(copies)
  const letter = before?.[0] ?? (newest?.[0] === "a" ? "b" : "a")
  return { ...copies, [letter]: { commit, image, order: (newest?.[1].order ?? 0) + 1, ...(isClosed(copies) ? { closed: true } : {}) } }
}
/** Going back replaces the newest copy with the release before it, which serves meanwhile. */
export function back(copies) {
  const [newest, before] = byAge(copies)
  if (!before) throw new Error("there is no release before this one")
  return { ...copies, [newest[0]]: { ...before[1], order: newest[1].order + 1 } }
}
/** Closes payment in both copies, so neither can open it by taking over. A release or going back leaves it closed. */
export const payments = (copies, closed) => Object.fromEntries(Object.entries(copies).map(([letter, { closed: _, ...copy }]) => [letter, closed ? { ...copy, closed } : copy]))
export const byAge = (copies) => Object.entries(copies).sort((x, y) => y[1].order - x[1].order)

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [action, environment, commit, image] = process.argv.slice(2), remote = process.env.REMOTE ?? "origin", branch = `refs/heads/deploy-${environment}`
  if (!/^(staging|production|dashboard-staging)$/.test(environment)) throw new Error("staging, production or dashboard-staging")
  const git = (args, input) => execFileSync("git", args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "inherit"] }).trim()
  const parent = git(["ls-remote", remote, branch]).split("\t")[0]
  if (parent) git(["fetch", "-q", remote, parent])
  const copies = parent ? JSON.parse(git(["show", `${parent}:release.json`])) : {}
  if (action === "now") console.log(byAge(copies)[0]?.[1].commit ?? "")
  else {
    const shut = action === "close" || action === "open"
    const next = action === "publish" ? publish(copies, commit, image) : action === "back" ? back(copies) : shut ? payments(copies, action === "close") : undefined
    if (shut && (!parent || environment.startsWith("dashboard-"))) throw new Error("there is no shop here")
    if (!next) throw new Error(`unknown action: ${action}`)
    const serving = byAge(next)[0][1].commit, blob = (text) => git(["hash-object", "-w", "--stdin"], text)
    const tree = git(["mktree"], `100644 blob ${blob(render(environment, next))}\tcompose.yml\n100644 blob ${blob(`${JSON.stringify(next, null, 2)}\n`)}\trelease.json\n`)
    const made = git(["commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", action === "back" ? `Put ${environment} back to ${serving}` : shut ? `${action === "close" ? "Close" : "Open"} payment on ${environment}` : `Release ${serving} to ${environment}`])
    git(["push", "-q", remote, `${made}:${branch}`])
    console.log(serving)
  }
}
