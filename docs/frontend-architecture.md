# TeamOS Frontend Architecture

**Status:** Approved architecture reference. The current implementation is distinguished from future architecture below. Detailed product requirements and API contracts remain in the phase documents and roadmap.

## Project state

### Current implementation

The frontend uses the Next.js App Router with sign-in, sign-up, organization-slug sign-in, email verification, onboarding, and dashboard routes. The authentication foundation, Better Auth session handling, credentialed NestJS Axios client, TanStack Query provider, workspace membership service, protected access guard, early-routing Proxy, and organization-creator onboarding wizard are implemented. The root page remains the Next.js starter placeholder.

The creator wizard supports workspace details, optional logo and brand color, organization creation and activation, membership confirmation, optional outgoing invitations, and completion. Pending-invitation discovery and acceptance, public invitation pages, and the organization switcher UI are not implemented. Phase 6 runtime membership/cache verification is partial; do not describe its remaining account-switch and malformed-response cases as verified.

Installed technologies include Next.js `16.4.6`, React and React DOM `19.3.0`, Tailwind CSS `4.3.3`, TypeScript `^5`, and ESLint `^9`. See `package.json` for the current manifest.

### Selected technologies

The implemented foundation uses Better Auth `^1.7.29` with its organization plugin, Axios `^1.21.1` for custom NestJS requests, and TanStack Query v5 for membership server state. Tailwind CSS and shared shadcn-style UI primitives are installed. See `package.json` for exact current dependencies.

### Planned architecture

Use the App Router, feature ownership, Better Auth cookie sessions, and a distinct API boundary for Better Auth and NestJS. Keep server state separate from local UI state. Prefer Server Components and use Client Components for interactivity, browser APIs, or client hooks.

### Unresolved decisions

The roadmap and Phase 1 disagree about organization limits, membership limits, and invitation expiry. Do not select values here. The `x-org-id` header is endpoint specific in Phase 1 and described differently in Phase 2. Do not make it a global requirement. Other unresolved API contracts are listed below.

## Application structure and routing

The implemented route files are:

```text
src/app/
  layout.tsx
  page.tsx                         # Next.js starter placeholder
  sign-in/page.tsx
  sign-up/page.tsx
  [orgSlug]/sign-in/page.tsx
  (account)/onboarding/layout.tsx
  (account)/onboarding/page.tsx
  (account)/verify-email/page.tsx
  (workspace)/layout.tsx
  (workspace)/dashboard/page.tsx
```

The root layout owns the document shell, metadata, fonts, and global styles. The onboarding layout composes `AccessGuard` in onboarding mode; it admits verified users whose session confirms `onboarded: false` and sends onboarded users to the dashboard. The workspace layout composes the same guard around workspace content. Public invitation pages and pending-invitation UI are not implemented.

### `src/proxy.ts`

The Proxy uses recognized Better Auth session-cookie names as an early-routing hint:

- On `/sign-in`, `/sign-up`, and `/<orgSlug>/sign-in`, a present session cookie redirects to `/dashboard`; otherwise the route continues.
- Other matched routes continue through the Proxy, whether or not a cookie is present. In particular, it does not redirect unauthenticated `/dashboard` or `/onboarding` requests.
- The matcher covers `/`, authentication routes, `/verify-email`, `/onboarding`, `/dashboard/:path*`, `/invite/:path*`, and `/:orgSlug/sign-in`; framework internals and static assets are excluded.

Cookie presence does not validate a session, expiry, email verification, onboarding state, membership, or active organization. `AccessGuard` makes the authoritative client-side session and membership decisions, while backend authorization remains authoritative for API access. An unauthenticated direct `/dashboard` visit is redirected by the guard to `/sign-in` with the requested destination preserved. `/onboarding` is protected by the onboarding-mode guard.

### Implemented foundation structure

The shared source layout is:

```text
src/
  app/
  components/ui/
  features/auth/
  features/workspace-access/
  lib/api/
  lib/auth/
  lib/config/
  lib/query/
  providers/
  styles/
  utils/
  proxy.ts
```

- `app/` owns routing and layouts. Feature route implementations are composed from feature components; route files are kept thin.
- `proxy.ts` contains the early-routing Proxy registered by Next.js.
- `components/ui/` contains reusable shadcn-style UI primitives.
- `features/auth/` owns authentication UI, auth hooks, auth operations, and pending-verification storage.
- `features/onboarding/` owns creator onboarding UI, orchestration, logo upload, and onboarding completion operations.
- `features/workspace-access/` owns membership UI, membership hooks, and membership API operations.
- `lib/auth/` contains the shared Better Auth client integration.
- `lib/api/` contains the centralized NestJS Axios client.
- `lib/query/` contains the TanStack QueryClient defaults.
- `providers/` contains the theme, Query, and application-level provider composition.
- `styles/` contains global application styles and `utils/` contains shared helpers.

