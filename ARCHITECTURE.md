# DevFlow Architecture

## Overview
The React SPA communicates with the Express REST API over JSON/HTTPS. The API validates input, applies authentication and authorization, executes business logic, and persists data through Prisma to PostgreSQL.

## Backend request flow
Route → Middleware (validation/authentication) → Controller → Service → Prisma → PostgreSQL.

Controllers handle HTTP concerns. Services contain business rules. Add dedicated data-access abstractions when a module warrants them.

## Frontend
Pages compose reusable components. Feature-specific API calls live beside their feature. Shared UI, routing and API client code live under client/src.

## Core domain
User, Organization, Membership, Project and Task. Organization membership determines access to organization-owned projects.

## Quality attributes
- Validate all untrusted input.
- Enforce authorization on the server, not only in the UI.
- Paginate collection endpoints.
- Avoid leaking secrets or internal errors.
- Add indexes based on measured query patterns.
- Test services and API behavior.
