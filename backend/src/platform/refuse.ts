import { HttpException } from "@nestjs/common"

/** Said to a person or to the shop's server in these very words. */
export class Refused extends HttpException { constructor(status: number, readonly words: string) { super({ error: words }, status) } }
export function refuse(words: string, status = 400): never { throw new Refused(status, words) }
