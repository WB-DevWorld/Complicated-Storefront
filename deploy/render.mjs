// Fills in deploy/compose.yml (or deploy/dashboard.yml, for "dashboard-staging") for one environment. The host names and the secrets to ask for come
// from the shop records, so a new shop needs no change here.
import { readFileSync } from "node:fs"

export const environments = { staging: "config/cetech-staging.json", production: "config/cetech.json" }
/**
 * The environments whose compose file has the parts for many brands: the names of the dashboard, a volume, the road
 * for brands' own domains and SHOP_COPIES. Any other gets the file it had before (tests/unit/production-compose.yml).
 * Production joins after its opening, once staging has run and gone back with them.
 */
const manyBrands = ["staging"]
/**
 * The operator dashboard beside an environment's shops. The shops ask it at `inside`, on the server's own network, once
 * SETTINGS_KEY is typed on both sides. `open` gives it and the drafts their public addresses. Another environment's
 * stays false until a real staff sign-in was tested (dashboard/tests/live/sign-in.mjs) and the DNS records exist; staging's
 * passed all 13 steps on 26 December 2026. `subnet` is its own
 * network's range, which must be free on that server.
 */
export const dashboards = {
  staging: { open: true, host: "staging-shops.cetechbpa.com", preview: "staging-shops-preview.cetechbpa.com", inside: "http://storefront-dashboard:3000", subnet: "10.213.48.0/28",
    signIn: { issuer: "https://stagingiam.accesslobby.com/realms/accesslobby-first-party", api: "https://stagingapi.accesslobby.com", clientId: "storefront-dashboard-staging" } },
}
const root = new URL("..", import.meta.url)
export const shopsOf = (environment) => {
  if (!Object.hasOwn(environments, environment)) throw new Error("staging or production")
  return JSON.parse(readFileSync(new URL(environments[environment], root), "utf8"))
}

/** The names of every environment variable a record points to: medusa.urlEnv, edgeKeyEnv and so on. */
function variables(value) {
  if (!value || typeof value !== "object") return []
  return Object.entries(value).flatMap(([key, v]) => (key.endsWith("Env") && typeof v === "string" ? [v] : variables(v)))
}

