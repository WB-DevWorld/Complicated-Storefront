// What a dashboard with many shops takes for the two questions of tests/on-demand.test.ts, for all records at once and for publishing one shop. By hand, never in the checks: SHOPS=1000,5000 npx vitest run many-shops. What it said: docs/architecture/PUBLISHED-SETTINGS.md.
import { afterAll, beforeAll, expect, it } from "vitest"
import type { ChangesAnswer, ShopsAnswer } from "@/settings/on-demand"
import { KEY, ORIGIN, startDashboard } from "../start"

const NUMBERS = (process.env.SHOPS ?? "").split(",").filter(Boolean).map(Number)
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<typeof board.signIn>>, south = 0, made = 0
/** Copies the public shop with all its rows, versions left out, under other names and addresses. */
const COPY = (from: number, to: number) => `do $$ declare t record; begin
  set local session_replication_role = replica; -- rows inside the rows of another shop are copied too, and belong to nothing
  create temp table copies as select n from generate_series(${from}, ${to}) n;
  insert into shops select (jsonb_populate_record(null::shops, to_jsonb(s) || jsonb_build_object('id', 100000 + n, 'key', 'brand-' || n, 'address_public_origin', 'https://brand-' || n || '.example', 'connection_publishable_key_env', 'BRAND_' || n || '_MEDUSA_KEY'))).* from shops s, copies where s.id = ${south};
  for t in select c.table_name as name, c.data_type = 'integer' as top, (select data_type = 'integer' from information_schema.columns i where i.table_schema = 'public' and i.table_name = c.table_name and i.column_name = 'id') as serial, c.column_name as parent
    from information_schema.columns c where c.table_schema = 'public' and c.table_name like 'shops\\_%' and c.column_name in ('_parent_id', 'parent_id') order by c.data_type <> 'integer', length(c.table_name) loop
    execute format('insert into %1$I select (jsonb_populate_record(null::%1$I, to_jsonb(x) || jsonb_build_object(''id'', %2$s, %3$L, %4$s))).* from %1$I x, copies where %5$s', t.name,
      case when t.serial then format('to_jsonb(nextval(pg_get_serial_sequence(%L, ''id'')))', t.name) else 'to_jsonb(x.id || ''-'' || n)' end, t.parent, case when t.top then '100000 + n' else format('x.%I || ''-'' || n', t.parent) end,
      case when t.top then format('x.%I = ${south}', t.parent) else format('x.%I !~ ''-[0-9]+$''', t.parent) end);
  end loop;
  update shops_address_hosts set host = 'brand-' || (_parent_id - 100000) || '.example' where _parent_id > 100000;
  drop table copies; end $$`
const ask = async <T>(path: string, body?: object) => { const start = performance.now(), a = await fetch(`${ORIGIN}/published${path}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: body && JSON.stringify(body) }), text = await a.text(); expect(a.status).toBe(200); return { took: performance.now() - start, size: text.length, body: JSON.parse(text) as T } }
/** How long somebody else waits for a page without any work in it, at most, while this goes on. */
async function beside<T>(work: () => Promise<T>) { let on = true, most = 0; const other = (async () => { while (on) { const s = performance.now(); await fetch(`${ORIGIN}/healthz`); most = Math.max(most, performance.now() - s); await new Promise((r) => setTimeout(r, 5)) } })(); const start = performance.now(), result = await work(), took = performance.now() - start; on = false; await other; return { result, took, most } }
const say = (what: string, x: { took: number; most?: number; size?: number }) => console.log(`  ${what}: ${Math.round(x.took)} ms${x.size ? `, ${(x.size / 1000).toFixed(0)} KB` : ""}${x.most ? `, others wait at most ${Math.round(x.most)} ms` : ""}`)

beforeAll(async () => {
  if (!NUMBERS.length) return
  board = await startDashboard(); owner = await board.signIn(board.owner)
  south = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs.find((s: { key: string }) => s.key === "south").id
  expect((await owner.call("PATCH", `/shops/${south}`, { selling: { ratesUrl: null }, _status: "published" })).status).toBe(200)
})
afterAll(async () => { await board?.stop() })
it.skipIf(!NUMBERS.length).each(NUMBERS.length ? NUMBERS : [0])("%i shops", async (n) => {
  board.sql(COPY(made + 1, n)); made = n; board.sql("analyze")
  console.log(`${n} shops`)
  const list = () => ask<ChangesAnswer>("/changes", { server: "a-test-server", holds: {}, refused: {} })
  await list(); const all = await beside(list); say("the list of all shops", { ...all, size: all.result.size }); expect(all.result.body.shops).toHaveLength(n + 1)
  say("what changed: nothing", await ask("/changes", { server: "a-test-server", since: all.result.body.mark, refused: {} }))
  const one = await ask<ShopsAnswer>("/shops", { shops: { "brand-7": "" }, drafts: {} }); say("one record", one); expect(one.body.shops[0]!.record).toMatchObject({ id: "brand-7", hosts: ["brand-7.example"] })
  say("twenty records", await ask("/shops", { shops: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`brand-${i + 1}`, ""])), drafts: {} }))
  const pressed = await beside(() => owner.call("PATCH", `/shops/${south}`, { name: `Garden ${n}`, _status: "published" })); expect(pressed.result.status).toBe(200); say("publishing one shop", pressed)
  say("what changed: one shop", await ask("/changes", { server: "a-test-server", since: all.result.body.mark, refused: {} }))
  const old = await beside(() => ask("")); say("all records at once, as before", { ...old, size: old.result.size })
}, 600_000)
