# Scope: TeamOS Phase 1

TeamOS gives organizations a shared task management workspace. This scope covers Phase 1 account access, email verification, organization onboarding, invitations, membership, and branding.

**Build approach:** Journey (finish one complete user path before beginning the next).
**Workflow:** GA (after `/develop`, run `/check verify`, `/test`, `/check review`, then `/document`).

## Current implementation

The authentication and protected-workspace foundation and creator onboarding wizard are implemented: Better Auth cookie sessions, the credentialed Axios client, TanStack Query membership state, `src/proxy.ts`, session routing, workspace guard, sign-out cleanup, and the guarded `/onboarding` flow. The root `/` page remains the Next.js starter placeholder. Sign-in, sign-up, organization-slug sign-in, email verification, onboarding, and dashboard routes exist. Pending-invitation discovery and acceptance, public invitation journeys, and the organization switcher UI remain unimplemented. Phase 6 runtime membership/cache verification remains partial.

The implemented dependencies include Next.js `16.4.6`, React `19.3.0`, Better Auth `^1.7.29`, Axios `^1.21.1`, TanStack Query v5, Tailwind CSS `4.3.3`, TypeScript `^5`, and ESLint `^9`. See `package.json` for exact versions. No test script or test framework is configured.

## Quality boundaries

Use the existing project accessibility baseline: semantic HTML, keyboard accessible controls, visible focus, meaningful image alternatives, and no color only meaning. No formal WCAG target was selected. Phase 1 uses English only. Defer product analytics and error monitoring. No additional deadline, team size, budget, privacy, or regulatory constraints were specified.

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Next.js root starter page | Foundation | existing |
| 2 | Authentication and API client foundation | Foundation | implemented |
| 3 | Protected workspace access | Foundation | implemented; Phase 6 runtime verification partial |
| 4 | Creator onboarding journey | Journey 1 | creator flow implemented; pending invitations separate |
| 5 | Invited member journey | Journey 2 | planned |
| 6 | Organization invitation management | Journey 3 | planned |
| 7 | Membership and organization switching | Journey 4 | activation implemented; switcher UI planned |
| 8 | Workspace branding and media operations | Journey 5 | planned |

## Foundation

### 1. Next.js starter shell · existing

The starter provides the current app entry point and installed framework configuration. It is the base for Phase 1, not a completed product feature.

**Code area:** `src/app/`

### 2. Authentication and API client foundation · implemented

The Better Auth client and separate credentialed Axios client are installed and configured. Session state uses the browser-managed Better Auth cookie; the frontend does not read or store session tokens. TanStack Query v5 is installed and configured for server state, including current-user memberships.

**Depends on:** 1.
**Code area:** `src/lib/config/public-env.ts`, `src/lib/auth/`, `src/lib/api/`, `src/lib/query/`, and `src/providers/`.
**API operations:** Better Auth session and account operations under `/api/auth`; the custom API client uses `/api/v1` with `withCredentials: true`.
**Architecture decision:** Better Auth, Axios, and TanStack Query are implemented. Keep Better Auth and NestJS clients separate.
**Done when:** implemented. The frontend reads cookie-backed session state without storing tokens and keeps auth and custom API clients separate.
**Verification:** `npm run lint` and `npm run build` are available. Runtime account-switch verification remains part of the incomplete Phase 6 matrix.
* [ ] Design it (spec): `/architect authentication and API client foundation`

### 3. Protected workspace access · implemented

Gate workspace access with the confirmed Better Auth session, email verification, onboarding state, membership response, and active organization. Keep protected content hidden while checks are pending, failing, or being revalidated. Onboarding mode requires a verified session with `onboarded: false`, but does not require membership before the creator flow establishes organization context. The onboarding route now uses this guard.

**Depends on:** 2.
**Code area:** `src/proxy.ts`, `src/features/auth/`, `src/features/workspace-access/`, and `src/app/(workspace)/`.
**API operations:** `GET /api/auth/get-session`; `GET /api/v1/users` for membership data.
**Decision:** Approved in [0001-protected-workspace-access/index.md](../specs/0001-protected-workspace-access/index.md). The Proxy is an early-routing hint; `AccessGuard` validates the session and membership. An onboarded account is expected to own or belong to an organization, so an empty membership response is inconsistent and remains blocked.
**Done when:** implemented. Workspace access requires a verified, onboarded session, a membership, and an active organization matching that membership. The guard blocks loading, error, malformed, empty, and mismatched states.
**Verification:** Direct dashboard access and active-organization guarding were exercised. Phase 6 runtime verification is partial: malformed-response and live membership account-switch cases remain unverified. No test framework is configured.
* [x] Design it (spec): [0001-protected-workspace-access/index.md](../specs/0001-protected-workspace-access/index.md)
* [x] Build it: `/develop protected workspace access`
  * [x] Shared guard, session checks, and foreground revalidation
  * [x] Workspace membership request, validation, and retry states
  * [x] Workspace access integration and onboarding session guard