Feature API communication follows `Component -> custom hook -> feature service -> centralized Axios/Better Auth integration -> backend`. UI components do not issue HTTP requests. Better Auth operations remain in the auth feature service, and the workspace membership service calls the centralized Axios client.

The application provider order is `ThemeProvider -> QueryProvider -> page UI and Toaster`. This preserves theme context for the Sonner toaster and keeps one QueryClient instance per browser application instance. TanStack Query defaults retry queries once, use a 30-second stale time, retain cache entries for five minutes, disable refetch-on-window-focus, and disable mutation retries.

## Authentication and workspace access lifecycle

`getSessionRoutingState` validates the Better Auth session shape and uses confirmed `user.emailVerified` and `user.onboarded` values for routing. Unauthenticated users are sent to sign-in, unverified users to `/verify-email`, and verified users who are not onboarded to `/onboarding`. Onboarded users must have a confirmed membership and active organization before workspace content renders. An onboarded account is expected to own or belong to an organization; if its successful membership response is empty, the guard keeps it blocked rather than guessing an onboarding redirect.

The sign-in flow reads the authoritative session with `getSession()` and calls `useSession().refetch()` to synchronize mounted consumers. It fetches memberships by user ID, validates an explicit `orgSlug` against those memberships, and sets or confirms active organization context before routing. With one membership and no matching active organization it can activate that membership; when multiple memberships exist without a confirmed selection, it fails visibly rather than guessing.

The creator onboarding wizard uploads a selected logo before creating the organization, sets it active, then confirms both the refreshed session and a matching current-user membership before showing the invitation step. Invitation failures are reported per invite and do not prevent continuing. Completion uses the documented NestJS endpoint, validates its response, refreshes the session, confirms `onboarded: true` and the same active organization, then routes to the dashboard. A created organization is retained in wizard state so a failed activation or membership check can be retried without another create request during the current page session.

The workspace guard refetches the session when the document becomes visible. Membership query keys include the authenticated user ID; changing identity removes prior and other-user membership entries. Successful sign-out removes query caches, clears pending verification-email state, and refetches the session. The sign-out control redirects only after the refreshed session is confirmed absent; failures remain visible.

There are no organization-scoped workspace data queries or organization switching controls yet. The current membership cache is user-scoped. Future organization data must include the confirmed active organization ID in its query key and remain blocked during uncertain switches.

## Feature and shared layer boundaries

Each feature owns its UI, API operations, query and mutation hooks, and feature types. Shared UI contains reusable presentation components, not feature business rules. Shared utilities and configuration should be added only when multiple features need them. Keep providers at the narrowest common layout that needs them.

Features communicate through documented API operations and small public interfaces. Do not import another feature's internal components or data modules. Keep cross feature orchestration in the initiating flow, such as onboarding. This avoids circular dependencies and unnecessary global abstractions.

Prefer Server Components for static composition and server rendered UI. Use Client Components for interactive controls, React client hooks, browser APIs, and TanStack Query hooks. Better Auth remains the session source of truth, while the centralized Axios client provides custom NestJS API communication with the browser-managed cookie session.

## API architecture

Keep Better Auth operations and custom NestJS operations separate. Better Auth handles authentication and organization operations under `/api/auth`. Custom NestJS endpoints use the installed centralized Axios client under `/api/v1` with `withCredentials: true`.

The proposed request flow is:

```text
Route page → feature UI → feature query or mutation → feature API operation
           → Better Auth client or shared Axios client → documented endpoint
```

TanStack Query v5 is installed. Membership query keys include the confirmed authenticated user identity and must never be session-independent. Query keys should include every variable that affects future feature results, including confirmed organization IDs and filters. Scope invalidation to the affected private feature and organization. Do not retain previous organization data as placeholder content during organization changes.

The Phase 1 inventory below is authoritative for Phase 1 endpoint paths and methods. It is a compact index, not a replacement for the phase documents' full response, validation, and authorization details. Request examples are reproduced only where Phase 1 documents them.

### Phase 1 Better Auth endpoints

Source: `phase-1.md`, Groups A and B.

