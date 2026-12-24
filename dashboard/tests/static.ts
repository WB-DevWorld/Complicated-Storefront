// The built servers find their scripts and styles beside them, as in the image.
import { cpSync } from "node:fs"

export default () => {
  cpSync(".next/static", ".next/standalone/dashboard/.next/static", { recursive: true })
  cpSync("../.next/static", "../.next/standalone/.next/static", { recursive: true })
}
