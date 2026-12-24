import { generateKeyPairSync } from "node:crypto"
import { compactVerify } from "jose"
import { expect, it } from "vitest"
import { note } from "@/auth/customer"
import type { Storefront } from "@/lib/config"

it("signs with a key typed as a PEM, or on one line", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const shop = { id: "east" } as Storefront
  for (const text of [privateKey.export({ type: "pkcs8", format: "pem" }).toString(), `${privateKey.export({ type: "pkcs8", format: "der" }).toString("base64")}\n`]) {
    const { payload } = await compactVerify(note(shop, "person-1", text), publicKey)
    expect(JSON.parse(new TextDecoder().decode(payload))).toMatchObject({ iss: "east", sub: "person-1", aud: "medusa-customer" })
  }
})
