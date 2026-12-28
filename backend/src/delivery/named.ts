import type { By } from "../parts/index.js"

/** For the history: a person known only by AccessLobby's number is written down by it, and the dashboard finds the name. */
export const named = (by: By) => (typeof by === "string" ? { id: null, name: by } : by)
