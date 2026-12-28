import type { Tx } from "../platform/index.js"

/** "unsure": it was handed to the mail service, or was about to be, and nobody knows what became of it. Never repeated by itself. */
export type MailState = "waiting" | "sending" | "sent" | "failed" | "unsure"

/**
 * For other areas, each in its own transaction: the message is kept exactly when the change it tells of is. `key` names
 * one message for ever, and the area that uses it: `answer|…`. `shop|…` is for what a shop hands over (messages.controller.ts). Which areas may: migrations/messages.
 */
export const mails = {
  /** Kept once, however often it comes. */
  add: (tx: Tx, m: { key: string; shop: string; address: string; subject: string; words: string }) => tx.query("select messages.add_mail($1, $2, $3, $4, $5)", [m.key, m.shop, m.address, m.subject, m.words]),
  /** Nobody typed it and nobody looks after it: tried again by itself, for so many `hours`. Kept once too. */
  notice: (tx: Tx, m: { key: string; shop: string; address: string; subject: string; words: string; hours: number }) => tx.query("select messages.add_notice($1, $2, $3, $4, $5, $6)", [m.key, m.shop, m.address, m.subject, m.words, m.hours]),
  states: async (tx: Tx, keys: string[]) => new Map(keys.length ? (await tx.query<{ key: string; state: MailState }>("select key, state from messages.mail_states($1)", [keys])).map((r) => [r.key, r.state]) : []),
  /** True when this message may be added again. False: it waits, is on its way, or was sent. */
  letGo: async (tx: Tx, key: string) => (await tx.query<{ gone: boolean }>("select messages.let_go($1) gone", [key]))[0]!.gone,
  /** What nobody has begun to send, of every shop but these: now the caller has it again. Gives the keys. */
  takeBack: async (tx: Tx, beginning: string, but: string[]) => (await tx.query<{ key: string }>("select messages.take_back($1, $2) as key", [beginning, but])).map((r) => r.key),
  forget: (tx: Tx, keys: string[]) => tx.query("select messages.forget_mails($1)", [keys]),
}
