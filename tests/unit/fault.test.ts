import { expect, test } from "vitest"
import { fault } from "../../src/lib/fault"
import { Refused } from "../../src/lib/medusa"

const said = (error: unknown) => fault(error, { path: "/nowhere?email=ama@north.test", method: "POST", headers: { host: "north.test", cookie: "secret" } }, { routePath: "/s/[storefront]/[country]/[lang]/basket/add", routeType: "route" })

test("names the page and the kind of failure", () => {
  expect(said(new TypeError("Cannot read properties of undefined (reading 'id')"))).toMatchObject({ event: "server_error", page: "/[country]/[lang]/basket/add", method: "POST", error: "TypeError", reason: "Cannot read properties of undefined (reading 'id')" })
  expect(said("a word").error).toBe("unknown")
})
test("says nothing about a person", () => {
  expect(said(new Refused(422, "duplicate_error", "Customer with email: ama@north.test already exists")).reason).toBe("refused with 422 duplicate_error")
  for (const text of ["no order for ama@north.test", "bad phone +233 20 123 4567", 'Unexpected token A, "Ama Mensah" is not valid JSON', "no answer from /find?name=Ama"]) {
    const line = JSON.stringify(said(new Error(text)))
    for (const secret of ["ama@", "4567", "Ama", "cookie", "secret"]) expect(line).not.toContain(secret)
  }
})