| Method and exact path | Purpose | Documented request |
|---|---|---|
| `POST /api/auth/sign-up/email` | Create an account and trigger verification when enabled. | `{ "name": "Jane Doe", "email": "user@example.com", "password": "securepassword123" }` |
| `POST /api/auth/sign-in/email` | Authenticate and issue the session cookie. | `{ "email": "user@example.com", "password": "securepassword123" }` |
| `POST /api/auth/sign-out` | End the session and expire its cookie. | No body documented. |
| `GET /api/auth/get-session` | Retrieve the signed in user and session details from the cookie. | No body documented. |
| `GET /api/auth/verify-email?token=...` | Verify email using the single use token. Query parameter: `token`. | No body documented. |
| `POST /api/auth/send-verification-email` | Send or resend a verification link. | `{ "email": "user@example.com" }` |
| `POST /api/auth/organization/create` | Create an organization and designate its creator as owner. | `{ "name": "Acme Corp", "slug": "acme-corp", "logo": "https://res.cloudinary.com/demo/image/upload/v1/team-os/org-logos/logo_org_123.jpg", "brandColor": "#2563EB" }` |
| `POST /api/auth/organization/set-active` | Set the active organization in the current session. | `{ "organizationId": "org-uuid" }` |
| `POST /api/auth/organization/invite` | Invite a user to the active organization. | `{ "email": "teammate@example.com", "role": "member" }` |
| `POST /api/auth/organization/accept-invitation` | Accept an organization invitation. | `{ "invitationId": "invite-uuid" }` |
| `GET /api/auth/organization/list` | List organizations belonging to the authenticated user. | No body documented. |
| `GET /api/auth/organization/get-user-invitations` | List pending invitations addressed to the signed in user. | No body documented. |
| `POST /api/auth/organization/update` | Update organization metadata, such as its logo. | `{ "organizationId": "org-uuid", "data": { "logo": "https://res.cloudinary.com/demo/image/upload/v1/team-os/org-logos/new_logo.webp" } }` |
| `POST /api/auth/organization/reject-invitation` | Reject an issued organization invitation. | `{ "invitationId": "invite-uuid" }` |

### Phase 1 custom NestJS endpoints

Source: `phase-1.md`, Groups C and D. These are distinct from Better Auth endpoints.

| Method and exact path | Purpose | Documented request |
|---|---|---|
| `POST /api/v1/upload/org-logo` | Upload an organization logo before workspace creation. | `multipart/form-data`, field `logo`, maximum 5 MB; JPEG, PNG, GIF, or WEBP. |
| `POST /api/v1/upload/avatar` | Upload a user profile photo. | `multipart/form-data`, field `avatar`, maximum 5 MB. |
| `PATCH /api/v1/users/me/complete-onboarding` | Mark the authenticated user's onboarding complete. | Body documented as none. |
| `GET /api/v1/users/me` | Retrieve the current user's active organization profile, role, department, and status. | No body documented. |
| `GET /api/v1/users` | Retrieve the calling user's memberships across organizations for tenant switching. | No body documented. |
| `PATCH /api/v1/users/organization-branding` | Update the active organization's brand color. | `{ "brandColor": "#2563EB" }` |
| `GET /api/v1/users/organization-branding` | Retrieve the active organization's brand color. | No body documented. |
| `GET /api/v1/users/org-branding-by-slug/:slug` | Retrieve organization branding by slug. Path parameter: `slug`. | No body documented. |
| `GET /api/v1/users/organization/members` | List active organization members. Optional query parameters: `role` (`owner`, `admin`, `supervisor`, `member`), `departmentId` (UUID), and `status` (`ACTIVE`, `INACTIVE`, `SUSPENDED`). | No body documented. |
| `GET /api/v1/invitations` | List pending invitations for the active workspace. | No body documented. |
| `GET /api/v1/invitations/:id` | Return public invitation details for the invitation preview. Path parameter: `id`. | No body documented. |
| `DELETE /api/v1/invitations/:invitationId` | Delete or revoke a pending organization invitation. Path parameter: `invitationId`. | No body documented. |

## Organization context and switching

The Better Auth session is the source for the active organization context. Phase 1's session example contains `activeOrganizationId`. Phase 2 says its endpoints require an active organization and describes session context as the normal source, with `x-org-id` as a fallback for API key integrations. Phase 1 has endpoint-specific header requirements. Follow each endpoint's documented contract, not a global header rule.

Implemented access checks and future switching requirements:

