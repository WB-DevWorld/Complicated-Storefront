import { createCipheriv, randomBytes } from "node:crypto"
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { mails, type Sender, sendersNow } from "../messages/index.js"
import { Database, Rounds } from "../platform/index.js"

/**
 * Staff's answers, as emails. Whatever writes one marks it "waiting", and knows no more. From there exactly one side
 * takes it: the shop's server ("sending"), or this ("handed"), which gives it to the area `messages`. Both are one step
 * of the database that only works on "waiting", so it holds in every moment, also while settings change or two releases
 * run side by side. The setting, a sender for the shop, only says which side looks.
 */
export type Answer = { message: number; shop: string; ref: string; to: string; name: string; lang: string; country: string; words: string }
const BEGINNING = "answer|", EVERY = 2, AT_ONCE = 50
/** The same as the shop's server uses, so that both give the email the same number. */
export const keyOf = (m: { shop: string; id: number }) => `${BEGINNING}${m.shop}|${m.id}`

/** HELP_LINK_KEY is made from the shop's SESSION_SECRET and opens far less than that. How: docs/architecture/CUSTOMER-SUPPORT.md. */
const linkKey = () => { const key = process.env.HELP_LINK_KEY ?? ""; return /^[0-9a-f]{64}$/.test(key) ? Buffer.from(key, "hex") : null }
/** The shops whose answers are sent from here. */
export const sentHere = () => (linkKey() ? [...sendersNow().keys()] : [])

/** The customer's private link, locked as the shop locks it (src/lib/requests.ts, src/lib/typed.ts), so that only the shop opens it. */
function lock(shop: string, ref: string, key: Buffer) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(`${shop}|help-talk`))
  const body = Buffer.concat([c.update(JSON.stringify({ ref }), "utf8"), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")
}
/** The shop's words (src/text/help.ts). tests/messages.test.ts compares the whole letter with the shop's. */
const WORDS = {
  en: { subject: "An answer from {shop}", dear: "Hello", more: "To read the whole conversation or write back, open this private link. Don’t send it to anybody else:" },
  fr: { subject: "Une réponse de {shop}", dear: "Bonjour", more: "Pour lire toute la conversation ou répondre, ouvrez ce lien privé. Ne l’envoyez à personne :" },
}
export function answerLetter(from: Pick<Sender, "name" | "address">, m: Answer, key: Buffer) {
  const t = WORDS[m.lang === "fr" ? "fr" : "en"], at = `${from.address}/${m.country}/${m.lang}/help/talk/${lock(m.shop, m.ref, key)}`
  return { subject: `${t.subject.replace("{shop}", () => from.name)} (${m.ref})`, words: [`${t.dear} ${m.name},`, "", m.words, "", `${t.more}\n${at}`, "", from.name].join("\n") }
}

@Injectable()
export class Answers implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() {
    if (sendersNow().size) console.log(JSON.stringify(linkKey() ? { event: "answers_sent_here", storefronts: sentHere() } : { event: "answers_not_sent_here", reason: "HELP_LINK_KEY is missing or not usable, so the shop's server goes on sending them" }))
    // Also with no shop switched on: what was handed over before and nobody began goes back to the shop's server.
    this.rounds.every("service.answers", () => EVERY, () => this.handOver())
  }
  handOver() {
    return this.db.as("service", async (tx) => {
      const senders = sendersNow(), here = sentHere(), key = linkKey(), back = await mails.takeBack(tx, BEGINNING, here)
      if (back.length) await tx.query("update service.request_messages set mail = 'waiting', updated_at = now() where mail = 'handed' and id = any($1)", [back.map((k) => Number(k.split("|").at(-1)))])
      if (!here.length || !key) return
      const list = await tx.query<Answer>(`update service.request_messages m set mail = 'handed', updated_at = now() from service.requests r
        where r.id = m.request_id and m.id in (select w.id from service.request_messages w join service.requests q on q.id = w.request_id where w.mail = 'waiting' and w.shop = any($1) and q.email is not null order by w.id limit ${AT_ONCE} for update of w skip locked)
        returning m.id as message, m.shop, r.ref, r.email as to, r.name, r.lang, r.country, m.words`, [here])
      for (const m of list.toSorted((a, b) => a.message - b.message)) await mails.add(tx, { key: keyOf({ shop: m.shop, id: m.message }), shop: m.shop, address: m.to, ...answerLetter(senders.get(m.shop)!, m, key) })
    })
  }
}
