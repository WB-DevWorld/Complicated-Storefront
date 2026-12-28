import { forStaff } from "../called"
import Link from "next/link"
import type { AdminViewServerProps } from "payload"
import { covers, endsIn, isOwner, isStopped, may, sees, shopsWith } from "../access"
import { activityOf, DAYS, inAddress, KINDS, wanted } from "../activity"
import { shutShops } from "../brands"
import { peopleOf } from "../people"
import { ALL, areas, OF_SELLERS, type Permission, PERMISSIONS, READY, type Role, whole } from "../permissions"
import { above, fromName, type Known, madeRoles, nameOf } from "../rights"
import { marketsAmong } from "../sellers"
import { Areas } from "./areas"
import { ChangeRole, type Choice, Do, Invite, RoleForm } from "./people-actions"
import { ago, dayOf, timeOf } from "./when"
import { Badge, Card, Facts, Pick, PickShop, Table, Work } from "./work"

/** Any of these brings somebody to the page. Each part of it asks for its own. */
export const ON_PEOPLE = ["staff.manage", "shop.close", "history.see", "data.download"] as const satisfies Permission[]
type Team = Awaited<ReturnType<typeof peopleOf>>
type Person = Team["staff"][number]

/** What a role is, in a sentence. */
export const sayOf = (r: Known) => (r.on ? `Builds on “${r.on.name}”${r.may.length > r.on.may.length ? `, with ${r.may.length - r.on.may.length === 1 ? "1 thing" : `${r.may.length - r.on.may.length} things`} on top` : ""}.` : r.custom ? "Made by this shop." : r.changed ? `This shop’s own version of “${READY[r.role as Role].name}”.` : READY[r.role as Role].say)
const Kind = ({ role }: { role: Known }) => (role.custom ? <Badge tone="on">This shop’s own</Badge> : role.changed ? <Badge tone="part">Changed here</Badge> : null)
const Standing = ({ p }: { p: Person }) => (p.off ? <Badge tone="off">Switched off</Badge> : p.over ? <Badge tone="off">Ended {dayOf(p.until!)}</Badge> : p.until ? <Badge tone="part">Until {dayOf(p.until)}</Badge> : null)