1. The sign-in flow matches an explicit organization slug to the signed-in user's confirmed membership list. It accepts a matching active organization, activates the sole membership when selection is unambiguous, and otherwise blocks routing until context is confirmed.
2. The workspace guard verifies that `session.activeOrganizationId` appears in the confirmed membership list before rendering protected content.
3. The Better Auth client sets active context through `POST /api/auth/organization/set-active`; the flow refreshes session state and continues only after `activeOrganizationId` matches the selected membership.
4. No organization-scoped workspace query cache or switcher UI exists yet. Future switching must block old content while changing organizations, key data by the confirmed organization ID, and avoid reusing prior-organization data.

This lifecycle is a frontend safety recommendation, not a claim about undocumented backend behavior or authorization.

## Unresolved API contracts

Keep these discrepancies visible until confirmed. Do not normalize paths, request or response shapes, status values, or headers.

1. **`GET /api/v1/users`:** Phase 1 describes memberships for organization switching. Phase 2 describes a cross organization profile overview.
2. **`GET /api/v1/users/me`:** The documents show different response fields. Phase 1 includes `onboarded` and uppercase status such as `ACTIVE`; Phase 2 adds membership data and shows lowercase `active`.
3. **`GET /api/v1/users/organization/members`:** Phase 1 uses fields including `id` and `userId`, and status values `ACTIVE`, `INACTIVE`, and `SUSPENDED`. Phase 2 uses `memberId` and status values `active`, `inactive`, and `onLeave`.
4. **Department creation example:** Phase 2's catalog specifies `POST /api/v1/departments`, but its Axios example calls `client.post("/department", ...)` with an `/api/v1` base URL. Phase 1 does not define a department endpoint.
5. **Organization invitation request examples:** For `POST /api/auth/organization/invite`, Phase 1's body example contains `email` and `role`, while its SDK trigger also includes `organizationId`. The `POST /api/auth/organization/update` body example uses `organizationId` and nested `data`; its SDK trigger uses SDK parameters. Confirm wire behavior before relying on additional fields.
6. **`x-org-id`:** Phase 1 requires it for some invitation and member operations, allows session context for some organization scoped endpoints, and explicitly omits it for logo upload and onboarding completion. Phase 2 describes session context and a fallback header for API key integrations. Do not require or add the header globally.
7. **Organization list source:** Better Auth's organization list and the custom memberships endpoint both appear in Phase 1 organization flows. The canonical source is unresolved.
8. **Limits and invitation settings:** Phase 1 and the roadmap disagree about organization limits, membership limits, and invitation expiry. Refer to both documents; do not choose a value here.

## Dependencies across the 12 phases

This is a dependency guide, not a duplicate roadmap. The roadmap remains the source for phase scope.

| Phase | Module | Dependency |
|---|---|---|
| 1 | Authentication and organization setup | Foundation for user, organization, and invitation flows. |
| 2 | Departments and team hierarchy | Depends on Phase 1 organization context; provides people and department context. |
| 3 | Task management | Depends on organization and people context. |
| 4 | Task views | Depends on Phase 3 task data; should not define a second task model. |
| 5 | Aligned targets | Needs organization and department context; can proceed separately from task views once its contract is defined. |
| 6 | Performance and AI insights | Depends on task and performance data. A strict dependency on Phase 5 is not documented. |
| 7 | Review cycles and calibration | Depends on organization members and roles. A strict dependency on Phase 6 scores is not documented. |
| 8 | Recognition and complaints | Depends on organization and people context; the roadmap does not make it dependent on tasks. |
| 9 | Automation and Slack | Depends on task and target events. Execution and integration credentials remain backend responsibilities. |
| 10 | Notifications, real time, and jobs | Depends on defined event sources and delivery contracts. |
| 11 | Analytics and audit | Depends on earlier domain data and the backend audit contract. |
| 12 | Billing and production hardening | Depends on organization and subscription contracts; the billing provider remains undecided. |

Phases 5 and 8 can proceed independently of task views. A strict dependency from Phase 7 to Phase 6 is not documented. These are data dependencies, not reasons for direct cross feature imports.

## Source documents

1. `AGENTS.md` records repository context and coding conventions.
2. `phase-1.md` is authoritative for the Phase 1 endpoint paths and methods listed here, and remains the detailed source for Phase 1 flows and contracts.
3. `phase-2.md` remains the detailed source for Phase 2 APIs and requirements. Its conflicts with Phase 1 are listed above.
4. `teamos-roadmap.md` remains the source for product phases and roadmap scope.
