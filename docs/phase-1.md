# Phase 1: Multi-Tenant Authentication, Organization Setup & Invitations — API Documentation

This document describes the API endpoints, session authentication architecture, and frontend integration patterns established in Phase 1 of TeamOS, including the guided organization creation wizard, email verification, organization branding, teammate invitation lifecycle, and public invitation landing preview.

---

## 1. Authentication Architecture (Cookie-Based Session Management)

### Core Protocol
TeamOS uses **Better Auth**, which is built on secure, cookie-based session management. Unlike token-based authentication (where the frontend handles JWTs and risks XSS by saving them in `localStorage`), session state is stored on the server and verified via a secure cookie.

Per [frontend/AGENTS.md §11](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/frontend/AGENTS.md):
> *Session token in an HttpOnly/Secure/SameSite cookie the frontend never touches directly — anything in localStorage is readable by any script that runs on the page, including a compromised dependency.*

### How Cookies Work Automatically
When a user signs up or signs in, the backend sends a `Set-Cookie` header containing the session token:
- `HttpOnly`: Protects the token from client-side script access (mitigates XSS).
- `Secure`: Ensures the cookie is only transmitted over HTTPS (enabled in production).
- `SameSite=None` with `Partitioned`: Configured in [backend/src/lib/auth.ts](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/backend/src/lib/auth.ts) to support cross-origin cookie sharing securely.

The browser automatically stores this cookie and appends it to all subsequent requests to the backend domain when `withCredentials: true` is configured on HTTP requests.

---

## 2. Frontend Client Integration Setup

To communicate with the backend, the frontend application uses both the **Better Auth Client SDK** and a **Shared Axios Client** for custom NestJS endpoints.

### A. Better Auth Client Initialization
In your Next.js project, initialize the client wrapper with the organization plugin.

```typescript
// frontend/src/lib/auth/auth-client.ts
import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  plugins: [
    organizationClient()
  ]
});
```

To perform actions, import `authClient` directly into your client components or hooks:
```typescript
// Example: Email/password sign-in
await authClient.signIn.email({
  email: "user@example.com",
  password: "securepassword",
});
```

### B. Axios Client Configuration
For custom NestJS endpoints (such as `POST /api/v1/upload/org-logo` or `PATCH /api/v1/users/me/complete-onboarding`), configure Axios to automatically include credentials and active organization headers:

