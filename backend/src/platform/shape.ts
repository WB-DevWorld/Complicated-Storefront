import { BadRequestException, type PipeTransform } from "@nestjs/common"
import type { z } from "zod"

/** What came must have this shape, or it is answered 400. The answer names the field and never repeats what was in it. */
export class Shape<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly shape: T) {}
  transform(given: unknown): z.output<T> {
    const read = this.shape.safeParse(given)
    if (!read.success) throw new BadRequestException(`Not what belongs here: ${read.error.issues.slice(0, 3).map((i) => i.path.slice(0, 3).join(".") || "the whole").join(", ")}`)
    return read.data
  }
}
