import type { By } from "../parts/index.js"
import type { Tx } from "../platform/index.js"
import type { Rights } from "../registry/index.js"

/** For the history: a person known only by AccessLobby's number is written down by the name they came with. */
export const named = async (rights: Rights, tx: Tx, by: By) => (typeof by === "string" ? { id: null, name: await rights.called(by, tx) } : by)
