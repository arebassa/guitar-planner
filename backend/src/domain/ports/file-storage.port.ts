export interface FileStoragePort {
  save(exerciseId: string, filename: string, buffer: Buffer): Promise<string>
  delete(filePath: string): Promise<void>
  buildPublicUrl(filePath: string): string
  uploadsRoot: string
}
