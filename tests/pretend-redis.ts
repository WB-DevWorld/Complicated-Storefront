// The few words of Redis that the shop uses (GET, SET, DEL), over a real socket. The real program was tried with tests/scale/one-shop.test.ts.
import { createServer, type Socket } from "node:net"

/** `state.mode`: "hangs" takes everything and says nothing, "nonsense" answers what no such program would. */
export async function pretendRedis(port = 0) {
  const kept = new Map<string, string>(), state = { mode: "works" as "works" | "hangs" | "nonsense", asked: 0 }, sockets = new Set<Socket>()
  const text = (x: string | undefined) => (x === undefined ? "$-1\r\n" : `$${Buffer.byteLength(x)}\r\n${x}\r\n`)
  const answer = ([word = "", key = "", value = ""]: string[]) => {
    state.asked++
    switch (word.toUpperCase()) {
      case "HELLO": return "*2\r\n$5\r\nproto\r\n:2\r\n"
      case "GET": return text(kept.get(key))
      case "SET": kept.set(key, value); return "+OK\r\n"
      case "DEL": return `:${kept.delete(key) ? 1 : 0}\r\n`
      default: return "+OK\r\n"
    }
  }
  const server = createServer((socket) => {
    let had = Buffer.alloc(0)
    sockets.add(socket); socket.on("close", () => sockets.delete(socket)).on("error", () => {})
    socket.on("data", (more) => {
      had = Buffer.concat([had, more])
      for (;;) {
        const line = (from: number) => { const end = had.indexOf("\r\n", from); return end < 0 ? null : { text: had.toString("utf8", from, end), next: end + 2 } }
        const head = line(0); if (!head) return
        const words: string[] = []; let at = head.next
        for (let i = 0; i < Number(head.text.slice(1)); i++) { const size = line(at); if (!size) return; const n = Number(size.text.slice(1)); if (had.length < size.next + n + 2) return; words.push(had.toString("utf8", size.next, size.next + n)); at = size.next + n + 2 }
        had = had.subarray(at)
        if (state.mode === "works") socket.write(answer(words)); else if (state.mode === "nonsense") socket.write(/hello|client/i.test(words[0]!) ? answer(words) : text("not what you put here"))
      }
    })
  })
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done))
  const stop = () => new Promise<void>((done) => { for (const s of sockets) s.destroy(); server.close(() => done()) })
  return { kept, state, stop, url: `redis://127.0.0.1:${(server.address() as { port: number }).port}` }
}
