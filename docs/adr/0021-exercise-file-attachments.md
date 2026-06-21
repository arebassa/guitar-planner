# ADR-0021 — Exercise file attachments

File attachments for exercises are stored on disk via a `FileStoragePort` output port, referenced in a dedicated `exercise_attachments` table, and served as static files. In the create form, files are staged client-side and uploaded after the exercise record is created; in the edit form, uploads happen immediately without requiring a form save.

## Context

Exercises need to support attached files (photos of hand position, chord diagrams, PDF scores). Attachments must survive exercise edits without coupling to the exercise form save cycle, and must be independently manageable (upload, delete, preview) at any time.

Two conflicting constraints arise in the create flow:

- A file attachment requires an `exercise_id` to exist in the database before it can be saved.
- Forcing the user to save a blank exercise first and then re-open it to add files is bad UX.

## Decision

### Storage

```
domain/ports/
  FileStoragePort          ← save(exerciseId, filename, buffer) → filePath
                             delete(filePath)
                             buildPublicUrl(filePath)

infrastructure/adapters/attachment/
  DiskFileStorageAdapter   ← writes to /app/uploads/exercises/:exerciseId/
                             served at /uploads/... via @fastify/static
```

Files live in a Docker volume (`uploads_data`) mounted at `/app/uploads`. This is separate from the database so files can be managed independently. `FileStoragePort` is an output port (ADR-0006 pattern) so the storage backend can be swapped (S3, GCS) without touching use cases.

### Database

`exercise_attachments` table: `id`, `exercise_id` (FK cascade delete), `filename`, `file_path`, `mime_type`, `size`, `created_at`. Attachments are not stored in the JSONB payload (ADR-0018) to allow independent management.

Allowed MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`, `application/pdf`. Max file size: 10 MB (configurable via `UPLOAD_MAX_SIZE_MB` env var).

### UX — create vs edit split

| Context                     | Behaviour                                                                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Create form**             | Files are staged in memory as `File` objects with blob URL previews. On submit, the exercise is created first, then each staged file is uploaded in sequence. No file is ever uploaded to a non-existent exercise. |
| **Edit form / Detail view** | `ExerciseAttachmentPanelComponent` uploads files immediately (the exercise ID already exists). No form save required.                                                                                              |

This split avoids both the orphaned-record problem (uploading to a non-existent ID) and the bad-UX problem (forcing a save before attaching files).

## Considered options

- **Upload after save (original implementation)**: user creates exercise, saves, reopens, uploads. Simple backend. Rejected — unacceptable UX per stakeholder feedback.
- **Pre-generate ID on client, upload before save**: generate UUID on the frontend, upload immediately, create the exercise with the same ID. Clean UX but produces orphaned attachment records if the user cancels. Requires relaxing the exercise existence check in the upload endpoint. Rejected.
- **Silent draft creation**: create a minimal exercise record when the form opens, populate it on submit. Produces orphaned draft records on cancel. Rejected.
- **Client-side staging + upload on save** (chosen): no backend changes, no orphaned records, immediate visual feedback via blob URL previews. Files are uploaded atomically with exercise creation from the user's perspective.
