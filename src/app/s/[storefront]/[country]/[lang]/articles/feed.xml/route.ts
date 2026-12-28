import { articlesFeed, answerXml } from "@/seo/files"
import { type Params, where } from "@/lib/page"

/** The newest articles for feed readers, in this language. */
export async function GET(_: Request, { params }: { params: Params }) {
  return answerXml(articlesFeed(await where(params)))
}
