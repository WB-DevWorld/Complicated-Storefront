// A small stand-in for the website in front of a shop: it owns "/" and hands /shop to the app,
// keeping the path, as the real website must.
import http from "node:http"
export function edge({ port, to, host, path, key }) {
  return http.createServer((req, res) => {
    if (!(req.url === path || req.url.startsWith(path + "/") || req.url.startsWith(path + "?"))) { res.writeHead(200, { "content-type": "text/plain" }); return res.end("the company website") }
    const out = http.request({ port: to, host: "127.0.0.1", method: req.method, path: req.url, headers: { ...req.headers, host, "x-edge-key": key } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() })
    req.pipe(out)
  }).listen(port)
}
