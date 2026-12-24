import { BoldFeature, FixedToolbarFeature, HeadingFeature, ItalicFeature, lexicalEditor, LinkFeature, OrderedListFeature, ParagraphFeature, UnorderedListFeature, UploadFeature } from "@payloadcms/richtext-lexical"

/** The editor for a shop's texts. It offers only what the shop can show (record.ts turns it into the shop's own form). */
export const written = () => lexicalEditor({ features: [ParagraphFeature(), HeadingFeature({ enabledHeadingSizes: ["h2", "h3"] }), BoldFeature(), ItalicFeature(), UnorderedListFeature(), OrderedListFeature(), LinkFeature({ enabledCollections: [] }), UploadFeature({ enabledCollections: ["pictures"] }), FixedToolbarFeature()] })
