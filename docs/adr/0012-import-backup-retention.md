# Import backup retention policy

Before applying any import that replaces data, the system generates a full JSON backup. The backup is always available for download. Internally, the last N backups are stored in the database and can be restored directly from the UI. When a new backup is created and the limit is exceeded, the oldest is deleted automatically.

The retention limit N is a configurable parameter in user settings (`importBackupRetentionCount`), defaulting to 5. There is no time-based expiry — only count-based rotation.
