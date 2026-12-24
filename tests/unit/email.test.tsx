import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"
import { Email, WithEmail } from "@/components/email"

it("tells Cloudflare to leave an address alone, and lets nothing out of it", () => {
  expect(renderToStaticMarkup(<Email to="help@shop.example" />)).toBe('<span class="email"><!--email_off--><a class="email" href="mailto:help@shop.example"><span>help@<wbr>shop.example</span></a><!--/email_off--></span>')
  expect(renderToStaticMarkup(<Email to="a@b.example" className="button" />)).toContain('class="email button"')
  expect(renderToStaticMarkup(<WithEmail>{'"<img src=x>"@b.example'}</WithEmail>)).toBe("<span><!--email_off-->&#34;&#60;img src=x&#62;&#34;@b.example<!--/email_off--></span>")
  expect(renderToStaticMarkup(<Email to={'"><b>@b.example'} />)).not.toContain("<b>")
  expect(renderToStaticMarkup(<WithEmail>No address, 5 &lt; 6</WithEmail>)).toBe("No address, 5 &lt; 6")
})
