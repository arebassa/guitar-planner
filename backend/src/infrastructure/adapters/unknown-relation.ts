import { Prisma } from '@prisma/client'

/** A foreign key violation is invalid input, not a server fault to dump back. */
export async function rejectUnknownRelation<T>(write: Promise<T>): Promise<T> {
  try {
    return await write
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw Object.assign(
        new Error('Unknown id: a referenced category, exercise or metronome preset does not exist'),
        { status: 422 },
      )
    }
    throw err
  }
}
