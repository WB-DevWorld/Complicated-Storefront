import { readdirSync, readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"
import { ShareLinks } from "@/components/articles"
import { Email, WithEmail } from "@/components/email"

it("tells Cloudflare to leave an address alone, and lets nothing out of it", () => {
  expect(renderToStaticMarkup(<Email to="help@shop.example" />)).toBe('<span class="email"><!--email_off--><a class="email" href="mailto:help@shop.example"><span>help@<wbr>shop.example</span></a><!--/email_off--></span>')
  expect(renderToStaticMarkup(<Email to="a@b.example" className="button" />)).toContain('class="email button"')
  expect(renderToStaticMarkup(<WithEmail>{'"<img src=x>"@b.example'}</WithEmail>)).toBe("<span><!--email_off-->&#34;&#60;img src=x&#62;&#34;@b.example<!--/email_off--></span>")
  expect(renderToStaticMarkup(<Email to={'"><b>@b.example'} />)).not.toContain("<b>")
  expect(renderToStaticMarkup(<WithEmail>No address, 5 &lt; 6</WithEmail>)).toBe("No address, 5 &lt; 6")
})

it("leaves a link alone that sends an article to a friend", () => {
  const w = { url: "https://shop.example/gh/en", lang: "en" } as Parameters<typeof ShareLinks>[0]["w"]
  expect(renderToStaticMarkup(<ShareLinks w={w} title="Lamps" tail="/articles/lamps" />)).toMatch(/<!--email_off--><\/span><a href="mailto:\?subject=Lamps[^>]*>[^<]*<\/a><span hidden=""><!--\/email_off-->/)
})
/** Every file that writes such a link itself has to say so to Cloudflare. */
it("finds no page that forgets it", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx") && !f.endsWith("components/email.tsx"))
  const links = files.filter((f) => /href=\{`mailto:|to\("mailto:/.test(readFileSync(`src/${f}`, "utf8")))
  expect(links.length).toBeGreaterThan(0)
  expect(links.filter((f) => !readFileSync(`src/${f}`, "utf8").includes("<AsWritten>"))).toEqual([])
})
