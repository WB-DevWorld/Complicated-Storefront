/** The picture's own site says that it isn't there any more, so our copies go too. Any other failure may pass. */
export class Gone extends Error {
  constructor() { super("The picture's site says the picture is gone") }
}
