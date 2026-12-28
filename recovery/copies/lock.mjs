// Locks and opens files in the age format (https://age-encryption.org), so the tool "age" opens them too, without this code.
// A server has only the public keys (age1…). What it sent away it can't read again. The private key is the owner's, never on a server.
import { createReadStream, createWriteStream } from "node:fs"
import { Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { Decrypter, Encrypter } from "age-encryption"

const write = (stream, file) => pipeline(Readable.fromWeb(stream), createWriteStream(file, { mode: 0o600 }))

export async function lock(from, to, keys) {
  const age = new Encrypter()
  if (!keys.length) throw new Error("no key to lock with")
  for (const key of keys) {
    if (!key.startsWith("age1")) throw new Error("COPIES_TO holds public keys only, and they begin with age1")
    age.addRecipient(key)
  }
  await write(await age.encrypt(Readable.toWeb(createReadStream(from))), to)
}
export async function open(stream, to, privateKeys) {
  const age = new Decrypter()
  for (const key of privateKeys) age.addIdentity(key)
  await write(await age.decrypt(stream), to)
}
/** The private keys in a key file as "age-keygen" writes it. */
export const keysIn = (text) => text.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("AGE-SECRET-KEY-"))
