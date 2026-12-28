// The few words of Redis that the shop uses (GET, SET, DEL, INCR, MULTI and EXEC), over a real socket. The real program was tried with tests/scale/one-shop.test.ts and copies.test.ts.
import { createServer, type Socket } from "node:net"

/** `state.mode`: "hangs" takes everything and says nothing, "nonsense" answers what no such program would. */
export async function pretendRedis(port = 0) {
  const kept = new Map<string, string>(), ends = new Map<string, number>(), state = { mode: "works" as "works" | "hangs" | "nonsense", asked: 0 }, sockets = new Set<Socket>()
  const text = (x: string | undefined) => (x === undefined ? "$-1\r\n" : `$${Buffer.byteLength(x)}\r\n${x}\r\n`)
  const answer = ([word = "", key = "", value = "", ...more]: string[]) => {
    state.asked++
    if ((ends.get(key) ?? Infinity) <= Date.now()) { kept.delete(key); ends.delete(key) }
    switch (word.toUpperCase()) {
      case "HELLO": return "*2\r\n$5\r\nproto\r\n:2\r\n"
      case "GET": return text(kept.get(key))
      case "SET": {
        if (more.includes("NX") && kept.has(key)) return "$-1\r\n"
        const px = more.indexOf("PX"); kept.set(key, value); ends.delete(key); if (px >= 0) ends.set(key, Date.now() + Number(more[px + 1])); return "+OK\r\n"
      }
      case "INCR": kept.set(key, String(Number(kept.get(key) ?? 0) + 1)); return `:${kept.get(key)}\r\n`
      case "DEL": return `:${kept.delete(key) ? 1 : 0}\r\n`
      default: return "+OK\r\n"
    }
  }
  const server = createServer((socket) => {
    let had = Buffer.alloc(0), queue: string[][] | null = null
    const take = (words: string[]) => {
      const word = words[0]!.toUpperCase()
      if (word === "MULTI") { queue = []; return "+OK\r\n" }
      if (word === "EXEC") { const all = queue ?? []; queue = null; return `*${all.length}\r\n${all.map(answer).join("")}` }
      if (queue) { queue.push(words); return "+QUEUED\r\n" }
      return answer(words)
    }
    socket.setNoDelay(true); sockets.add(socket); socket.on("close", () => sockets.delete(socket)).on("error", () => {})
    socket.on("data", (more) => {
      had = Buffer.concat([had, more])
      for (;;) {
        const line = (from: number) => { const end = had.indexOf("\r\n", from); return end < 0 ? null : { text: had.toString("utf8", from, end), next: end + 2 } }
        const head = line(0); if (!head) return
        const words: string[] = []; let at = head.next
        for (let i = 0; i < Number(head.text.slice(1)); i++) { const size = line(at); if (!size) return; const n = Number(size.text.slice(1)); if (had.length < size.next + n + 2) return; words.push(had.toString("utf8", size.next, size.next + n)); at = size.next + n + 2 }
        had = had.subarray(at)
        if (state.mode === "works") socket.write(take(words)); else if (state.mode === "nonsense") socket.write(/hello|client/i.test(words[0]!) ? answer(words) : text("not what you put here"))
      }
    })
  })
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done))
  const stop = () => new Promise<void>((done) => { for (const s of sockets) s.destroy(); server.close(() => done()) })
  return { kept, ends, state, stop, url: `redis://127.0.0.1:${(server.address() as { port: number }).port}` }
}
