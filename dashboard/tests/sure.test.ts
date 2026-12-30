import { readdirSync, readFileSync } from "node:fs"
import { chromium } from "playwright-core"
import ts from "typescript"
import { expect, test } from "vitest"

test("a held Enter never answers a question: it is asked once, when the key is up", async () => {
  const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] }), page = await browser.newPage()
  try {
    const helper = ts.transpileModule(readFileSync("src/components/sure.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace("export async function", "async function")
    await page.setContent(`<button id="go">Erase</button><script>${helper}; const said = []; go.onclick = async () => { said.push(await sure("Really?")) }</script>`)
    let asked = 0; page.on("dialog", (d) => { asked++; void d.accept() })
    await page.focus("#go")
    // A key that stays down presses the button again and again.
    for (let i = 0; i < 8; i++) await page.keyboard.down("Enter")
    await page.waitForTimeout(200); expect(asked).toBe(0)
    await page.keyboard.up("Enter")
    await expect.poll(() => page.evaluate("said.filter(Boolean).length")).toBe(1); expect(asked).toBe(1)
    await page.keyboard.press("Enter"); await expect.poll(() => asked).toBe(2)
    await page.click("#go"); await expect.poll(() => asked).toBe(3)
    // Whoever changes to another window with the key down isn't left waiting.
    await page.keyboard.down("Enter"); await page.waitForTimeout(100); expect(asked).toBe(3)
    await page.evaluate("window.dispatchEvent(new Event('blur'))"); await expect.poll(() => asked).toBe(4)
  } finally { await browser.close() }
})

test("no page asks with the browser's own box directly", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith("components/sure.ts"))
  expect(files.length).toBeGreaterThan(100)
  expect(files.filter((f) => /(^|[^.\w])(window\.)?confirm\(/m.test(readFileSync(`src/${f}`, "utf8")))).toEqual([])
})
