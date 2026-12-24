# Customers who sign in: what Medusa needs (request M7)

**Written 24 December 2026.** A small sign-in provider for CETECH Medusa. With it, Medusa's own customer addresses do the rest: orders, saved addresses, and putting a customer on a basket. We offer it as a starting point. The Medusa team owns the code that goes into their repository.

**Tested** on our own machine with CETECH Medusa's code at `6a3b246`, a new database and one made-up product, through the shop in a phone-sized browser: sign in, save an address, order, see the order, remove the address, sign out. AccessLobby was a stand-in. **Not tested:** staging, a real AccessLobby sign-in, or an existing customer list.

## How it works

1. The shop's server knows who is signed in, from AccessLobby. It signs a note that is good for one minute: "person X is signed in with shop Y". The key stays on the shop's server.
2. `POST /auth/customer/shop` with `{ "note": "…" }` checks the note with that shop's public key and answers with Medusa's usual customer token.
3. The first time, the shop makes the customer with `POST /store/customers`, with the email that AccessLobby has confirmed.

The person's AccessLobby ID is the identity, never the email. A second person with the same email is refused by Medusa, and the shop asks them to get in touch.

## Things we found that matter for Medusa itself

- **`authMethodsPerActor` is part of the change.** It says which ways of signing in each kind of user has: staff by password, customers only through a shop. Please keep it.
- **Put the customer on the basket before the address is saved.** Afterwards, Medusa replaces the email typed at checkout with the account's.
- **A customer's order list covers every sales channel.** The shop shows only orders whose `metadata.storefront` is its own, which the shop writes on each basket.

## Settings

| Where | Name | Value |
|---|---|---|
| Medusa | `SHOP_SIGN_IN_KEYS` | One public key for each shop, by the shop's id: `{"<shop id>":{"kty":"EC","crv":"P-256","x":"…","y":"…"}}` |
| Shop | the variable named by `medusa.customerKeyEnv` in the shop's record | The private key (PKCS #8, P-256). Typed on the server by the owner |

Whoever holds a shop's private key can ask for any customer who uses this way in. Keep one key for each shop and environment.

## The code

`src/modules/shop-sign-in/index.ts`

```ts
import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ShopSignInProvider from "./service"

export default ModuleProvider(Modules.AUTH, { services: [ShopSignInProvider] })
```

`src/modules/shop-sign-in/note.ts`

```ts
import { createPublicKey, verify, type JsonWebKey } from "node:crypto"

/** One public key for each shop server, by shop id. The private half never leaves that server. */
export type ShopKeys = Record<string, JsonWebKey>
const LIFE = 60, CLOCK = 5
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function parseKeys(text: string): ShopKeys {
  const keys = JSON.parse(text) as ShopKeys
  for (const [shop, key] of Object.entries(keys)) {
    if (!/^[a-z0-9-]+$/.test(shop) || key.kty !== "EC" || key.crv !== "P-256" || key.d) throw new Error(`The sign-in key of ${shop} is not a public P-256 key`)
  }
  return keys
}

/**
 * A shop's signed note (a JWT, ES256): "this AccessLobby person is signed in with me". It is good
 * for a minute. Returns the person, or null for anything that is not exactly right.
 */
export function readNote(note: unknown, keys: ShopKeys, now = Date.now()): { shop: string; person: string } | null {
  if (typeof note !== "string" || note.length > 2000) return null
  const parts = note.split(".")
  if (parts.length !== 3) return null
  try {
    const read = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"))
    const head = read(parts[0]!), body = read(parts[1]!)
    const key = typeof head.kid === "string" && Object.prototype.hasOwnProperty.call(keys, head.kid) ? keys[head.kid] : undefined
    if (head.alg !== "ES256" || !key) return null
    const good = verify("sha256", Buffer.from(`${parts[0]}.${parts[1]}`), { key: createPublicKey({ key, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(parts[2]!, "base64url"))
    const at = now / 1000
    if (!good || body.iss !== head.kid || body.aud !== "medusa-customer" || !uuid.test(body.sub)) return null
    if (!Number.isInteger(body.iat) || !Number.isInteger(body.exp) || body.iat > at + CLOCK || body.exp <= at || body.exp - body.iat > LIFE) return null
    return { shop: head.kid, person: body.sub }
  } catch {
    return null
  }
}
```

`src/modules/shop-sign-in/service.ts`

```ts
import type { AuthenticationInput, AuthenticationResponse, AuthIdentityProviderService } from "@medusajs/framework/types"
import { AbstractAuthModuleProvider, MedusaError } from "@medusajs/framework/utils"
import { parseKeys, readNote, type ShopKeys } from "./note"

/** Customers who signed in to a shop with AccessLobby. The person's ID is the identity, never the email. */
export default class ShopSignInProvider extends AbstractAuthModuleProvider {
  static identifier = "shop-sign-in"
  static DISPLAY_NAME = "Shop sign-in"
  private readonly keys: ShopKeys

  constructor(_container: Record<string, unknown>, options: { keys: string }) {
    // @ts-ignore Medusa's own providers do the same
    super(...arguments)
    this.keys = parseKeys(options.keys)
  }

  async authenticate(data: AuthenticationInput, identities: AuthIdentityProviderService): Promise<AuthenticationResponse> {
    const actor = (data as { actor_type?: string }).actor_type // passed by the route, missing from the type
    const found = actor === "customer" ? readNote((data.body as { note?: unknown } | undefined)?.note, this.keys) : null
    if (!found) return { success: false, error: "This sign-in could not be checked" }
    try {
      return { success: true, authIdentity: await identities.retrieve({ entity_id: found.person }) }
    } catch (error) {
      if ((error as MedusaError).type !== MedusaError.Types.NOT_FOUND) throw error
      return { success: true, authIdentity: await identities.create({ entity_id: found.person }) }
    }
  }

  async register(): Promise<AuthenticationResponse> {
    return { success: false, error: "Accounts are made in AccessLobby" }
  }
}
```

`medusa-config.ts`

```diff
@@ -51,6 +51,14 @@ if (paymentProviders.length) {
   modules.push({ resolve: "@medusajs/medusa/payment", options: { providers: paymentProviders } })
 }
 
+// Customers who signed in to one of our shops with AccessLobby. Without keys, no customer can sign in.
+if (process.env.SHOP_SIGN_IN_KEYS) {
+  modules.push({ resolve: "@medusajs/medusa/auth", options: { providers: [
+    { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
+    { resolve: "./src/modules/shop-sign-in", id: "shop", options: { keys: process.env.SHOP_SIGN_IN_KEYS } },
+  ] } })
+}
+
 // Uploaded pictures and files in a bucket (S3-compatible), needed once Medusa runs on more than one
 // server (CM-034). Without S3_BUCKET, Medusa's own default: a folder on this server.
 if (process.env.S3_BUCKET) {
@@ -95,6 +103,8 @@ module.exports = defineConfig({
       authCors: process.env.AUTH_CORS || "http://localhost:9000",
       jwtSecret: required("JWT_SECRET"),
       cookieSecret: required("COOKIE_SECRET"),
+      // Staff sign in by password, customers only through a shop.
+      authMethodsPerActor: { user: ["emailpass"], customer: process.env.SHOP_SIGN_IN_KEYS ? ["shop"] : [] },
     },
   },
   admin: {
```
