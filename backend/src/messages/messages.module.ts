import { Module } from "@nestjs/common"
import { MessagesController } from "./messages.controller.js"
import { MessagesPrivacy } from "./privacy.js"
import { Sending } from "./sending.js"

/** Every email, once each: who may send, what was sent and what failed. Off until a shop has a sender on this server. */
@Module({ controllers: [MessagesController], providers: [Sending, MessagesPrivacy], exports: [MessagesPrivacy] })
export class MessagesModule {}
