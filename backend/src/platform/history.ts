import type { Area, Tx } from "./database.js"

/** Who asks, as the dashboard knows them. It has checked that they may. */
export type Person = { id: number; name: string }

/**
 * Who did what in an area. The dashboard keeps the history, so an area writes each line in the change's own
 * transaction, into its table `history` (migrations/partners/0001_partners.sql), and the dashboard fetches it, writes
 * it down and then says so. A line names no customer and no partner.
 */
export const historyOf = (area: Area) => ({
  note: (tx: Tx, shop: string, /** `id` null: no staff, such as a seller. */ person: { id: number | null; name: string } | null, what: string, words: string) => tx.query(`insert into ${area}.history (shop, staff, who, what, words) values ($1, $2, $3, $4, $5)`, [shop, person?.id ?? null, person?.name ?? null, what, words]),
  /** Lines that the dashboard hasn't taken yet, oldest first. */
  waiting: async (tx: Tx) => ({ lines: await tx.query(`select id::text, shop, staff, who, what, words, at from ${area}.history order by id limit 200`) }),
  /** The dashboard has written these down. */
  taken: async (tx: Tx, ids: string[]) => { await tx.query(`delete from ${area}.history where id = any($1::bigint[])`, [ids]) },
})
