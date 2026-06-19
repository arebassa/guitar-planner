# REST API between Angular frontend and Node backend

We use a REST API for frontend-backend communication. Endpoints follow resource-per-entity conventions (`GET /exercises`, `POST /practices`, etc.). Complex nested reads (e.g. a Practice with its PlannedExercises and Executions) are handled with dedicated endpoints or `?include=` query parameters. GraphQL was considered but rejected as disproportionate for a well-defined domain with clear entity boundaries.
