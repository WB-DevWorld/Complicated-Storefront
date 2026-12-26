import { BadRequestException, Controller, Headers, HttpCode, Inject, NotFoundException, Post, type RawBodyRequest, Req, UnauthorizedException } from "@nestjs/common"
import type { IncomingMessage } from "node:http"
import { Sales } from "./sales.service.js"
import { genuine, LEAST_KEY, noticeOf } from "./signature.js"

@Controller("medusa/notices")
export class NoticesController {
  constructor(@Inject(Sales) private readonly sales: Sales) {}

  /** Medusa says that an order changed. It asks again after a 5xx, so anything that goes wrong on our side is one. */
  @Post()
  @HttpCode(204)
  async take(@Req() request: RawBodyRequest<IncomingMessage>, @Headers("x-medusa-timestamp") time = "", @Headers("x-medusa-signature") signature = "") {
    const key = process.env.MEDUSA_NOTICE_KEY
    if (!key || key.length < LEAST_KEY) throw new NotFoundException()
    // The bytes that were signed, not the same words written again.
    const body = request.rawBody?.toString("utf8") ?? ""
    if (!genuine(key, time, signature, body)) throw new UnauthorizedException("Not signed by our Medusa, or too old")
    const notice = noticeOf(body)
    if (!notice) throw new BadRequestException("Not a notice about an order")
    await this.sales.noticed(notice)
  }
}
