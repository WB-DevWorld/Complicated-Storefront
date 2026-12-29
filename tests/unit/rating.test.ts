import { beforeEach, expect, it, vi } from "vitest"
import { takeRating } from "@/lib/help"

const asked = vi.hoisted(() => ({ times: 0, fails: 0 }))
vi.mock("@/lib/requests", async (real) => ({ ...await real<object>(), openTalk: () => "Q-1", rate: async () => { if (asked.times++ < asked.fails) throw new Error("no answer") } }))
beforeEach(() => { asked.times = 0 })
const press = async (helped: string) => { const form = new FormData(); form.set("helped", helped); return (await takeRating({ url: "https://shop.example/gh/en", shop: { id: "north" } } as never, "link", form)).headers.get("location") }

it("says whether an answer helped once more when nobody answered, and leads the customer back either way", async () => {
  for (const [fails, times] of [[0, 1], [1, 2], [9, 2]] as const) {
    asked.fails = fails; asked.times = 0
    expect(await press("yes")).toContain("/gh/en/help/talk/link"); expect(asked.times).toBe(times)
  }
  asked.times = 0; await press("perhaps"); expect(asked.times).toBe(0)
})
