"use client"
import { useDo } from "./request-actions"

/** Yes, or no with what has to change. offers.ts and the back end decide what is taken. */
export function DecideOffer({ path, offer, revision, to }: { path: string; offer: string; /** The one on this page. Somebody may have changed it meanwhile, and then the answer is refused. */ revision: number; to: string }) {
  const { go, busy, bad } = useDo(path)
  return <>
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" disabled={busy} onClick={() => void go({ do: "release", offer, revision }, to)}>Show it in the shop</button></span>
    <form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ do: "return", offer, revision, words: String(new FormData(e.currentTarget).get("words")) }, to) }}>
      <label>Or say what has to change <textarea name="words" rows={5} maxLength={1000} required /><small className="soft">The seller reads this and can ask again.</small></label>
      <button className="btn btn--style-secondary btn--size-medium" disabled={busy}>Send it back</button>
    </form>{bad}
  </>
}
