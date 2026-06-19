# PostgreSQL as primary storage

We use PostgreSQL as the primary database for the backend. Although SQLite would be simpler for a single-user personal tool, PostgreSQL was chosen because the developer already knows how to manage it and it is already defined in the docker-compose setup. Statistics are never stored as master data — they are always recalculated from base tables (Exercise, Execution, PlannedExercise, Practice, Category).