const pattern = (file, brands) => readFileSync(new URL(file, root), "utf8").replace(/^#many-brands.*\n([^]*?)^#end of many-brands\n/gm, brands ? "$1" : "").replace(/^#.*\n/gm, "")
const write = (file, fill, brands) => `# Written by deploy/render.mjs. Change ${file} on main instead.\n${Object.entries(fill).reduce((text, [k, v]) => text.replaceAll(k, () => v), pattern(file, brands))}`
/** Closed by `release.mjs close`. The mark sits on the copies, so it outlives a release. */
export const isClosed = (copies) => Object.values(copies).some((c) => c.closed)
const isImage = (image) => /^[a-z0-9./:_-]+(@sha256:[0-9a-f]{64})?$/.test(image)

/** One public address on the server's router, with its certificate. */
const route = (name, host, service, more = []) => [["rule", `Host(\`${host}\`)`], ["entrypoints", "websecure"], ["tls.certresolver", "letsencrypt"], ["service", service], ...more].map(([k, v]) => [`http.routers.${name}.${k}`, v])

/** The image of recovery/copies, by the digest that the workflow "Copies elsewhere" gave it on main. */
export const elsewhere = "ghcr.io/wb-devworld/complicated-storefront@sha256:bc3472229b1a4635c714f2ffee37c6618547113a6ffdd2337aa2787837d4e180"
/**
 * Every setting a compose file asks for, by name, to be kept in the copies. COPIES_… itself is left out: whoever starts
 * a new server types those again, so that a practice can't write among the real copies.
 */
export const keptOf = (text) => [...new Set([...[...text.replace(/^\s*#.*$/gm, "").matchAll(/(?<!\$)\$\{([A-Z_]+)/g)].map(([, name]) => name), "COMPOSE_PROFILES"])].filter((name) => !name.startsWith("COPIES_")).sort()

const keptLines = (text) => keptOf(text).map((v) => `      KEEP_${v}: \${${v}:-}`)

/** The dashboard runs one copy: the newest. The other stays in release.json, to go back to. */
export function renderDashboard(environment, copies, site = dashboards[environment]) {
  shopsOf(environment)
  if (!site) throw new Error(`no dashboard for ${environment}: name its addresses in deploy/render.mjs`)
  const { image, commit, mark = commit } = Object.values(copies).sort((x, y) => y.order - x.order)[0]
  if (!isImage(image) || !/^[0-9a-f]{40}$/.test(commit) || !/^[0-9a-f]{40}(-\d+)?$/.test(mark)) throw new Error(`not a copy: ${image} ${commit}`)
  const name = "storefront-dashboard", labels = site.open ? [["enable", "true"], ["docker.network", "dokploy-network"], ...route(name, site.host, name), [`http.services.${name}.loadbalancer.server.port`, "3000"]] : []
  const kept = keptLines(pattern("deploy/dashboard.yml")).join("\n")
  return write("deploy/dashboard.yml", { "@KEPT@": kept, "@ELSEWHERE@": elsewhere, "@ENVIRONMENT@": environment, "@IMAGE@": image, "@MARK@": mark, "@RECORDS@": environments[environment],
    "@ORIGIN@": `https://${site.host}`, "@PREVIEW@": `https://${site.preview}`, "@ISSUER@": site.signIn.issuer, "@API@": site.signIn.api, "@CLIENT@": site.signIn.clientId, "@SUBNET@": site.subnet,
    "@LABELS@": labels.length ? `\n    labels:\n${labels.map(([k, v]) => `      - ${JSON.stringify(`traefik.${k}=${v}`)}`).join("\n")}` : "" })
}

/**
 * The road for brands' own domains, for a server where PLATFORM_EDGE_KEY is typed (docs/runbooks/HOSTING.md).
 * Cloudflare adds the key as a header, so a new domain needs no release, and nothing without the key matches.
 * The server fills in the key: neither the repository nor the deploy branch holds it. With no key each line is
 * empty, so there is no such route. Never "traefik…rule: ${KEY:+…}": a rule that is empty gets the router's
 * default rule. The priority is far below zero, so every team's own route on this router comes first, and the
 * newest release is still the highest of ours.
 */
const forDomains = (name, order) => [
  `rule=Header(\`x-platform-key\`, \`\${PLATFORM_EDGE_KEY}\`)`, `priority=${order - 1_000_000}`, "entrypoints=websecure", "tls=true", `service=${name}`,
].map((line) => `\${PLATFORM_EDGE_KEY:+traefik.http.routers.${name}-domains.${line}}`)
/**
 * SHOP_COPIES containers of the newest release share its visitors, one without the setting. The release before
 * keeps one, ready to take over. A release stops the extra ones of the release before it while they serve, so
 * with more than one a request that reached nobody is sent once more. One that did reach a copy never is.
 */
const forMore = (name) => [`middlewares.${name}.retry.attempts=3`, `routers.${name}.middlewares=${name}`, `routers.${name}-domains.middlewares=${name}`].map((line, i) => (i < 2 ? `\${SHOP_COPIES:+traefik.http.${line}}` : `\${PLATFORM_EDGE_KEY:+\${SHOP_COPIES:+traefik.http.${line}}}`))

/** `copies` is { a: { image, order }, b: … }. The highest order gets the visitors. `shops` are the environment's own records and `brands` its place in the list above, unless a test gives others. `site` is its dashboard. */
export function render(environment, copies, shops, brands = manyBrands.includes(environment), site = dashboards[environment]) {
  if (environment.startsWith("dashboard-")) return renderDashboard(environment.slice("dashboard-".length), copies)
  shops ??= shopsOf(environment)
  const hosts = [...new Set(shops.flatMap((s) => s.hosts))]
  for (const h of hosts) if (!/^[a-z0-9.-]+$/.test(h)) throw new Error(`not a host name: ${h}`)
  const rule = hosts.map((h) => `Host(\`${h}\`)`).join(" || "), newest = Math.max(...Object.values(copies).map((c) => c.order))
  const secrets = [...new Set(variables(shops))].filter((v) => v !== "MEDUSA_URL").sort()
  // Both copies must know which orders had their email. Only a shop that sends them needs the folder.
  const mails = shops.some((s) => s.orderEmails), marks = "/marks"
  // Staff see their drafts here, each behind a signed link. A router of its own, so its certificate can't hold up the shops'.
  const drafts = (name, order) => (site?.open ? route(`${name}-preview`, site.preview, name, [["priority", `${1000 + order}`]]).map(([k, v]) => `traefik.${k}=${v}`) : [])
  const services = Object.entries(copies).sort().map(([letter, { image, order }]) => {
    if (!/^[ab]$/.test(letter) || !Number.isInteger(order) || !isImage(image)) throw new Error(`not a copy: ${letter} ${image} ${order}`)
    const name = `storefront-${environment}-${letter}`
    const routes = [["enable", "true"], ["docker.network", "dokploy-network"],
      ...[["rule", rule], ["priority", `${1000 + order}`], ["entrypoints", "websecure"], ["tls.certresolver", "letsencrypt"], ["service", name]].map(([k, v]) => [`http.routers.${name}.${k}`, v]),
      [`http.services.${name}.loadbalancer.server.port`, "3000"]]
    // A list, because only there may a whole line depend on a setting. An empty line is a label without a name, which the router passes over.
    const labels = brands ? [...routes.map(([k, v]) => `traefik.${k}=${v}`), ...drafts(name, order), ...forDomains(name, order), ...forMore(name)].map((l) => `- ${JSON.stringify(l)}`)
      : routes.map(([k, v]) => `traefik.${k}: ${/^[a-z-]+$/.test(v) && v !== "true" ? v : JSON.stringify(v)}`)
    return `  ${name}:
    <<: *shop
    image: ${image}${brands && order === newest ? "\n    scale: ${SHOP_COPIES:-1}" : ""}
    labels:
${labels.map((l) => `      ${l}`).join("\n")}`
  })
  // "settings" is the one place that lasts, for SETTINGS_COPY and the pictures staff uploaded. The folder is the
  // image's own user's already, so the volume is too, also when a release from before it runs.
  const volumes = [...(brands ? [["settings", "/home/node"]] : []), ...(mails ? [["order-email-marks", marks]] : [])]
  const fill = { "@ENVIRONMENT@": environment, "@RECORDS@": environments[environment], "@SECRETS@": [...secrets.map((v) => `    ${v}: \${${v}:?Set ${v} in the Environment tab}`), ...(mails ? [`    ORDER_EMAIL_MARKS: ${marks}`] : [])].join("\n"),
    "@MARKS@": volumes.length ? `\n  volumes: [${volumes.map((v) => `"${v.join(":")}"`).join(", ")}]` : "", "@VOLUME@": volumes.length ? `\n\nvolumes:\n${volumes.map(([v]) => `  ${v}:`).join("\n")}` : "",
    "@PAYMENTS_CLOSED@": isClosed(copies) ? '"yes"' : "${PAYMENTS_CLOSED:-}", "@COPIES@": services.join("\n"), "@INSIDE@": site?.inside ?? "", "@PREVIEW@": site ? `https://${site.preview}` : "" }
  // The name of a kept folder is its volume's, so that recovery/rebuild.sh knows where it belongs.
  fill["@FOLDERS@"] = mails ? `\n    volumes: [{type: volume, source: order-email-marks, target: ${marks}, read_only: true, volume: {nocopy: true}}]` : ""
  fill["@ELSEWHERE@"] = elsewhere
  const text = write("deploy/compose.yml", fill, brands)
  return text.replace("@KEPT@", () => [...(mails ? [`      FOLDERS: order-email-marks=${marks}`] : []), ...keptLines(text)].join("\n"))
}
