// Loaded before Next.js in both images (`node --import`). KEEP_ALIVE_TIMEOUT makes a server hold a quiet connection for 95
// seconds, longer than the router does. When it is told to stop, a connection that is still being answered would then hold
// it for those 95 seconds, and Docker cuts it off much sooner. So from that moment it hangs up right after each answer.
import { subscribe } from "node:diagnostics_channel"

const servers = new Set()
subscribe("http.server.request.start", ({ server }) => servers.add(server))
// `once`: a listener that stays could keep the program from ending.
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => {
  for (const server of servers) { server.keepAliveTimeout = 1; server.keepAliveTimeoutBuffer = 0 }
})
