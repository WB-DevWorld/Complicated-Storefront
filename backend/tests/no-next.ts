// In the place of next/headers when a test reads the shop's own code: nothing here has a browser.
export const cookies = () => { throw new Error("No browser here") }