* Code: `src/features/workspace-access/`, `src/app/(workspace)/`, and `src/features/auth/`

## Journey 1: Create an organization

### 4. Creator onboarding journey · creator flow implemented

Complete the creator path from account creation through email confirmation, organization setup, optional invitations, and arrival at the dashboard. Email confirmation comes before onboarding; dashboard access follows confirmed onboarding completion.

**Depends on:** 2 and 3.
**Code area:** `src/app/(account)/onboarding/`, `src/features/onboarding/`, and the organization operations in `src/features/auth/`.
**API operations:**

1. `POST /api/auth/sign-up/email`
2. `POST /api/auth/sign-in/email`
3. `POST /api/auth/sign-out`
4. `POST /api/auth/send-verification-email`
5. `GET /api/auth/verify-email?token=...`
6. `POST /api/auth/organization/create`
7. `POST /api/auth/organization/set-active`
8. `POST /api/v1/upload/org-logo`
9. `POST /api/auth/organization/invite` for the optional onboarding invite step
10. `GET /api/auth/organization/get-user-invitations` for existing invitations during onboarding
11. `PATCH /api/v1/users/me/complete-onboarding`

**Unresolved contracts:** Organization and membership limits conflict between Phase 1 and the roadmap. The documented invitation body and SDK example also differ on `organizationId`; this implementation uses the documented active-organization flow and does not add an extra ID. Invitation expiry remains backend controlled.
**Implemented:** The wizard creates a workspace with optional logo and brand color, confirms active organization and membership, supports skippable teammate invitations with per-invite errors, completes onboarding, refreshes the session, and routes to `/dashboard`. Pending-invitation discovery/acceptance and invited-member journeys remain separate.
**Verification:** `npm run lint`, TypeScript checking, and `npm run build` pass. The route rendered in a browser with a mocked verified, un-onboarded session. The full API journey and live logo upload, organization creation, invitation, and completion requests have not been verified in this phase.
* [ ] Design it (spec): `/architect creator onboarding journey`

## Journey 2: Join an organization by invitation

### 5. Invited member journey · needs a decision

Let an invitee preview a public invitation, continue through the approved sign in or account creation route, verify email, then accept or reject the invitation. Acceptance sets the active organization, completes onboarding, and proceeds to the dashboard.

**Depends on:** 2, 3, and the account and verification flow in 4.
**Files likely involved:** `src/app/(public)/invite/[invitationId]/page.tsx`, the approved account routes, and `src/features/invitations/`.
**API operations:**

1. `GET /api/v1/invitations/:id` for the public invitation preview
2. `POST /api/auth/sign-in/email` or `POST /api/auth/sign-up/email`
3. `GET /api/auth/verify-email?token=...`
4. `POST /api/auth/organization/accept-invitation`
5. `POST /api/auth/organization/set-active`
6. `POST /api/auth/organization/reject-invitation`
7. `PATCH /api/v1/users/me/complete-onboarding`

**Decision needed:** The sign in and account creation paths remain undecided. Invitation expiry values conflict between project documents. The documented response for a missing public invitation is 404; expired or otherwise invalid invitation behavior must be confirmed rather than inferred.
**Done when:** an unauthenticated visitor can see the public invitation preview, the invitation identifier is retained through authentication and email verification, and an authenticated invitee can accept or reject using the documented operations. After acceptance, active organization context and onboarding completion are confirmed before dashboard access.
**Verification:** Check public preview without a session, documented 404 behavior, authentication continuation, verification, acceptance, rejection, and API failures. Do not show protected organization data before the active session is confirmed.
* [ ] Design it (spec): `/architect invited member journey`

## Journey 3: Manage organization invitations

### 6. Organization invitation management · needs a decision

Support the documented organization invitation actions, including sending an invitation, listing organization invitations, and revoking one. The onboarding invite step remains part of the creator journey; this unit covers the organization management surface.

**Depends on:** 2, 3, and organization creation in 4.
**Files likely involved:** `src/features/invitations/` and an approved protected workspace route. Phase 1 does not specify the route for the management surface.
**API operations:** `POST /api/auth/organization/invite`, `GET /api/v1/invitations`, and `DELETE /api/v1/invitations/:invitationId`.
**Decision needed:** Phase 1 requires `x-org-id` for the custom list and revoke endpoints, while Phase 2 describes active session context and a fallback header. Confirm the backend contract for these endpoints. Do not add the header globally. The role requirements documented for these operations remain as written in Phase 1.
**Done when:** authorized organization administrators can list and revoke invitations, and the documented invitation action can be sent without inventing fields or response behavior. Loading, empty, success, and request failure states are handled.
**Verification:** Exercise list and revoke with the configured backend, verify the documented role constraints and header contract, and confirm the list refreshes after a successful mutation. Do not fabricate status or expiry values.
* [ ] Design it (spec): `/architect organization invitation management`

## Journey 4: Switch organizations

