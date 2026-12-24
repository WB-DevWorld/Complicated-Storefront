// A pretend mail service: SMTP over TLS, as Forward Email's port 465. It delivers nothing and keeps what it was given.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import tls from "node:tls"

/** `how`: take, busy (try later), refuse (no such address), cut (takes the message, then the line drops), silent (takes it and never says so). */
export function mailbox(port, user, password) {
  const dir = mkdtempSync(join(tmpdir(), "mail-")), key = join(dir, "key.pem"), ca = join(dir, "cert.pem")
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", key, "-out", ca, "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], { stdio: "ignore" })
  const state = { how: "take", mails: /** @type {{ to: string[], from: string, raw: string }[]} */ ([]), tries: 0 }
  const server = tls.createServer({ key: readFileSync(key), cert: readFileSync(ca) }, (socket) => {
    let had = "", data = false, mail = { to: [], from: "", raw: "" }
    const say = (line) => socket.write(`${line}\r\n`)
    socket.on("error", () => {}); state.tries++; say("220 pretend")
    socket.on("data", (x) => {
      had += x
      for (let cut; (cut = had.indexOf(data ? "\r\n.\r\n" : "\r\n")) >= 0;) {
        const line = had.slice(0, cut); had = had.slice(cut + (data ? 5 : 2))
        if (data) {
          data = false
          if (state.how === "busy") { say("451 try later"); continue }
          state.mails.push({ ...mail, raw: line })
          if (state.how === "cut") return socket.destroy()
          if (state.how !== "silent") say("250 taken")
        } else if (/^EHLO/i.test(line)) say("250-pretend\r\n250 AUTH PLAIN")
        else if (/^AUTH PLAIN/i.test(line)) say(Buffer.from(line.split(" ")[2], "base64").toString() === `\0${user}\0${password}` ? "235 welcome" : "535 wrong password")
        else if (/^MAIL FROM/i.test(line)) { mail = { to: [], from: line.match(/<(.*?)>/)[1], raw: "" }; say("250 ok") }
        else if (/^RCPT TO/i.test(line)) { if (state.how === "refuse") say("550 no such address"); else { mail.to.push(line.match(/<(.*?)>/)[1]); say("250 ok") } }
        else if (/^DATA/i.test(line)) { data = true; say("354 go on") }
        else if (/^QUIT/i.test(line)) { say("221 bye"); socket.end() } else say("250 ok")
      }
    })
  }).listen(port)
  return { server, state, ca }
}
