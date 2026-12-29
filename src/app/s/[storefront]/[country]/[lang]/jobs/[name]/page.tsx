import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { readRoom } from "@/commerce/job-amounts"
import { jobRows } from "@/commerce/job-list"
import { Away } from "@/components/away"
import { JobForm, JobList, JobParts, jobTail, readAddress, said } from "@/components/jobs"
import { market } from "@/lib/medusa"
import { one, type Search, where } from "@/lib/page"
import { jobMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { jobsText } from "@/text/jobs"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; name: string }>; searchParams: Search }
async function read({ params, searchParams }: Props) {
  const w = await where(params), name = (await params).name, job = w.shop.jobs.find((j) => j.name === name)
  if (!job) notFound()
  const s = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, one(v)]))
  return { w, job, s, title: said(w.shop, job.title, w.lang) ?? job.name }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, job, s } = await read(props)
  return jobMeta(w, job, Object.keys(s).some((k) => ["length", "width", "height", "area", "without", "with"].includes(k) || k.startsWith("use.")))
}
/** "Paint a room": the size goes in, and everything it takes comes out as one list. All of it is in the address, so it works without scripts and can be sent to somebody. */
export default async function JobPage(props: Props) {
  const { w, job, s, title } = await read(props), { shop, lang } = w, t = jobsText(lang), m = await market(shop, w.country)
  const head = <><Breadcrumbs where={w} items={[{ name: title, tail: jobTail(job) }]} /><h1>{title}</h1></>
  if (!m) return <>{head}<Away w={w} tail={jobTail(job)} /></>
  const { typed, picked } = readAddress(job, s), { asked, room, faults } = readRoom(job, s)
  const rows = room && await jobRows(shop, m.region, w.country, job, room, picked.use), intro = said(shop, job.intro, lang), others = shop.jobs.filter((j) => j !== job)
  return <>
    {head}
    {intro && <p className="intro">{intro}</p>}
    <div className="job">
      <JobForm w={w} job={job} typed={typed} picked={picked} faults={faults} done={asked && Boolean(room)} />
      {rows ? <JobList w={w} job={job} rows={rows} room={room} typed={typed} picked={picked} currency={m.region.currency_code} canPay={m.canPay} /> : <JobParts w={w} job={job} />}
    </div>
    {others.length > 0 && <nav aria-labelledby="other-jobs"><h2 id="other-jobs">{t.others}</h2><ul>{others.map((j) => <li key={j.name}><a href={w.path + jobTail(j)}>{said(shop, j.title, lang)}</a></li>)}</ul></nav>}
  </>
}
