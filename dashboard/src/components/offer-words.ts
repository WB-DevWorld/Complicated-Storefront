/** The second button of the form, which the pages around it name too. */
export const askWords = (own: { release: boolean } | undefined, state: string) => (!own ? "Save and ask the store to look" : own.release ? (state === "draft" ? "Save and put on sale" : "Save and show to customers") : "Save and ask to show it")
