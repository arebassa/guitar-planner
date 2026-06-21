import { mkdir, writeFile, unlink } from 'fs/promises'
import { join } from 'path'
import type { FileStoragePort } from '../../../domain/ports/file-storage.port.js'

export class DiskFileStorageAdapter implements FileStoragePort {
  readonly uploadsRoot: string

  constructor(uploadsRoot: string) {
    this.uploadsRoot = uploadsRoot
  }

  async save(exerciseId: string, filename: string, buffer: Buffer): Promise<string> {
    const dir = join(this.uploadsRoot, 'exercises', exerciseId)
    await mkdir(dir, { recursive: true })
    const filePath = join(dir, filename)
    await writeFile(filePath, buffer)
    return filePath
  }

  async delete(filePath: string): Promise<void> {
    try {
      await unlink(filePath)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    }
  }

  buildPublicUrl(filePath: string): string {
    const relative = filePath.replace(this.uploadsRoot, '').replace(/\\/g, '/')
    const normalized = relative.startsWith('/') ? relative : `/${relative}`
    return `/uploads${normalized}`
  }
}