/** For whoever runs a shop: who works in it, their roles, inviting, switching off and removing them, what happened, closing the shop for now, and a copy of its data. */
export async function PeoplePage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = (name: string) => { const x = [searchParams?.[name]].flat()[0]; return typeof x === "string" ? x : "" }
  const frame = (inside: React.ReactNode) => <Work props={props} title="People and shops">{inside}</Work>
  const mine = shopsWith(user, ON_PEOPLE)
  const shops = isOwner(user) || mine.length ? forStaff((await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, select: { name: true, called: true, key: true }, overrideAccess: true, where: isOwner(user) ? {} : { id: { in: mine } } })).docs) : []
  const shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return frame(<p>This page is for people who run a shop. <Link href="/admin/access">See what you may do</Link>.</p>)
  // A store with one seller reads no word about others.
  const without: readonly Permission[] = (await marketsAmong([shop.key])).length ? [] : OF_SELLERS, about = (list: readonly Permission[]) => list.filter((p) => !without.includes(p))
  const look = (p: Permission) => sees(user, shop.id, p), now = (p: Permission) => may(user, shop.id, p)
  const parts = ([["team", "Who works here", look("staff.manage")], ["roles", "Roles", look("staff.manage")], ["activity", "Who did what", look("history.see")], ["shop", "Closing and data", look("shop.close") || look("data.download")]] as const).filter(([, , open]) => open)
  const see = parts.find(([key]) => key === (asked("see") || (asked("person") && "team") || (asked("role") && "roles")))?.[0] ?? parts[0]![0], at = (more: string) => `/admin/people?shop=${shop.key}${more && `&${more}`}`
  const team = see === "team" || see === "roles" || see === "activity" && look("staff.manage") ? await peopleOf(payload, user, shop.id) : null
  const inside = see === "team" ? await People() : see === "roles" ? await Roles() : see === "activity" ? await Activity() : await Closing()
  return frame(<>
    {shops.length < 2 && <p className="soft">{shop.name}</p>}
    <PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page="/admin/people" more={{ see }} link={(key) => `/admin/people?shop=${key}&see=${see}`} />
    {isStopped(user, shop.id) && <p role="alert" className="desk-bad">The platform has suspended this brand. Customers find the shop closed, and you can look but not change anything. Ask the platform owner.</p>}
    {parts.length > 1 && <Pick label={`About ${shop.name}`} list={parts.map(([key, name]) => ({ name, to: at(`see=${key}`), now: key === see }))} />}
    {inside}
  </>)

  async function People() {
    const { staff, roles, invitations } = team!, give: Choice[] = roles.filter((r) => r.give).map((r) => ({ code: nameOf(r), name: r.name, say: sayOf(r), may: about(r.may) })), most = endsIn(user, shop!.id), one = staff.find((p) => String(p.id) === asked("person"))
    if (asked("person")) return one ? <OnePerson p={one} give={give} most={most} /> : <><Back to={at("see=team")}>Who works here</Back><p className="work-none">This person doesn’t work in {shop!.name}.</p></>
    const columns = [{ name: "Name" }, { name: "Role" }, ...(look("history.see") ? [{ name: "Last did something here", label: true }] : []), { name: "" }]
    return <div className="split"><div className="split__main">
      <Card title={`${staff.length === 1 ? "1 person works" : `${staff.length} people work`} here`} icon="customers">
        {staff.length ? <Table columns={columns} rows={staff.map((p) => ({ key: String(p.id), cells: [<><Link href={at(`person=${p.id}`)}>{p.name}</Link>{p.id === user?.id && " (you)"} <Standing p={p} /></>, p.roles.map((r) => r.name).join(" and ") || "None",
          ...(look("history.see") ? [p.last ? <time key="t" dateTime={p.last} title={timeOf(p.last)}>{ago(p.last)}</time> : <span key="t" className="soft">Nothing yet</span>] : []), <Link key="o" className="desk-act" href={at(`person=${p.id}`)}>{now("staff.manage") && p.mine && p.id !== user?.id ? "Change" : "Look"}<span className="unseen"> {p.name}</span></Link>] }))} /> : <p>Nobody yet, apart from the platform owners. Invite the first person with the form on this page.</p>}
        <p className="soft">This is for {shop!.name} alone. What somebody may do here gives them nothing in another shop.</p>
      </Card>
      {invitations.length > 0 && <Card title="Invitations nobody has used yet"><Table columns={[{ name: "For" }, { name: "As" }, { name: "Link works until", label: true }, { name: "" }]} rows={invitations.map((i) => ({ key: String(i.id), cells: [i.note ?? "No note", `${i.role}${i.shops > 1 ? `, in ${i.shops} shops` : ""}${i.until ? `, until ${dayOf(i.until)}` : ""}`, `${timeOf(i.expiresAt)} UTC`,
        now("staff.manage") && <Do key="d" path="/people/withdraw" body={{ id: i.id }} label="Withdraw" ask="Withdraw this invitation? Its link stops working." />] }))} /></Card>}
    </div><div className="split__side">
      {now("staff.manage") && give.length > 0 && <Card title="Invite somebody" icon="people"><Invite shops={shops.filter((s) => may(user, s.id, "staff.manage")).map((s) => ({ id: s.id, name: s.name }))} here={shop!.id} roles={give} most={most} key={shop!.id} /></Card>}
    </div></div>
  }

  async function OnePerson({ p, give, most }: { p: Person; give: Choice[]; most: string | null }) {
    const you = p.id === user?.id, change = now("staff.manage") && p.mine && !you, all = whole(p.roles.flatMap((r) => r.may)), body = { staff: p.id, shop: shop!.id }
    const lines = look("history.see") ? (await activityOf(payload, shop!.id, { kind: null, person: p.id, days: 0, words: "", page: 1 })).docs.slice(0, 12) : []
    return <><Back to={at("see=team")}>Who works here</Back>
      <div className="work-head"><h2>{p.name}{you && " (you)"}</h2><Standing p={p} /></div>
      <div className="split split--act"><div className="split__main">
        <Card title={you ? "What you may do here" : `What ${p.name} may do here`} icon="keys">
          {(p.off || p.over) && <p className="desk-bad">{p.off ? "Switched off: nothing of this counts now." : "The last day has passed: nothing of this counts now. Choose a later day, or none, to go on."}</p>}
          <MayDo may={all} from={p.roles} without={without} />
        </Card>
        {look("history.see") && <Card title={you ? "What you did here" : `What ${p.name} did here`} icon="history">{lines.length ? <><Lines list={lines} who={false} /><p><Link href={at(`see=activity&by=${p.id}&days=0`)}>All of it</Link></p></> : <p>Nothing yet that writes a line.</p>}</Card>}
      </div><div className="split__side">
        <Card title="Roles and last day" icon="staff">
          {change ? <ChangeRole staff={p.id} shop={shop!.id} name={p.name} has={p.roles.map(nameOf)} roles={give} until={p.until} most={most} key={`${p.roles.map(nameOf).join()}${p.until}`} />
            : <><Facts list={[["Role", p.roles.map((r) => r.name).join(" and ") || "None"], ["Last day", p.until ? dayOf(p.until) : "None"]]} /><p className="soft">{you ? "Somebody else has to change your own access." : !now("staff.manage") ? "You can’t change this now." : "This person may do more here than you. Ask an owner to change it."}</p></>}
        </Card>
        {(change || you && now("staff.manage")) && <Card title="Access">
          {change && <><p>{p.off ? "Switched off. The roles are kept, and count again once you switch them on." : "Switching somebody off ends their access at once and keeps their roles, for a holiday or while you find something out."}</p>
            <Do path="/people/switch" body={{ ...body, off: !p.off }} label={p.off ? "Switch on" : "Switch off"} ask={p.off ? undefined : `Switch ${p.name} off in ${shop!.name}? They can do nothing here until you switch them on again.`} /></>}
          <p>{you ? "You can leave this shop. Only an invitation brings you back." : "Removing somebody ends their work here. Their lines under “Who did what” stay."}</p>
          <Do path="/people/remove" body={body} label={you ? "Leave this shop" : "Remove"} ask={you ? `Leave ${shop!.name}? You lose your access at once.` : `Take away ${p.name}’s access to ${shop!.name}? It ends at once.`} to={at("see=team")} />
        </Card>}
      </div></div></>
  }

  async function Roles() {
    const { staff, roles } = team!, made = await madeRoles(payload, [shop!.id]), able = ALL.filter(now), edit = now("roles.manage"), back = at("see=roles"), code = asked("role")
    const has = (r: Known) => staff.filter((p) => p.roles.some((x) => nameOf(x) === nameOf(r)))
    const choices = (list: Known[]): Choice[] => list.map((r) => ({ code: nameOf(r), name: r.name, say: sayOf(r), may: r.may })), base = (r: Known) => r.role !== "owner" && covers(user, shop!.id, r.may)
    if (code === "new") return edit ? <><Back to={back}>Roles</Back><Card title="A new role" icon="staff"><RoleForm without={without} shop={shop!.id} able={able} below={choices(roles.filter(base))} users={0} back={back} start={choices(roles.filter(base)).find((r) => r.code === asked("on"))?.code} /></Card></> : <p className="work-none">You may not make roles in {shop!.name}.</p>
    const one = roles.find((r) => nameOf(r) === code)
    if (code && !one) return <><Back to={back}>Roles</Back><p className="work-none">There is no such role in {shop!.name}.</p></>
    if (one) {
      const mayEdit = edit && base(one), users = above(made, code), names = new Set([code, ...users.map((r) => `custom:${r.id}`)]), own = one.custom !== null, people = has(one), ready = READY[one.role as Role]
      const through = staff.filter((p) => p.roles.some((r) => names.has(nameOf(r)))).length
      return <><Back to={back}>Roles</Back>
        <div className="work-head"><h2>{one.name}</h2><Kind role={one} /></div><p>{sayOf(one)}</p>
        <div className="split"><div className="split__main">
          <Card title="What this role may do" icon="keys">{mayEdit ? <RoleForm without={without} key={`${code}${one.may.join()}`} shop={shop!.id} able={able} role={{ code, name: one.name, may: one.on ? one.may.filter((p) => !one.on!.may.includes(p)) : one.may, on: one.on?.code ?? null }} below={choices(roles.filter((r) => base(r) && !names.has(nameOf(r))))} users={through} back={back} />
            : <><MayDo may={one.may} without={without} />{edit && <p className="soft">{one.role === "owner" ? "The owner’s role can’t be changed." : "This role may do more than you, so you can’t change it. Ask an owner."}</p>}</>}</Card>
        </div><div className="split__side">
          <Card title="Who has it" icon="customers">{people.length ? <ul className="plain">{people.map((p) => <li key={p.id}><Link href={at(`person=${p.id}`)}>{p.name}</Link> <Standing p={p} /></li>)}</ul> : <p>Nobody now.</p>}
            {users.length > 0 && <p>These build on it and follow every change: {users.map((r, i) => <span key={r.id}>{i > 0 && ", "}<Link href={at(`role=custom:${r.id}`)}>{r.name}</Link></span>)}.</p>}</Card>
          {edit && one.role !== "owner" && <Card title="More">
            {base(one) && <p><Link className="desk-act" href={at(`role=new&on=${code}`)}>Make a role that builds on this one</Link></p>}
            {mayEdit && one.id !== null && <Do path="/roles/delete" body={{ shop: shop!.id, id: one.id }} label={own ? "Delete this role" : "Back to the ready-made one"} to={back} ask={own ? `Delete the role ${one.name}?` : `Everybody with this role gets what the ready-made “${ready.name}” may do. Go on?`} />}</Card>}
        </div></div></>
    }
    if (asked("as") === "table") return <><Back to={back}>Roles</Back><Card title="Every role side by side" icon="staff"><Compare roles={roles} at={at} without={without} /></Card></>
    return <Card title="Roles in this shop" icon="staff">
      <div className="work-bar"><p>Every shop starts with the ready-made ones. {edit ? "Change one for this shop, or make your own." : "They are the same in every shop until somebody changes them there."}</p>
        <span className="people-do"><Link className="desk-act" href={at("see=roles&as=table")}>Compare them</Link>{edit && <Link className="btn btn--style-primary btn--size-small" href={at("role=new")}>Make a new role</Link>}</span></div>
      <ul className="roles">{[...roles].sort((a, b) => Number(b.custom !== null) - Number(a.custom !== null)).map((r) => { const count = has(r).length
        return <li key={nameOf(r)}><div><b><Link href={at(`role=${nameOf(r)}`)}>{r.name}</Link></b> <Kind role={r} /><p className="soft">{sayOf(r)}</p></div><Areas may={r.may} without={without} /><span className="roles__count">{count === 0 ? <span className="soft">Nobody</span> : count === 1 ? "1 person" : `${count} people`}</span></li> })}</ul>
    </Card>
  }

  async function Activity() {
    const want = wanted((name) => searchParams?.[name]), { docs, totalDocs, totalPages, page } = await activityOf(payload, shop!.id, want), to = (more: Partial<typeof want>) => at(`see=activity&${inAddress({ ...want, page: 1, ...more })}`)
    return <><form className="ask ask--grid" action="/admin/people"><input type="hidden" name="shop" value={shop!.key} /><input type="hidden" name="see" value="activity" />
      <label>What<select name="kind" defaultValue={want.kind ?? ""}><option value="">Everything</option>{Object.entries(KINDS).filter(([k]) => k !== "sellers" || !without.length).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}</select></label>
      {team && <label>Who<select name="by" defaultValue={want.person ?? ""}><option value="">Everybody</option>{team.staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      <label>Since<select name="days" defaultValue={want.days}>{Object.entries(DAYS).sort(([a], [b]) => (Number(a) || 1e9) - (Number(b) || 1e9)).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
      <label>Words in it<input name="words" placeholder="A name, a page, a role" type="search" defaultValue={want.words} maxLength={100} /></label><button>Find</button></form>
      <Card title={totalDocs === 1 ? "1 thing" : `${totalDocs.toLocaleString("en")} things`} icon="history">
        <div className="work-bar"><p className="soft">Publishing, people, roles, domains, reviews, downloads, and every look at customers’ details. Nobody can change or delete a line. Times are UTC.</p>{totalDocs > 0 && <a className="desk-act" download href={`/api/shops/${shop!.id}/activity.csv?${inAddress({ ...want, page: 1 })}`}>Download as a file</a>}</div>
        {docs.length ? <Lines list={docs} who days /> : <p className="work-none">Nothing found. {(want.kind || want.person || want.words || want.days) && <Link href={to({ kind: null, person: null, words: "", days: 0 })}>Look at everything</Link>}</p>}
        {totalPages > 1 && <nav className="work-on" aria-label="More lines">{want.page > 1 && <Link className="desk-act" href={to({ page: want.page - 1 })}>Newer</Link>}{want.page < totalPages && <Link className="desk-act" href={to({ page: want.page + 1 })}>Older</Link>}<span className="soft">Page {page} of {totalPages}</span></nav>}
      </Card></>
  }

  async function Closing() {
    const closed = (await shutShops(payload)).get(shop!.id)
    return <div className="pair">
      {look("shop.close") && <Card title="Closing the shop for now" icon="shops">
        {closed === "brand" ? !isStopped(user, shop!.id) && <p className="desk-bad">Closed for customers, because its brand is suspended or closed.</p> : <p>{closed ? <Badge tone="bad">Closed for now: customers can’t order</Badge> : <Badge tone="on">Not closed by anybody here</Badge>}</p>}
        <p>Customers find a short page that says the shop is closed. The pages of orders they already made stay open. Nobody’s draft is published by it, and a change reaches customers within about 15 seconds.</p>
        {now("shop.close") && closed !== "brand" && (closed ? <Do path={`/shops/${shop!.id}/closing`} body={{ closed: false }} label="Open the shop again" ask={`Open ${shop!.name} for customers again?`} />
          : <Do path={`/shops/${shop!.id}/closing`} body={{ closed: true }} label="Close this shop for now" ask={`Close ${shop!.name}? Customers can’t order until you open it again.`} />)}</Card>}
      {look("data.download") && <Card title="Take your data along" icon="link">
        <p>One file with this shop’s settings, pages, articles, menus, reviews, day totals, history and the names of its staff, and the addresses of its pictures. Open those while you can still sign in. Orders and customers are not in it.</p>
        <p><a className="btn btn--style-secondary btn--size-medium" href={`/api/shops/${shop!.id}/export`} download>Download the shop’s data</a></p></Card>}
    </div>
  }
}

const Back = ({ to, children }: { to: string; children: string }) => <p className="work-back"><Link href={to}>← {children}</Link></p>
/** Everything there is to allow, by area, with what is allowed first in the eye. `from`: which role gives it, when there are several. */
export const MayDo = ({ may: has, from = [], without }: { may: readonly Permission[]; without?: readonly Permission[]; from?: { name: string; may: readonly Permission[] }[] }) => <div className="may">{areas(without).map(([area, list]) => <section key={area}><h3>{area}</h3><ul>{list.map((p) => { const yes = has.includes(p)
  return <li key={p} data-may={yes}><span className="unseen">{yes ? "Yes: " : "No: "}</span>{PERMISSIONS[p][1]}{yes && from.length > 1 && <small> ({from.filter((r) => r.may.includes(p)).map((r) => r.name).join(", ")})</small>}</li> })}</ul></section>)}</div>
function Compare({ roles, at, without }: { roles: Known[]; without: readonly Permission[]; at: (more: string) => string }) {
  return <div className="sheet compare" tabIndex={0} role="region" aria-label="Roles side by side"><table><thead><tr><th scope="col">May</th>{roles.map((r) => <th key={nameOf(r)} scope="col"><Link href={at(`role=${nameOf(r)}`)}>{r.name}</Link></th>)}</tr></thead>
    {areas(without).map(([area, list]) => <tbody key={area}><tr className="compare__area"><th scope="rowgroup" colSpan={roles.length + 1}><span>{area}</span></th></tr>{list.map((p) => <tr key={p}><th scope="row">{PERMISSIONS[p][1]}</th>{roles.map((r) => <td key={nameOf(r)} data-may={r.may.includes(p)}><span className="unseen">{r.may.includes(p) ? "Yes" : "No"}</span></td>)}</tr>)}</tbody>)}</table></div>
}

type Line = { id: number; who: string; words: string; createdAt: string }
/** The same thing by the same person, one after another, is one line here. The newest time stands for all. The file keeps every one. */
const told = (lines: Line[]) => lines.reduce<(Line & { times: number })[]>((all, l) => { const last = all.at(-1); if (last && last.who === l.who && last.words === l.words && last.createdAt.slice(0, 10) === l.createdAt.slice(0, 10)) last.times++; else all.push({ ...l, times: 1 }); return all }, [])
function Lines({ list, who, days = false }: { list: Line[]; who: boolean; /** Under the day they happened on. */ days?: boolean }) {
  const one = (l: Line & { times: number }) => <li key={l.id}><span>{who && <><b>{l.who}</b> </>}{l.words}{l.times > 1 && <small> {l.times} times</small>}</span><time dateTime={l.createdAt}>{days ? l.createdAt.slice(11, 16) : timeOf(l.createdAt)}</time></li>
  if (!days) return <ul className="told">{told(list).map(one)}</ul>
  return <>{[...Map.groupBy(told(list), (l) => l.createdAt.slice(0, 10))].map(([day, lines]) => <section key={day} className="told-day"><h3>{dayOf(day)}</h3><ul className="told">{lines.map(one)}</ul></section>)}</>
}
