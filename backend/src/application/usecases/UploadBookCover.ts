import type { BookRepository } from '../../domain/ports/book.repository.port.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import type { Book } from '../../domain/model/book.entity.js'

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
const MAX_SIZE_BYTES = 10 * 1024 * 1024

export interface UploadBookCoverInput {
  bookId: string
  filename: string
  mimeType: string
  buffer: Buffer
}

export class UploadBookCover {
  constructor(
    private readonly bookRepo: BookRepository,
    private readonly storage: FileStoragePort,
  ) {}

  async execute(input: UploadBookCoverInput): Promise<Book> {
    const book = await this.bookRepo.findById(input.bookId)
    if (!book) throw Object.assign(new Error('Book not found'), { status: 404 })

    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      throw Object.assign(new Error(`File type "${input.mimeType}" is not allowed`), {
        status: 422,
      })
    }
    if (input.buffer.length > MAX_SIZE_BYTES) {
      throw Object.assign(new Error('File exceeds maximum size of 10MB'), { status: 422 })
    }

    // Delete old cover if it exists
    if (book.coverImagePath) {
      await this.storage.delete(book.coverImagePath).catch(() => undefined)
    }

    const safe = input.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 255)
    const filePath = await this.storage.save(input.bookId, safe, input.buffer)
    return this.bookRepo.update(input.bookId, { coverImagePath: filePath })
  }
}
