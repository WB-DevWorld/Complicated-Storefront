// The built server finds its pictures and scripts beside it, as in the image.
import { cpSync } from "node:fs"

export default () => cpSync(".next/static", ".next/standalone/dashboard/.next/static", { recursive: true })
