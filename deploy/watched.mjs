// What the alarm (edge/watch.mjs) reads: the shop's name, its home page and its health address, one a line.
//   node deploy/watched.mjs <staging|production>
import { shopsOf } from "./render.mjs"

export function watched(environment) {
  const [shop] = shopsOf(environment), country = shop.checkoutCountries[0] ?? shop.seo?.indexedCountries?.[0] ?? "gh"
  return [environment === "production" ? shop.name : `${shop.name} ${environment}`, `${shop.publicOrigin}${shop.publicPath}/${country}/${shop.defaultLanguage}`, `https://${shop.hosts[0]}/healthz`]
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:///").href) console.log(watched(process.argv[2]).join("\n"))
