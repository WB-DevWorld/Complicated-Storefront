// Fills in deploy/compose.yml (or deploy/dashboard.yml, for "dashboard-staging") for one environment. The host names and the secrets to ask for come
// from the shop records, so a new shop needs no change here.
import { readFileSync } from "node:fs"

export const environments = { staging: "config/cetech-staging.json", production: "config/cetech.json" }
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

const pattern = (file) => readFileSync(new URL(file, root), "utf8").replace(/^#.*\n/gm, "")
const write = (file, fill) => `# Written by deploy/render.mjs. Change ${file} on main instead.\n${Object.entries(fill).reduce((text, [k, v]) => text.replaceAll(k, () => v), pattern(file))}`
/** Closed by `release.mjs close`. The mark sits on the copies, so it outlives a release. */
export const isClosed = (copies) => Object.values(copies).some((c) => c.closed)
const isImage = (image) => /^[a-z0-9./:_-]+(@sha256:[0-9a-f]{64})?$/.test(image)

/** The dashboard runs one copy: the newest. The other stays in release.json, to go back to. */
function renderDashboard(environment, copies) {
  shopsOf(environment)
  const { image, commit } = Object.values(copies).sort((x, y) => y.order - x.order)[0]
  if (!isImage(image) || !/^[0-9a-f]{40}$/.test(commit)) throw new Error(`not a copy: ${image} ${commit}`)
  return write("deploy/dashboard.yml", { "@IMAGE@": image, "@COMMIT@": commit, "@RECORDS@": environments[environment] })
}

/** `copies` is { a: { image, order }, b: … }. The highest order gets the visitors. `shops` are the environment's own records, unless a test gives others. */
export function render(environment, copies, shops) {
  if (environment.startsWith("dashboard-")) return renderDashboard(environment.slice("dashboard-".length), copies)
  shops ??= shopsOf(environment)
  const hosts = [...new Set(shops.flatMap((s) => s.hosts))]
  for (const h of hosts) if (!/^[a-z0-9.-]+$/.test(h)) throw new Error(`not a host name: ${h}`)
  const rule = JSON.stringify(hosts.map((h) => `Host(\`${h}\`)`).join(" || "))
  const secrets = [...new Set(variables(shops))].filter((v) => v !== "MEDUSA_URL").sort()
  // Both copies must know which orders had their email. Only a shop that sends them needs the folder.
  const mails = shops.some((s) => s.orderEmails), marks = "/marks"
  const services = Object.entries(copies).sort().map(([letter, { image, order }]) => {
    if (!/^[ab]$/.test(letter) || !Number.isInteger(order) || !isImage(image)) throw new Error(`not a copy: ${letter} ${image} ${order}`)
    const name = `storefront-${environment}-${letter}`
    return `  ${name}:
    <<: *shop
    image: ${image}
    labels:
      traefik.enable: "true"
      traefik.docker.network: dokploy-network
      traefik.http.routers.${name}.rule: ${rule}
      traefik.http.routers.${name}.priority: "${1000 + order}"
      traefik.http.routers.${name}.entrypoints: websecure
      traefik.http.routers.${name}.tls.certresolver: letsencrypt
      traefik.http.routers.${name}.service: ${name}
      traefik.http.services.${name}.loadbalancer.server.port: "3000"`
  })
  const fill = { "@RECORDS@": environments[environment], "@SECRETS@": [...secrets.map((v) => `    ${v}: \${${v}:?Set ${v} in the Environment tab}`), ...(mails ? [`    ORDER_EMAIL_MARKS: ${marks}`] : [])].join("\n"),
    "@MARKS@": mails ? `\n  volumes: ["order-email-marks:${marks}"]` : "", "@VOLUME@": mails ? "\n\nvolumes:\n  order-email-marks:" : "",
    "@PAYMENTS_CLOSED@": isClosed(copies) ? '"yes"' : "${PAYMENTS_CLOSED:-}", "@COPIES@": services.join("\n") }
  return write("deploy/compose.yml", fill)
}
