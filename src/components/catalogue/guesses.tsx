import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { shownCode } from "@/lib/catalogue"
import { money, quantitySteps } from "@/lib/money"
import type { place } from "@/lib/page"
import { productWords } from "@/seo/words"
import type { Meant } from "./lines"
import { mostOf } from "./offer"

const SHOWN = 4
/**
 * The lines of a list that were read by their words. Each shows its likeliest product and a few others,
 * to be confirmed by the person. `able` holds the kinds that can be ordered now. One is chosen beforehand
 * only when it has every word and can be had: else "None of these" is, and the page says why.
 */
export function Guesses({ w: { shop, country, lang, t, path }, currency, lines, able }: { w: ReturnType<typeof place>; currency: string; lines: Meant[]; able: Set<string> }) {
  const nameOf = ({ p, v }: Meant["kinds"][number]) => { const { title } = productWords(p, country, lang); return p.variants.length > 1 ? `${title}, ${v.title}` : title }
  return <>
    <p>{t.lineChoose}</p>
    {lines.map((l, i) => {
      const can = l.kinds.filter(({ v }) => able.has(v.id)), [first] = l.kinds, best = can[0]!
      const gone = first !== best && (first!.p.id !== best.p.id || (first!.fits ?? 0) > (best.fits ?? 0)), sure = !gone && !l.said!.close
      const several = sure && can.some((k) => k !== best && k.p.id === best.p.id && k.fits === best.fits)
      const notes = [l.quantity === null && t.lineOne, l.said!.close && t.lineClose, gone && !l.said!.close && `${nameOf(first!)}: ${t.lineGone}`, several && t.lineKinds].filter(Boolean)
      return <fieldset className="panel guess" key={i}><legend>“{l.text}”</legend>
        {notes.map((n) => <p className="check" key={String(n)}>{n}</p>)}
        <label className="many">{t.quantity}<input type="number" name={`many.${i}`} aria-label={`${t.quantity}, ${l.text}`} min={1} max={100_000} required inputMode="numeric" defaultValue={l.quantity ?? 1} /></label>
        {can.slice(0, SHOWN).map((k) => {
          const { p, v } = k, amount = v.calculated_price!.calculated_amount, most = mostOf(v)
          const step = quantitySteps(v.prices, currency).filter((x) => x.amount < amount).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
          return <label className="radio" key={v.id}><input type="radio" name={`pick.${i}`} value={v.id} defaultChecked={sure && k === best} />
            <Picture picture={picturesOf(p, v, shop)[0]} alt="" sizes="4rem" />
            <span>{nameOf(k)}{shownCode(v) && <span className="soft"> {shownCode(v)}</span>}<br />
              <span className="price">{money(amount, currency, lang)}</span>{step && <> <span className="bulk">{money(step.amount, currency, lang)} {t.bulkFrom} {step.from}{step.to === null ? "+" : ` – ${step.to}`}</span></>}<br />
              {(l.quantity ?? 1) > most ? <span className="short">{t.onlyLeft} {most}</span> : <span className="soft">{t.inStock}</span>}</span></label>
        })}
        <label className="radio"><input type="radio" name={`pick.${i}`} value="" defaultChecked={!sure} /><span>{t.lineNone}</span></label>
        <p><a href={`${path}/search?q=${encodeURIComponent(l.said!.words)}`}>{t.allResults}<span className="unseen">: {l.said!.words}</span></a></p>
      </fieldset>
    })}
  </>
}
