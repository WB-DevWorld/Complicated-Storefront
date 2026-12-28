// Moves the branch that Dokploy deploys for one environment. Used by the release workflows.
//
//   node deploy/release.mjs now     <staging|production>                         what runs there
//   node deploy/release.mjs publish <staging|production> <commit> <image@digest>  release it
//   node deploy/release.mjs back    <staging|production>                         the release before
//   node deploy/release.mjs close   <staging|production>                         nobody can start a payment
//   node deploy/release.mjs open    <staging|production>                         the shop records decide again
//   node deploy/release.mjs copy    dashboard-staging <commit>                   copy its databases first, for that release
//
// "dashboard-staging" is the operator dashboard, in the same way. Compose stops the old dashboard before the new
// file's copy is made, so a release is two steps: "copy" changes only the containers that make the copies, while the
// old dashboard runs on; deploy/check-copy.mjs waits for them; "publish" then doesn't make them again.
//
// The branch `deploy-<environment>` is not a place to work. It holds compose.yml, which names exact
// images, and release.json, which says what they are. It only moves forward: going back is a new
// commit too, and nothing is force-pushed. (The idea is CETECH_Medusa's ops/release-staging.sh.)
import { execFileSync } from "node:child_process"
import { isClosed, render } from "./render.mjs"

/** A release replaces the copy that is not serving. The mark of the database copies made for it moves with it. */
export function publish(copies, commit, image) {
  if (!isCommit(commit)) throw new Error(`not a full commit: ${commit}`)
  const [newest, before] = byAge(copies), mark = newest?.[1].mark
  const letter = before?.[0] ?? (newest?.[0] === "a" ? "b" : "a")
  return { ...unmarked(copies), [letter]: { commit, image, order: (newest?.[1].order ?? 0) + 1, ...(isClosed(copies) ? { closed: true } : {}), ...(mark?.startsWith(`${commit}-`) ? { mark } : {}) } }
}
/**
 * The first step of a dashboard's release: the file that runs now, with a new mark for the containers that make the
 * copies. Never a freshly rendered file: a line that is new there would replace the old dashboard as well.
 */
export function copyFirst(copies, text, mark) {
  const [newest] = byAge(copies)
  if (!newest || !/^    environment:\n      RELEASE: "[^"]*"$/m.test(text)) throw new Error("nothing here makes copies")
  return { copies: { ...unmarked(copies), [newest[0]]: { ...newest[1], mark } }, text: text.replace(/^      RELEASE: "[^"]*"$/gm, `      RELEASE: "${mark}"`) }
}
const isCommit = (text) => /^[0-9a-f]{40}$/.test(text)
/** Going back must make copies too, so an old mark may not stay behind. */
const unmarked = (copies) => Object.fromEntries(Object.entries(copies).map(([letter, { mark: _, ...copy }]) => [letter, copy]))
/** Going back replaces the newest copy with the release before it, which serves meanwhile. */
export function back(copies) {
  const [newest, before] = byAge(copies)
  if (!before) throw new Error("there is no release before this one")
  return unmarked({ ...copies, [newest[0]]: { ...before[1], order: newest[1].order + 1 } })
}
/** Closes payment in both copies, so neither can open it by taking over. A release or going back leaves it closed. */
export const payments = (copies, closed) => Object.fromEntries(Object.entries(copies).map(([letter, { closed: _, ...copy }]) => [letter, closed ? { ...copy, closed } : copy]))
export const byAge = (copies) => Object.entries(copies).sort((x, y) => y[1].order - x[1].order)

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [action, environment, commit, image] = process.argv.slice(2), remote = process.env.REMOTE ?? "origin", branch = `refs/heads/deploy-${environment}`
  if (!/^(staging|production|dashboard-staging)$/.test(environment)) throw new Error("staging, production or dashboard-staging")
  if (action === "copy" && !(environment.startsWith("dashboard-") && isCommit(commit))) throw new Error("copy is for the dashboard, with a full commit")
  const git = (args, input) => execFileSync("git", args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "inherit"] }).trim()
  const parent = git(["ls-remote", remote, branch]).split("\t")[0]
  if (parent) git(["fetch", "-q", remote, parent])
  const copies = parent ? JSON.parse(git(["show", `${parent}:release.json`])) : {}
  if (action === "now") console.log(byAge(copies)[0]?.[1].commit ?? "")
  else if (action === "copy" && !parent) console.log("")
  else {
    const shut = action === "close" || action === "open"
    // A new mark each time, or a second try would be content with the copy of the first.
    const mark = `${commit}-${Date.now()}`, first = action === "copy" ? copyFirst(copies, git(["show", `${parent}:compose.yml`]) + "\n", mark) : undefined
    const next = first ? first.copies : action === "publish" ? publish(copies, commit, image) : action === "back" ? back(copies) : shut ? payments(copies, action === "close") : undefined
    if (shut && (!parent || environment.startsWith("dashboard-"))) throw new Error("there is no shop here")
    if (!next) throw new Error(`unknown action: ${action}`)
    const serving = byAge(next)[0][1].commit, blob = (text) => git(["hash-object", "-w", "--stdin"], text)
    const tree = git(["mktree"], `100644 blob ${blob(first?.text ?? render(environment, next))}\tcompose.yml\n100644 blob ${blob(`${JSON.stringify(next, null, 2)}\n`)}\trelease.json\n`)
    const made = git(["commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", first ? `Copy the databases of ${environment} for ${commit}` : action === "back" ? `Put ${environment} back to ${serving}` : shut ? `${action === "close" ? "Close" : "Open"} payment on ${environment}` : `Release ${serving} to ${environment}`])
    git(["push", "-q", remote, `${made}:${branch}`])
    console.log(first ? mark : serving)
  }
}
