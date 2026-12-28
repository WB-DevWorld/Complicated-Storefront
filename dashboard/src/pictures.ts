import { createHash, randomUUID } from "node:crypto"
import { APIError, type CollectionConfig, type Payload, type PayloadRequest } from "payload"
import sharp from "sharp"
import { madeHow } from "@/media/made-how"
import { guardPublic, idOf, inShopsWith, isStopped, may, nobody, noteDraft, onlyShopWith, refuse, restoring, somewhere, STOPPED } from "./access"
import { EDITS, READS } from "./permissions"
import { check, remember, stillShown } from "./publish"

/**
 * Pictures that staff upload. Every one is drawn again as a WebP file: that leaves out the place
 * and camera a phone writes into a photo, and anything hidden in the file, except the mark "made with AI". The bytes are in the
 * database, so there is one thing to back up. The shop fetches them with its key and serves its own copy.
 */
const LONGEST = 2400
export async function drawnAgain(data: Buffer, longest = LONGEST) {
  try {
    const image = sharp(data, { limitInputPixels: 60_000_000, autoOrient: true })
    const { format, xmp } = await image.metadata()
    // Not SVG: it can hold scripts, and it is text that somebody else's program reads.
    if (!format || !["jpeg", "png", "webp", "gif", "heif"].includes(format)) throw new Error(format)
    const made = madeHow(xmp, data)
    if (made) image.withXmp(made)
    return await image.resize({ width: longest, height: longest, fit: "inside", withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 100 }).timeout({ seconds: 20 }).toBuffer()
  } catch { throw new APIError("This file is not a picture we can use. Choose a JPEG, PNG, WebP or GIF file.", 400, undefined, true) }
}
export const plainName = (name: string) => name.replace(/\.\w{2,5}$/, "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "") || "picture"

/** Keeps the bytes of a picture that was drawn again, once, and gives their number. */
async function keep(req: Pick<PayloadRequest, "payload">, bytes: Buffer) {
  const hash = createHash("sha256").update(bytes).digest("hex"), had = await req.payload.count({ collection: "picture-files", where: { hash: { equals: hash } }, req, overrideAccess: true })
  if (!had.totalDocs) await req.payload.create({ collection: "picture-files", data: { hash, data: bytes.toString("base64") }, req, overrideAccess: true })
  return hash
}
/** A picture of somebody who sells. It is in no list of the shop's own pictures. */
export const keptPicture = async (req: Pick<PayloadRequest, "payload">, data: Buffer) => keep(req, await drawnAgain(data))
export async function bytesOf(payload: Payload, hash: string) {
  const [found] = (await payload.find({ collection: "picture-files", where: { hash: { equals: hash } }, limit: 1, depth: 0, overrideAccess: true })).docs
  return found ? Buffer.from(found.data, "base64") : null
}

/** Not for people: nobody may read or change it, and it isn't in the menu. */
export const PictureFiles: CollectionConfig = {
  slug: "picture-files",
  admin: { hidden: true },
  access: { create: nobody, read: nobody, update: nobody, delete: nobody },
  fields: [{ name: "hash", type: "text", required: true, unique: true, index: true }, { name: "data", type: "textarea", required: true }],
}

export const Pictures: CollectionConfig = {
  slug: "pictures",
  labels: { singular: "Picture", plural: "Pictures" },
  admin: { useAsTitle: "title", defaultColumns: ["title", "shop", "updatedAt"], group: false, hideAPIURL: true, description: "Logos, banners and pictures in pages. Product pictures are not here: they come from the PIM." },
  disableDuplicate: true,
  upload: {
    disableLocalStorage: true, pasteURL: false, crop: false, focalPoint: false, bulkUpload: false,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
    // Payload has checked by now that this person may see the file.
    handlers: [async (req, { params }) => {
      const [doc] = (await req.payload.find({ collection: "pictures", where: { filename: { equals: params.filename } }, limit: 1, depth: 0, overrideAccess: true })).docs
      const bytes = doc?.hash ? await bytesOf(req.payload, doc.hash) : null
      return new Response(bytes && new Uint8Array(bytes), { status: bytes ? 200 : 404, headers: { "content-type": "image/webp", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } })
    }],
  },
  // Its words show wherever the picture does, at once. So changing them is publishing.
  access: { create: ({ req }) => somewhere(req.user, EDITS), read: inShopsWith("shop", READS), update: inShopsWith("shop", ["shop.publish", "content.publish"], true), delete: inShopsWith("shop", ["shop.publish", "content.publish"], true) },
  hooks: {
    beforeOperation: [noteDraft, async ({ operation, req }) => {
      if (!req.file || !req.user) return
      if (operation !== "create") refuse("A picture can't be replaced, because pages may already show it. Add a new one.", 400)
      const data = await drawnAgain(req.file.data)
      req.context.picture = plainName(req.file.name)
      // File names are one list for the whole dashboard. A random one tells nobody what another shop uploaded.
      req.file = { ...req.file, data, size: data.length, mimetype: "image/webp", name: `${randomUUID()}.webp` }
    }],
    beforeChange: [async ({ req, data, originalDoc, operation }) => {
      const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
      if (!shop) refuse("Choose a shop first", 400)
      if (req.user && !may(req.user, shop, EDITS)) refuse(isStopped(req.user, shop) ? STOPPED : "This shop is not one of yours")
      if (operation === "update") {
        guardPublic(req, shop, "published", "shop", "content")
        await remember(req, shop)
        return { ...data, shop, hash: originalDoc.hash, slug: originalDoc.slug }
      }
      return { ...data, shop, hash: await keep(req, req.file!.data), slug: req.context.picture as string }
    }],
    afterChange: [async ({ req, doc, operation }) => { if (operation === "update") await check(req, idOf(doc.shop)) }],
    beforeDelete: [async ({ req, id }) => { if (await stillShown(req, id)) refuse("The shop still shows this picture, or a draft does. Take it out there first.", 400) }],
  },
  fields: [
    { name: "title", label: "What the picture shows", type: "text", localized: true, required: true, maxLength: 200, admin: { components: { Cell: "/components/cells#PictureCell" }, description: "In a few words, for people who can't see it, and for search engines." } },
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: restoring }, defaultValue: onlyShopWith(EDITS), admin: { allowCreate: false, allowEdit: false } },
    { name: "hash", type: "text", index: true, access: { create: () => false, update: () => false }, admin: { hidden: true } },
    { name: "slug", type: "text", access: { create: () => false, update: () => false }, admin: { hidden: true } },
  ],
}
