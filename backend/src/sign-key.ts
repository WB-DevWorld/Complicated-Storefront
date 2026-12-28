import { generateKeyPairSync } from "node:crypto"

// The pair for signing who gets the money of a sale (docs/architecture/OPENING-A-STORE.md). Shown once and kept nowhere.
const { privateKey, publicKey } = generateKeyPairSync("ed25519")
console.log(`For our back end alone. Secret:\nCORE_SIGN_KEY='${JSON.stringify(privateKey.export({ format: "jwk" }))}'\n\nFor Medusa. Not secret:\nCORE_PUBLIC_KEYS='${JSON.stringify([publicKey.export({ format: "jwk" })])}'`)
