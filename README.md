# TeamOS-frontend

The frontend application for **Task Management Pro**, a multi-tenant team and task management platform designed to help organizations manage their workspaces, teams, projects, and tasks.

## Project Overview

TeamOS-frontend provides the user interface and client-side application logic for Task Management Pro.

Users will be able to create or join organizations, collaborate with teammates, organize projects, and manage tasks within their workspaces.

The application is being developed with an emphasis on maintainability, security, scalability, accessibility, and a consistent user experience.

## Core Features

### 1. Authentication
- User registration and sign-in
- User sign-out
- Secure session management
- Email verification
- Invitation-based access

### 2. Organization Management
- Create an organization/workspace
- Join an organization through an invitation
- Manage organization members
- Assign organization roles
- Configure workspace branding
- Switch between organizations where applicable

### 3. Dashboard
- Organization overview
- Workspace navigation
- Project and task access
- Relevant workspace information

### 4. Project Management
- Create and manage projects
- Organize project information
- Collaborate with team members
- Track project progress

### 5. Task Management
- Create and manage tasks
- Assign tasks to members
- Track task status and progress
- Organize work within projects

*Features will be implemented incrementally according to the approved product roadmap.*

## Technology Stack

### Frontend
- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Better Auth
- TanStack Query
- Axios

### Backend
- NestJS
- PostgreSQL

The frontend communicates with the backend through documented API contracts.

## Architecture Principles

The application follows a feature-oriented architecture with clear separation of responsibilities.

Expected request flow:

`Page / Component → Hook → Service → API / Auth Provider`

Engineering principles:

- Keep business logic out of presentation components.
- Use services for API communication.
- Use hooks to connect application logic to UI components.
- Use TanStack Query for server-state management.
- Use secure cookie-based authentication sessions.
- Do not store authentication credentials in local storage.
- Validate data at appropriate application boundaries.
- Maintain strict TypeScript standards.
- Avoid unnecessary abstractions and duplicated logic.
- Preserve established architectural boundaries.

## Getting Started

### Prerequisites

Ensure the following are installed:

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone <repository-url>
```

Navigate into the project:

```bash
cd TeamOS-frontend
```

Install dependencies:

```bash
npm install
```

### Environment Configuration

Create a `.env.local` file in the project root:

```bash
touch .env.local
```

Configure the required environment variables:

```env
NEXT_PUBLIC_API_URL=<your-backend-api-url>
```

Use the appropriate development or production backend URL for your environment.

### Run Development Server

```bash
npm run dev
```

Open:

[http://localhost:3000](http://localhost:3000)

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run lint checks |

Refer to `package.json` for the scripts actually configured in the project.

## Project Structure

The application uses a feature-oriented structure.

```text
src/
├── app/                  # Next.js routes and layouts
├── components/           # Shared UI components
├── features/             # Feature-specific modules
├── hooks/                # Shared application hooks
├── lib/                  # Shared libraries and configurations
└── types/                # Shared TypeScript types
```

The structure may evolve as the architecture is established.

## Documentation

Project documentation is maintained in the `docs/` directory.

| Document | Purpose |
|---|---|
| `AGENTS.md` | Coding agent instructions and project rules |
| `01-PRODUCT-REQUIREMENTS.md` | Product scope and requirements |
| `02-SYSTEM-ARCHITECTURE.md` | Technical architecture |
| `03-API-CONTRACTS.md` | Backend integration contracts |
| `04-DESIGN-SYSTEM.md` | UI and design standards |
| `05-DEVELOPMENT-WORKFLOW.md` | Engineering workflow |
| `06-IMPLEMENTATION-ROADMAP.md` | Development phases and milestones |

Architecture decisions are documented separately in `docs/decisions/`.

## Development Workflow

Development follows a controlled engineering process:

1. Understand the requirement.
2. Inspect the existing implementation.
3. Review the relevant documentation and skills.
4. Establish the architecture and implementation plan.
5. Obtain approval before implementation.
6. Implement in manageable phases.
7. Perform code review and self-evaluation.
8. Run appropriate tests and quality checks.
9. Verify the implementation before proceeding.

AI coding agents must inspect before modifying, follow project instructions, preserve architectural decisions, and verify their work.

## Code Quality Standards

- TypeScript strict mode
- Reusable and maintainable components
- Consistent naming conventions
- Clear separation of concerns
- Appropriate error handling
- Accessible user interfaces
- Responsive design
- No unnecessary dependencies
- No unverified API assumptions
- No unapproved architectural changes

## Project Status

**Status:** Initial setup and foundation.

The application is under active development. Features, architecture, and documentation will evolve as development progresses.

## Contribution Guidelines

Before making significant changes:

1. Read `AGENTS.md`.
2. Review the relevant documentation in `docs/`.
3. Inspect the existing implementation.
4. Follow the established development workflow.
5. Keep changes focused and verifiable.

All contributions should preserve the project's established architecture, security requirements, and quality standards.