```typescript
// frontend/src/lib/api/client.ts
import axios from "axios";

export const client = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_URL}/api/v1`,
  withCredentials: true, // CRITICAL: This forces the browser to send cookies
  headers: {
    "Content-Type": "application/json",
  },
});
```

---

## 3. Base Paths & Routing Conventions

The backend registers endpoints on two distinct paths:

1. **Authentication & Organization Plugin (Better Auth)**: Exposed at `/api/auth/*` (runs outside the NestJS `/api/v1` prefix).
2. **Business Logic & Custom Features (NestJS)**: Exposed at `/api/v1/*` (runs inside the NestJS global prefix configured in `main.ts`).

---

## 4. The `onboarded` Flag, Branding & Invariants

To provide a seamless onboarding and routing experience, TeamOS tracks whether a user has finished setting up their workspace via a persistent boolean flag and configures workspace branding:

### Data Model & Better Auth Configuration
- Prisma `User` model contains `onboarded Boolean @default(false)` and `emailVerified Boolean @default(false)`.
- Declared as a custom field in [backend/src/lib/auth.ts](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/backend/src/lib/auth.ts):
  ```typescript
  user: {
    additionalFields: {
      onboarded: {
        type: 'boolean',
        defaultValue: false,
      },
    },
  },
  ```
- Because it is configured as an additional field, `onboarded` travels directly on the `user` object in every `authClient.useSession()` response without requiring an extra `/me` query.

### Organization Model & Custom Fields
- Prisma `Organization` model contains optional `brandColor String?`.
- Registered as an additional field on the Better Auth organization plugin in [backend/src/lib/auth.ts](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/backend/src/lib/auth.ts):
  ```typescript
  schema: {
    organization: {
      additionalFields: {
        brandColor: {
          type: 'string',
          optional: true,
          input: true,
        },
      },
    },
  },
  ```
- Setting `input: true` allows `brandColor` to be submitted directly upon workspace creation (`authClient.organization.create({ name, slug, logo, brandColor })`) and returned on organization payloads.

### Organization Limits & Backend Constraints
As defined in [backend/src/lib/auth.ts](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/backend/src/lib/auth.ts):
- `organizationLimit: 2`: A single user can create at most 2 organizations.
- `membershipLimit: 100`: Maximum 100 members per organization.
- `creatorRole: 'owner'`: The user creating an organization is automatically assigned the `owner` role.
- `invitationExpiresIn: 86400`: Invitations expire after 24 hours (1 day).

### Dashboard Routing Guard
In the frontend dashboard layout (`frontend/app/dashboard/layout.tsx`):
- A user is redirected to `/verify-email` if `session.user.emailVerified === false`.
- A user is redirected to `/onboarding` if:
  1. `session.user.onboarded === false`, OR
  2. The user has no organizations (`organizations.length === 0`).
- A user who has `emailVerified === true`, `onboarded === true`, and at least one organization is admitted into the dashboard.

---

## 5. Complete Onboarding & Invitation Flows

TeamOS supports three distinct onboarding journeys:

### Path A: Organization Creator (3-Step Guided Wizard)

```mermaid
sequenceDiagram
    autonumber
    actor User as New User
    participant FE as Frontend (/onboarding)
    participant Nest as NestJS API (/api/v1)
    participant BA as Better Auth (/api/auth)
    participant Cloudinary as Cloudinary CDN

    Note over User,FE: Step 1: Workspace Details, Logo & Brand Color
    User->>FE: Enters Org Name, Slug, Brand Color & selects Logo file
    opt If logo file selected
        FE->>Nest: POST /api/v1/upload/org-logo (FormData: logo)
        Nest->>Cloudinary: Uploads image to team-os/org-logos
        Cloudinary-->>Nest: secure_url
        Nest-->>FE: { success: true, data: { url } }
    end
    FE->>BA: POST /api/auth/organization/create { name, slug, logo: url, brandColor }
    BA-->>FE: Returns new organization object
    FE->>BA: POST /api/auth/organization/set-active { organizationId }
    BA-->>FE: 200 OK (saves active org in session cookie)

    Note over User,FE: Step 2: Team Member Invites (Optional)
    FE->>FE: Renders invite step (1-5 teammates)
    alt User enters teammate emails
        loop For each invitee
            FE->>BA: POST /api/auth/organization/invite { email, role }
            BA-->>FE: Returns invitation record
        end
    else User skips
        FE->>FE: "Skip for now" clicked
    end

    Note over User,FE: Step 3: Complete Onboarding
    User->>FE: Advances to completion screen
    FE->>Nest: PATCH /api/v1/users/me/complete-onboarding
    Nest-->>FE: { success: true, data: { onboarded: true } }
    FE->>User: Redirects to /dashboard
```

1. **Step 1: Workspace Details, Optional Logo & Brand Color**:
   - User inputs Workspace Name and Slug (auto-derived from name, editable).
   - User optionally picks a Brand Color (hex color code, e.g. `#2563EB`).
   - User optionally picks an image file (max 5 MB, JPEG/PNG/GIF/WEBP).
   - If an image is selected, the frontend calls `POST /api/v1/upload/org-logo` with `FormData`. The endpoint uploads the file to Cloudinary and returns `{ url }`. **Note:** This upload requires session authentication but **no** `x-org-id` header since the organization has not been created yet.
   - The frontend calls `authClient.organization.create({ name, slug, logo: url, brandColor })`.
   - The frontend sets the active tenant context via `authClient.organization.setActive({ organizationId })`.
2. **Step 2: Team Member Invites (Optional & Skippable)**:
   - User can specify 1 to 5 teammates with email addresses and roles (`admin`, `supervisor`, `member`).
   - For each invite row, the frontend calls `authClient.organization.inviteMember({ email, role })`. Individual invite errors (e.g. duplicate email) are displayed inline and do not block wizard progression.
   - The user can click "Skip for now" at any time.
3. **Step 3: Finalizing Onboarding**:
   - The frontend calls `PATCH /api/v1/users/me/complete-onboarding`.
   - The user is shown a celebration view and redirected to `/dashboard`.

---

### Path B: Invited Member (Dedicated `/invite/[invitationId]` Route)

```mermaid
sequenceDiagram
    autonumber
    actor Invitee as Invited User
    participant Page as Invite Landing (/invite/[id])
    participant Nest as NestJS API (/api/v1)
    participant BA as Better Auth (/api/auth)

    Invitee->>Page: Visits link from email
    Page->>Nest: GET /api/v1/invitations/:id (PUBLIC)
    Nest-->>Page: { orgName, orgSlug, orgLogo, role, inviterEmail }
    Page->>Invitee: Renders invite preview card

    alt Invitee is unauthenticated
        Invitee->>Page: Clicks "Sign In" or "Create Account"
        Note over Invitee,Page: Completes auth & email verification with invitationId preserved
    end

    Invitee->>Page: Clicks "Accept Invitation"
    Page->>BA: POST /api/auth/organization/accept-invitation { invitationId }
    Page->>BA: POST /api/auth/organization/set-active { organizationId }
    Page->>Nest: PATCH /api/v1/users/me/complete-onboarding
    Nest-->>Page: { onboarded: true }
    Page->>Invitee: Redirects to /dashboard (bypasses /onboarding wizard)
```

1. An existing administrator invites a user via `authClient.organization.inviteMember({ email, role })`.
2. Better Auth triggers `sendInvitationEmail` via mailtrap, delivering a link to `${FRONTEND_URL}/invite/${invitationId}`.
3. The invitee opens `/invite/[invitationId]`. The page calls `GET /api/v1/invitations/:id` (a **public endpoint**) to safely load the organization's name, logo, slug, assigned role, and inviter's email without requiring an active session.
4. If unauthenticated, the user logs in or creates an account and verifies their email, keeping the invitation context intact.
5. The authenticated user clicks "Accept Invitation":
   - Calls `authClient.organization.acceptInvitation({ invitationId })`.
   - Calls `authClient.organization.setActive({ organizationId })`.
   - Calls `PATCH /api/v1/users/me/complete-onboarding` to set `onboarded = true`.
6. The user is redirected directly to `/dashboard` without ever seeing the organization creation wizard.

---

### Path C: Existing Pending Invitations During Onboarding

When a new user signs up directly and arrives on `/onboarding`:
1. The frontend calls `authClient.organization.listUserInvitations()` (`GET /api/auth/organization/get-user-invitations`).
2. If pending invitations exist for the user's email address, a notification badge appears on the `OnboardingHeader` with a "View Invitations" button.
3. Clicking it opens the `InvitationsDialog`.
4. The user can accept a pending invitation directly from the dialog, activating that organization and calling `completeOnboarding`, skipping organization creation entirely.

---

## 6. Custom Roles & Permissions (RBAC)

The organization plugin registers a **4-tier role hierarchy**:

| Role Name | Access Scope |
|---|---|
| `owner` | Full control over organization, billing, members, and all resources. |
| `admin` | Full administrative control except modifying or removing other admins or the owner. |
| `supervisor` | Create tasks and targets, assign work to team members, view department metrics. |
| `member` | Update tasks assigned to themselves. Self service performance summary. No organizational administration. |

---

## 7. API Catalog

### Group A: Better Auth Core Endpoints (Base: `/api/auth`)

Managed directly by Better Auth or triggered via the `authClient` library.

#### 1. Sign Up (Email/Password)
Creates a new user account. Triggers an email verification email when `emailVerification` is active.
* **Method**: `POST`
* **Path**: `/api/auth/sign-up/email`
* **Body**:
  ```json
  {
    "name": "Jane Doe",
    "email": "user@example.com",
    "password": "securepassword123"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.signUp.email({ email, password, name });
  ```
* **Response**: Contains `user` (with `onboarded: false`, `emailVerified: false`) and `session` objects.

#### 2. Sign In (Email/Password)
Authenticates a user and issues the session cookie.
* **Method**: `POST`
* **Path**: `/api/auth/sign-in/email`
* **Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword123"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.signIn.email({ email, password });
  ```
* **Response**: Contains `user` (with `onboarded: boolean`) and `session` objects.

#### 3. Sign Out
Terminates the session and expires the session cookie.
* **Method**: `POST`
* **Path**: `/api/auth/sign-out`
* **SDK Trigger**:
  ```typescript
  await authClient.signOut();
  ```
* **Response**: `200 OK`.

#### 4. Get Session
Retrieves the logged-in user and session details from the cookie.
* **Method**: `GET`
* **Path**: `/api/auth/get-session`
* **SDK Trigger**:
  ```typescript
  const { data: session } = await authClient.useSession();
  ```
* **Response**:
  ```json
  {
    "user": {
      "id": "user-uuid",
      "name": "Jane Doe",
      "email": "user@example.com",
      "emailVerified": true,
      "onboarded": false
    },
    "session": {
      "id": "session-uuid",
      "userId": "user-uuid",
      "activeOrganizationId": "org-uuid"
    }
  }
  ```

#### 5. Verify Email
Verifies a user's email address using a single-use token sent via Resend.
* **Method**: `GET`
* **Path**: `/api/auth/verify-email?token=...`
* **SDK Trigger**:
  ```typescript
  await authClient.verifyEmail({ query: { token } });
  ```
* **Response**:
  ```json
  {
    "status": true,
    "user": {
      "id": "user-uuid",
      "emailVerified": true
    }
  }
  ```

#### 6. Send Verification Email
Resends an email verification link to the specified address or authenticated user.
* **Method**: `POST`
* **Path**: `/api/auth/send-verification-email`
* **Body**:
  ```json
  {
    "email": "user@example.com"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.sendVerificationEmail({ email });
  ```
* **Response**: `200 OK`.

---

### Group B: Better Auth Organization Endpoints (Base: `/api/auth/organization`)

#### 1. Create Organization
Registers a new workspace and designates the creator as `owner`.
* **Method**: `POST`
* **Path**: `/api/auth/organization/create`
* **Body**:
  ```json
  {
    "name": "Acme Corp",
    "slug": "acme-corp",
    "logo": "https://res.cloudinary.com/demo/image/upload/v1/team-os/org-logos/logo_org_123.jpg",
    "brandColor": "#2563EB"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.create({ name, slug, logo, brandColor });
  ```
* **Response**:
  ```json
  {
    "id": "org-uuid",
    "name": "Acme Corp",
    "slug": "acme-corp",
    "logo": "https://res.cloudinary.com/demo/image/upload/v1/team-os/org-logos/logo_org_123.jpg",
    "brandColor": "#2563EB",
    "createdAt": "2026-09-05T19:00:00.000Z"
  }
  ```

#### 2. Set Active Organization
Sets the active organization context for the current session cookie. **Must be called after org creation or invitation acceptance.**
* **Method**: `POST`
* **Path**: `/api/auth/organization/set-active`
* **Body**:
  ```json
  {
    "organizationId": "org-uuid"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.setActive({ organizationId });
  ```
* **Response**: `200 OK`.

#### 3. Send Invitation
Invites a user to join the active organization and triggers an invitation email.
* **Method**: `POST`
* **Path**: `/api/auth/organization/invite`
* **Auth**: `owner`, `admin`, `supervisor` in active organization.
* **Body**:
  ```json
  {
    "email": "teammate@example.com",
    "role": "member"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.inviteMember({ email, role, organizationId });
  ```
* **Response**:
  ```json
  {
    "id": "invite-uuid",
    "organizationId": "org-uuid",
    "email": "teammate@example.com",
    "role": "member",
    "status": "pending",
    "expiresAt": "2026-09-06T19:00:00.000Z",
    "createdAt": "2026-09-05T19:00:00.000Z"
  }
  ```

#### 4. Accept Invitation
Accepts an invitation to join an organization.
* **Method**: `POST`
* **Path**: `/api/auth/organization/accept-invitation`
* **Body**:
  ```json
  {
    "invitationId": "invite-uuid"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.acceptInvitation({ invitationId });
  ```
* **Response**: `200 OK`.

#### 5. List User Organizations
Returns all organizations the authenticated user belongs to.
* **Method**: `GET`
* **Path**: `/api/auth/organization/list`
* **SDK Trigger**:
  ```typescript
  const { data: orgs } = await authClient.organization.list();
  ```
* **Response**: Array of organization objects with role and member metadata.

#### 6. List User Invitations
Retrieves all pending invitations addressed to the logged-in user's email across all organizations. Used during onboarding to present existing invitations.
* **Method**: `GET`
* **Path**: `/api/auth/organization/get-user-invitations`
* **SDK Trigger**:
  ```typescript
  const { data: invitations } = await authClient.organization.listUserInvitations();
  ```
* **Response**:
  ```json
  [
    {
      "id": "invite-uuid",
      "organizationId": "org-uuid",
      "organizationName": "Acme Corp",
      "organizationSlug": "acme-corp",
      "email": "user@example.com",
      "role": "member",
      "status": "pending",
      "expiresAt": "2026-09-18T19:00:00.000Z",
      "createdAt": "2026-09-17T19:00:00.000Z",
      "inviterId": "user-uuid"
    }
  ]
  ```

#### 7. Update Organization
Updates organization metadata (e.g., updating the organization logo post-creation).
* **Method**: `POST`
* **Path**: `/api/auth/organization/update`
* **Auth**: `owner`, `admin`.
* **Body**:
  ```json
  {
    "organizationId": "org-uuid",
    "data": {
      "logo": "https://res.cloudinary.com/demo/image/upload/v1/team-os/org-logos/new_logo.webp"
    }
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.update({
    organizationId: "org-uuid",
    data: { logo: "https://..." }
  });
  ```

#### 8. Reject Invitation
Rejects an issued organization invitation.
* **Method**: `POST`
* **Path**: `/api/auth/organization/reject-invitation`
* **Body**:
  ```json
  {
    "invitationId": "invite-uuid"
  }
  ```
* **SDK Trigger**:
  ```typescript
  await authClient.organization.rejectInvitation({ invitationId });
  ```

---

### Group C: Custom NestJS Core & Branding Endpoints (Base: `/api/v1`)

These endpoints use standard NestJS controllers, are intercepted by `ResponseInterceptor`, and return the standard `{ success, statusCode, message, data }` envelope.

#### 1. Upload Organization Logo
Uploads an organization logo to Cloudinary prior to workspace creation.
* **Method**: `POST`
* **Path**: `/api/v1/upload/org-logo`
* **Auth**: Session cookie required. **No `x-org-id` header or org membership required** (the organization does not exist yet at upload time).
* **Content-Type**: `multipart/form-data`
* **Form Field**: `logo` (File, max 5 MB; allowed MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`).
* **Cloudinary Storage**: Stored under folder `team-os/org-logos` with automatic 400x400 fill transformation.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Success",
    "data": {
      "url": "https://res.cloudinary.com/demo/image/upload/v1725570000/team-os/org-logos/logo_org_1725570000000.webp"
    }
  }
  ```

#### 2. Upload User Avatar
Uploads a user profile photo to Cloudinary.
* **Method**: `POST`
* **Path**: `/api/v1/upload/avatar`
* **Auth**: Session cookie required.
* **Content-Type**: `multipart/form-data`
* **Form Field**: `avatar` (File, max 5 MB).
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Success",
    "data": {
      "url": "https://res.cloudinary.com/demo/image/upload/v1725570000/team-os/avatars/avatar_user_123.webp"
    }
  }
  ```

#### 3. Complete Onboarding
Marks the authenticated user's onboarding as complete (`onboarded = true`).
* **Method**: `PATCH`
* **Path**: `/api/v1/users/me/complete-onboarding`
* **Auth**: Session cookie required. **No `x-org-id` header required.**
* **Body**: None.
* **Behavior**: Idempotent. Updates `User.onboarded = true`. Calling it when already `true` succeeds without side effects.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Onboarding completed",
    "data": {
      "onboarded": true
    }
  }
  ```

#### 4. Get Current User Profile (Active Organization Scoped)
Retrieves the calling user's profile and active organization role, department, and status.
* **Method**: `GET`
* **Path**: `/api/v1/users/me`
* **Auth**: Session cookie + active organization required (via `x-org-id` header or session).
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Profile Retrieved Successfully",
    "data": {
      "id": "user-uuid",
      "name": "Jane Doe",
      "email": "user@example.com",
      "image": null,
      "emailVerified": true,
      "onboarded": true,
      "createdAt": "2026-09-05T19:00:00.000Z",
      "activeRole": "owner",
      "profile": {
        "departmentId": "dept-uuid-1",
        "supervisorId": null,
        "status": "ACTIVE",
        "department": {
          "id": "dept-uuid-1",
          "name": "Executive Management"
        }
      }
    }
  }
  ```

#### 5. Get All User Memberships
Retrieves the calling user's memberships across all organizations (used for tenant switching).
* **Method**: `GET`
* **Path**: `/api/v1/users`
* **Auth**: Session cookie required.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "All Profile Retrieved Successfully",
    "data": {
      "id": "user-uuid",
      "name": "Jane Doe",
      "email": "user@example.com",
      "image": null,
      "emailVerified": true,
      "members": [
        {
          "id": "member-uuid-1",
          "role": "owner",
          "organizationId": "org-uuid-1",
          "organization": {
            "id": "org-uuid-1",
            "name": "Acme Corp",
            "slug": "acme-corp",
            "logo": null
          }
        }
      ]
    }
  }
  ```

#### 6. Update Organization Brand Color
Updates the active organization's primary branding color.
* **Method**: `PATCH`
* **Path**: `/api/v1/users/organization-branding`
* **Auth**: Session cookie + active organization required (`x-org-id` header or session). Required roles: `owner`, `admin`.
* **Body**:
  ```json
  {
    "brandColor": "#2563EB"
  }
  ```
* **Validation**:
  - `brandColor` (optional / nullable): Valid hex color code string matching `^#([0-9A-Fa-f]{8}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$` or `null`.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Organization brand color updated successfully",
    "data": {
      "id": "org-uuid",
      "name": "Acme Corp",
      "slug": "acme-corp",
      "logo": "https://res.cloudinary.com/...",
      "brandColor": "#2563EB"
    }
  }
  ```

#### 7. Get Organization Brand Color
Retrieves the active organization's current branding color.
* **Method**: `GET`
* **Path**: `/api/v1/users/organization-branding`
* **Auth**: Session cookie + active organization required (`x-org-id`).
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Organization brand color retrieved successfully",
    "data": {
      "brandColor": "#2563EB"
    }
  }
  ```

#### 8. Get Organization Brand Color by Slug
Retrieves the branding color using the organization's slug.
* **Method**: `GET`
* **Path**: `/api/v1/users/org-branding-by-slug/:slug`
* **Auth**: Session cookie required.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Organization brand color retrieved successfully",
    "data": {
      "brandColor": "#2563EB"
    }
  }
  ```

#### 9. Get Organization Members
Returns members belonging to the active organization with optional filtering.
* **Method**: `GET`
* **Path**: `/api/v1/users/organization/members`
* **Auth**: Session cookie + `x-org-id`.
* **Query Parameters**:
  - `role` (optional): Filter by role (`owner`, `admin`, `supervisor`, `member`).
  - `departmentId` (optional): Filter by department UUID.
  - `status` (optional): Filter by status (`ACTIVE`, `INACTIVE`, `SUSPENDED`).
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Members retrieved successfully",
    "data": [
      {
        "id": "member-uuid",
        "role": "member",
        "userId": "user-uuid",
        "user": {
          "id": "user-uuid",
          "name": "Alice Smith",
          "email": "alice@example.com",
          "image": null
        },
        "profile": {
          "departmentId": "dept-uuid",
          "status": "ACTIVE"
        }
      }
    ]
  }
  ```

---

### Group D: Custom NestJS Invitation Module (Base: `/api/v1/invitations`)

Defined in [backend/src/modules/invitation/invitation.controller.ts](file:///Users/adebowaleademuyiwa/Documents/Web-dev/Nestjs/Task-Management-system-v2/backend/src/modules/invitation/invitation.controller.ts).

#### 1. List All Invitations for Organization
Retrieves all pending invitations for the active workspace.
* **Method**: `GET`
* **Path**: `/api/v1/invitations`
* **Auth**: Session cookie + `x-org-id`. Required roles: `owner`, `admin`.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Invitations fetched successfully",
    "data": [
      {
        "id": "invite-uuid-1",
        "email": "colleague@example.com",
        "role": "member",
        "status": "pending",
        "expiresAt": "2026-09-18T19:00:00.000Z",
        "organizationId": "org-uuid",
        "organizationName": "Acme Corp",
        "organizationSlug": "acme-corp",
        "organizationLogo": "https://res.cloudinary.com/...",
        "inviterEmail": "admin@example.com"
      }
    ]
  }
  ```

#### 2. Get Public Invitation Details
Public endpoint allowing invited users landing on `/invite/[invitationId]` to view the organization details and assigned role before authenticating.
* **Method**: `GET`
* **Path**: `/api/v1/invitations/:id`
* **Auth**: **`@Public()`** (No cookie or auth headers required).
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Success",
    "data": {
      "id": "invite-uuid-1",
      "email": "colleague@example.com",
      "role": "member",
      "status": "pending",
      "expiresAt": "2026-09-18T19:00:00.000Z",
      "organizationId": "org-uuid",
      "organizationName": "Acme Corp",
      "organizationSlug": "acme-corp",
      "organizationLogo": "https://res.cloudinary.com/...",
      "inviterEmail": "admin@example.com"
    }
  }
  ```
* **Errors**:
  - `404 Not Found`: Invitation not found.

#### 3. Delete / Revoke Organization Invitation
Cancels and removes a pending invitation.
* **Method**: `DELETE`
* **Path**: `/api/v1/invitations/:invitationId`
* **Auth**: Session cookie + `x-org-id`. Required roles: `owner`, `admin`.
* **Response Example (`200 OK`)**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Invitation deleted successfully",
    "data": {
      "success": true
    }
  }
  ```
* **Errors**:
  - `403 Forbidden`: Insufficient role.
  - `404 Not Found`: Invitation not found or belongs to another organization.

---

## 8. Frontend Hooks Reference

The frontend encapsulates these calls in dedicated custom TanStack Query hooks:

```typescript
// frontend/hooks/use-invitation.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getInvitationApi, getAllOrgInvitationApi, deleteOrgInvitationApi } from "@/lib/api/invitation.api";
import { AcceptInvitationApi, SetActiveOrganizationApi } from "@/lib/api/organization.api";
import { CompleteOnboardingApi } from "@/lib/api/auth.api";
import { invitationKeys, authKeys, organizationKeys } from "@/constants/query-keys";

// 1. Fetch public invitation details for landing page
export const useGetInvitation = (invitationId: string) => {
  return useQuery({
    queryKey: invitationKeys.invitation(invitationId),
    queryFn: () => getInvitationApi(invitationId),
    enabled: !!invitationId,
    retry: false,
  });
};

// 2. Fetch all pending invitations for admin/members settings
export const useGetAllOrgInvitations = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: invitationKeys.all,
    queryFn: () => getAllOrgInvitationApi(),
    enabled: options?.enabled ?? true,
  });
};

// 3. Delete / revoke an organization invitation
export const useDeleteOrgInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string }) => {
      await deleteOrgInvitationApi(invitationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
    },
  });
};

// 4. Accept invite, switch active tenant, and mark onboarded
export const useAcceptAndJoin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId, organizationId }: { invitationId: string; organizationId: string }) => {
      await AcceptInvitationApi({ invitationId });
      await SetActiveOrganizationApi({ organizationId });
      await CompleteOnboardingApi();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.session() });
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      queryClient.invalidateQueries({ queryKey: organizationKeys.all });
    },
  });
};
```

```typescript
// frontend/hooks/use-organization.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ListOrganizationsApi,
  ListUserInvitationsApi,
  CreateOrganizationApi,
  AcceptInvitationApi,
  SetActiveOrganizationApi
} from "@/lib/api/organization.api";
import { CompleteOnboardingApi } from "@/lib/api/auth.api";

// Fetch invitations pending for current user across all orgs (onboarding dialog)
export const useListUserInvitations = () => {
  return useQuery({
    queryKey: ["user", "invitations"],
    queryFn: ListUserInvitationsApi,
  });
};

// Create organization during wizard
export const useCreateOrganization = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: CreateOrganizationApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });
};
```

---

## 9. Error Handling Guidelines

All NestJS endpoints return errors formatted by `HttpExceptionFilter`:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "File size must be less than 5MB"
}
```

### Common Status Codes & Failure Scenarios
- `400 Bad Request`:
  - Org logo or avatar exceeds 5MB or has an invalid file type (`image/jpeg`, `image/png`, `image/gif`, `image/webp`).
  - Slug already taken when creating organization.
  - User has already reached the maximum limit of 2 organizations (`organizationLimit`).
  - Brand color is not a valid hex string or matches existing color.
  - Invalid or expired email verification token.
- `401 Unauthorized`: Session cookie missing or expired.
- `403 Forbidden`: User role insufficient for operation (e.g., non-admin attempting to list all invitations or revoke an invitation).
- `404 Not Found`: Invitation ID or Organization not found.
