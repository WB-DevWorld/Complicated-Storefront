const AI = ["trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia"]

/**
 * What a picture says about how it was made, such as "made with AI". Google wants shops to keep it. Only that one word
 * from the trade's own list is taken over: the rest of a photo's hidden data can hold a place or a name.
 * Some programs write it only in a signed record (C2PA) elsewhere in the file. There we look for the two words for AI
 * and don't check the signature: a copy could not keep that anyway.
 */
export function madeHow(xmp: Buffer | undefined, file: Buffer) {
  const word = (xmp && /DigitalSourceType(?:\s+rdf:resource)?(?:\s*=\s*["']|>)\s*https?:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/([A-Za-z]{1,60})\s*["'<]/.exec(xmp.toString("utf8"))?.[1])
    || AI.find((w) => file.includes(`cv.iptc.org/newscodes/digitalsourcetype/${w}`))
  return word && `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/${word}"/></rdf:RDF></x:xmpmeta>`
}
