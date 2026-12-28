import type { ReactNode } from "react"

/** For people who aren't staff yet, so nothing of the dashboard itself is loaded here. */
const LOOK = `body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f7f8;color:#14191c}main{max-width:30rem;margin:12vh auto;padding:32px;background:#fff;border:1px solid #dfe5e8;border-radius:14px;box-sizing:border-box}
h1{font-size:24px;line-height:1.25;margin:0 0 12px}p{margin:0 0 14px}a.go,button{display:block;width:100%;box-sizing:border-box;padding:12px 16px;border:0;border-radius:8px;background:#2347c5;color:#fff;font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
button:disabled{background:#5f6f79;cursor:default}:focus-visible{outline:2px solid #2347c5;outline-offset:2px}.bad{color:#a32a28}.soft{color:#596872;font-size:14px}@media(max-width:560px){main{margin:16px}}
@media(prefers-color-scheme:dark){body{background:#10161b;color:#e8ecee}main{background:#161d23;border-color:#2a343c}.bad{color:#ff9d98}.soft{color:#a3b0b8}}`
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><style>{LOOK}</style><main>{children}</main></body></html>
}