### 7. Membership and organization switching · needs a decision

List the signed in user's organization memberships and switch the Better Auth active organization without showing stale content from the previous organization. The developer selected the Phase 1 NestJS memberships endpoint for this scope.

**Depends on:** 2 and protected workspace access in 3.
**Files likely involved:** `src/features/organization/` and the protected workspace layout or organization switcher component.
**API operations:** `GET /api/v1/users` for memberships; `POST /api/auth/organization/set-active`; `GET /api/auth/get-session` to confirm active context; `GET /api/v1/users/me` for the active organization scoped profile; `GET /api/v1/users/organization/members` for active organization members. The documented alternative `GET /api/auth/organization/list` is not selected for the switcher.
**Decision needed:** Phase 2 describes `GET /api/v1/users` differently and its profile and member response shapes differ from Phase 1. Confirm the backend response contract before integration. Phase 1 also documents endpoint specific `x-org-id` rules for profile and member requests.
**Done when:** selecting an organization blocks the old workspace, updates active context through Better Auth, confirms the new session context, removes or invalidates old organization data, and loads new data under organization scoped query keys. A failed or uncertain switch leaves protected content blocked.
**Verification:** Test switching between two organizations, canceled and failed requests, session refresh failure, membership API failure, and retry. Confirm no prior organization data appears as stale content.
* [ ] Design it (spec): `/architect membership and organization switching`

## Journey 5: Manage branding and media

### 8. Workspace branding and media operations · needs a decision

Support documented branding reads and updates, organization logo changes, and the avatar upload API operation. The developer chose API integration for avatar upload only; do not invent a profile route or UI surface.

**Depends on:** 2, 3, and an organization created in 4.
**Files likely involved:** `src/features/organization/` for workspace branding and logo operations, and a feature owned API module for avatar upload. The UI route for ongoing branding management is not documented and must be approved before adding one.
**API operations:** `PATCH /api/v1/users/organization-branding`; `GET /api/v1/users/organization-branding`; `GET /api/v1/users/org-branding-by-slug/:slug`; `POST /api/auth/organization/update`; `POST /api/v1/upload/org-logo`; and API only `POST /api/v1/upload/avatar`.
**Decision needed:** Phase 1 documents `x-org-id` for `GET /api/v1/users/organization-branding` and either session context or the header for its PATCH operation. Confirm these endpoint specific requirements. The Phase 1 and roadmap invitation expiry and organization limits do not set branding policy. Do not create an undocumented settings URL.
**Done when:** the creator journey can upload an optional logo before organization creation; the documented brand color and logo operations can be called using their exact contracts; the avatar upload API preserves the documented multipart field `avatar`; and no avatar UI is added without an approved surface.
**Verification:** Check multipart requests use the documented `logo` or `avatar` field, test branding reads and updates for the active organization, and confirm the slug endpoint uses the exact documented path parameter. Verify failures without inventing response fields.
* [ ] Design it (spec): `/architect workspace branding and media operations`

## Decisions and blockers to preserve

1. The developer chose email confirmation before onboarding and the NestJS `GET /api/v1/users` membership source for this scope.
2. The current sign-in and sign-up frontend routes are `/sign-in`, `/sign-up`, and `/<orgSlug>/sign-in`. Do not infer additional account or invitation routes.
3. Organization and membership limits, and invitation expiry, conflict between Phase 1 and the roadmap. Do not choose values.
4. The invitation SDK examples and documented request body differ on `organizationId`. Confirm the wire contract.
5. Phase 2 has different meanings or shapes for `GET /api/v1/users`, `GET /api/v1/users/me`, and `GET /api/v1/users/organization/members`. Phase 1 paths and methods remain authoritative for this scope, but backend response contracts need confirmation.
6. `x-org-id` remains endpoint specific. Phase 1 and Phase 2 describe its use differently for some overlapping endpoints.
7. The invitation management route and workspace branding management route are not specified.
8. Email delivery and cookie, CORS, and API base URL settings require a working backend environment. No frontend secret or token storage is in scope.
9. No test framework is installed or configured. Define the test approach before adding one. GA verification still requires `/check verify`, `/test`, `/check review`, and `/document` after building.
10. The confirmed new-user flow is email confirmation, then the guarded `/onboarding` creator wizard. Existing pending-invitation discovery and acceptance are not included in this creator flow.

## Verification strategy

Use the existing `npm run lint` and `npm run build` scripts. The repository has no test script, so do not call `npm test` or add a test dependency without an approved design. Verify each journey against a backend environment with the documented success and failure cases, and keep sensitive session values out of logs. For each completed feature, follow the selected GA workflow: `/check verify`, `/test`, `/check review`, then `/document`.

## Legend

**Needs a decision** means `/architect` should resolve the feature's open design choices before `/develop`. Atomic implementation tasks belong in the resulting design spec, not in this scope. `existing` means the feature predates this workflow. `planned` means it has not been built.
