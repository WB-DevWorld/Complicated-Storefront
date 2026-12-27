import { Module } from "@nestjs/common"
import { Sending } from "./sending.js"

/** Every email, once each: who may send, what was sent and what failed. Off until a shop has a sender on this server. */
@Module({ providers: [Sending] })
export class MessagesModule {}
