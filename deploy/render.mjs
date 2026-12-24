// Fills in deploy/compose.yml for one environment. The host names and the secrets to ask for come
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

/** `copies` is { a: { image, order }, b: … }. The highest order gets the visitors. */
export function render(environment, copies) {
  const shops = shopsOf(environment), hosts = [...new Set(shops.flatMap((s) => s.hosts))]
  for (const h of hosts) if (!/^[a-z0-9.-]+$/.test(h)) throw new Error(`not a host name: ${h}`)
  const rule = JSON.stringify(hosts.map((h) => `Host(\`${h}\`)`).join(" || "))
  const secrets = [...new Set(variables(shops))].filter((v) => v !== "MEDUSA_URL").sort()
  const services = Object.entries(copies).sort().map(([letter, { image, order }]) => {
    if (!/^[ab]$/.test(letter) || !Number.isInteger(order) || !/^[a-z0-9./:_-]+(@sha256:[0-9a-f]{64})?$/.test(image)) throw new Error(`not a copy: ${letter} ${image} ${order}`)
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
  const fill = { "@RECORDS@": environments[environment], "@SECRETS@": secrets.map((v) => `    ${v}: \${${v}:?Set ${v} in the Environment tab}`).join("\n"), "@COPIES@": services.join("\n") }
  const pattern = readFileSync(new URL("deploy/compose.yml", root), "utf8").replace(/^#.*\n/gm, "")
  return `# Written by deploy/render.mjs. Change deploy/compose.yml on main instead.\n${Object.entries(fill).reduce((text, [k, v]) => text.replaceAll(k, () => v), pattern)}`
}
