import { atDoor } from "@/auth/door"

/** Only the proxy leads here, from the door's own address (src/lib/door.ts). */
export const GET = async (request: Request, { params }: { params: Promise<{ step: string }> }) => atDoor((await params).step, request)
