/** Enter is down, and who waits for it to come up. */
let held = false, asking = false, up = () => {}
if (typeof window !== "undefined") {
  const free = () => { held = false; up() }
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return
    held = true
    // A key that stays down is one press, also for a button that doesn't ask.
    if (e.repeat && (e.target as Element).closest?.("a, button, input, summary")) e.preventDefault()
  }, true)
  window.addEventListener("keyup", (e) => { if (e.key === "Enter") free() }, true)
  window.addEventListener("blur", free)
}

/**
 * Asks before something that can't be taken back. Use it and never `confirm` itself: a browser's own box takes a key that
 * is still held for the answer, so whoever pressed Enter half a second too long would say yes without reading.
 */
export async function sure(words: string): Promise<boolean> {
  if (asking) return false
  asking = true
  try {
    if (held) await new Promise<void>((done) => { up = done })
    return window.confirm(words)
  } finally { asking = false }
}
