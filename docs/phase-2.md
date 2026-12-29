# Phase 2: Departments & Team Hierarchy — API Documentation

This document describes the API endpoints added in Phase 2 of the TeamOS rebuild.

Phase 2 introduces organizational structure: departments, user profiles (per-org metadata like department assignment and status), supervisor/team relationships, and team reassignment.

---

## 1. Prerequisites

All Phase 2 endpoints require:
1. A valid session cookie (user must be signed in — see Phase 1).
2. An **active organization** set on the session. The frontend must call `organization.setActive()` before making any request to these endpoints.

If no active organization is set, all endpoints return:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "No active organization. Call organization.setActive() first."
}
```

### Org Context Resolution
The backend reads the active org from the session cookie automatically. As a fallback (for API key integrations), it also checks the `x-org-id` request header:
```
x-org-id: org-uuid
```

---

## 2. Role-Based Access Control (RBAC)

Phase 2 endpoints enforce role-based access via the `@Roles()` decorator and the `RolesGuard`. The guard checks the user's role within the **active organization's membership**.

| Endpoint Action | Required Roles |
|-----------------|---------------|
| View members, supervisors, teams | Any authenticated member |
| Create / Update / Delete departments | `owner`, `admin` |
| Update user profiles (assign department, supervisor, status) | `owner`, `admin` |
| Reassign teams | `owner`, `admin` |
| View a specific supervisor's team | `owner`, `admin`, `supervisor` |
| View / Revoke organization invitations | `owner`, `admin` |

If the user's role is insufficient:
```json
{
  "success": false,
  "statusCode": 403,
  "message": "Access denied. Required roles: owner, admin. Your role is member"
}
```

---

## 3. Response Envelope

All Phase 2 endpoints return the same structured envelope as Phase 1:

**Success:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Custom message from the endpoint",
  "data": { ... }
}
```

**Error:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Error description"
}
```

---

## 4. API Catalog

### Group A: User Endpoints (Base: `/api/v1/users`)

#### 1. Get All Profiles (Cross-Org Overview)
Returns the authenticated user's core info and their memberships across **all** organizations.
*   **Method**: `GET`
*   **Path**: `/api/v1/users`
*   **Auth**: Valid session cookie
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "All Profile Retrieved Successfully",
      "data": {
        "id": "user-uuid",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "image": null,
        "emailVerified": true,
        "createdAt": "2026-07-14T19:00:00.000Z",
        "members": [
          {
            "id": "member-uuid",
            "role": "admin",
            "organizationId": "org-uuid-1",
            "organization": {
              "id": "org-uuid-1",
              "name": "Acme Corp",
              "slug": "acme-corp",
              "logo": null
            }
          },
          {
            "id": "member-uuid-2",
            "role": "member",
            "organizationId": "org-uuid-2",
            "organization": {
              "id": "org-uuid-2",
              "name": "Beta Inc",
              "slug": "beta-inc",
              "logo": "https://example.com/logo.png"
            }
          }
        ]
      }
    }
    ```
*   **Use Case**: Org switcher UI, dashboard showing all workspaces.

---

#### 2. Get My Profile (Org-Scoped)
Returns the authenticated user's profile scoped to the **active organization**, including their role and department assignment.
*   **Method**: `GET`
*   **Path**: `/api/v1/users/me`
*   **Auth**: Valid session cookie + active organization
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Profile Retrieved Successfully",
      "data": {
        "id": "user-uuid",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "image": null,
        "emailVerified": true,
        "createdAt": "2026-07-14T19:00:00.000Z",
        "members": [
          {
            "id": "member-uuid",
            "role": "admin",
            "organizationId": "org-uuid",
            "organization": {
              "id": "org-uuid",
              "name": "Acme Corp",
              "slug": "acme-corp",
              "logo": null
            }
          }
        ],
        "activeRole": "admin",
        "profile": {
          "departmentId": "dept-uuid",
          "supervisorId": "supervisor-user-uuid",
          "status": "active",
          "department": {
            "id": "dept-uuid",
            "name": "Engineering"
          }
        }
      }
    }
    ```
*   **Notes**:
    - `activeRole` is the user's role in the currently active organization. `null` if the user is somehow not a member.
    - `profile` is `null` if the user has not been assigned a department/supervisor yet.
*   **Use Case**: Dashboard header, sidebar role badge, profile page.

---

#### 3. List All Members of Organization
Returns all members of the active organization with their roles and profile metadata. Supports filtering.
*   **Method**: `GET`
*   **Path**: `/api/v1/users/organization/members`
*   **Auth**: Valid session cookie + active organization
*   **Query Parameters** (all optional):

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `role` | `string` | Filter by role: `owner`, `admin`, `supervisor`, `member` |
    | `departmentId` | `string` | Filter by department UUID |
    | `status` | `string` | Filter by status: `active`, `inactive`, `onLeave` |

*   **Example**: `GET /api/v1/users/organization/members?role=supervisor&status=active`
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Members retrieved successfully",
      "data": [
        {
          "memberId": "member-uuid",
          "role": "admin",
          "user": {
            "id": "user-uuid",
            "name": "Jane Doe",
            "email": "jane@example.com",
            "image": null
          },
          "profile": {
            "supervisorId": null,
            "status": "active",
            "department": {
              "id": "dept-uuid",
              "name": "Engineering"
            }
          }
        },
        {
          "memberId": "member-uuid-2",
          "role": "member",
          "user": {
            "id": "user-uuid-2",
            "name": "Bob Smith",
            "email": "bob@example.com",
            "image": null
          },
          "profile": null
        }
      ]
    }
    ```
*   **Notes**:
    - `profile` is `null` for members who haven't been assigned a department/supervisor yet.
    - When `departmentId` or `status` filters are set, members without a profile are excluded from results.
*   **Use Case**: Team directory page, member management table with role/department filters.

---

#### 4. List Supervisors with Teams
Returns all supervisors in the organization, along with their department and team members.
*   **Method**: `GET`
*   **Path**: `/api/v1/users/supervisors`
*   **Auth**: Valid session cookie + active organization
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Supervisors retrieved successfully",
      "data": [
        {
          "id": "supervisor-user-uuid",
          "name": "Alice Manager",
          "email": "alice@example.com",
          "image": null,
          "role": "supervisor",
          "department": {
            "id": "dept-uuid",
            "name": "Engineering"
          },
          "team": [
            {
              "id": "user-uuid-1",
              "name": "Bob Smith",
              "email": "bob@example.com",
              "image": null,
              "status": "active",
              "departmentId": "dept-uuid"
            },
            {
              "id": "user-uuid-2",
              "name": "Charlie Brown",
              "email": "charlie@example.com",
              "image": null,
              "status": "onLeave",
              "departmentId": "dept-uuid"
            }
          ],
          "teamSize": 2
        }
      ]
    }
    ```
*   **Notes**:
    - `department` is `null` if the supervisor hasn't been assigned a department.
    - `team` is an empty array `[]` if no members are assigned to this supervisor.
*   **Use Case**: Supervisor overview page, team hierarchy visualization.

---

#### 5. Get Supervisor's Team
Returns the team members assigned to a specific supervisor.
*   **Method**: `GET`
*   **Path**: `/api/v1/users/:id/team`
*   **Auth**: Requires `owner`, `admin`, or `supervisor` role
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | The **user ID** of the supervisor |

*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Team retrieved successfully",
      "data": [
        {
          "id": "user-uuid",
          "name": "Bob Smith",
          "email": "bob@example.com",
          "image": null,
          "status": "active",
          "department": {
            "id": "dept-uuid",
            "name": "Engineering"
          }
        }
      ]
    }
    ```
*   **Error** (supervisor not found):
    ```json
    {
      "success": false,
      "statusCode": 404,
      "message": "Supervisor not found in this organisation"
    }
    ```

---

#### 6. Update User Profile
Assigns or updates a user's department, supervisor, and/or status within the active organization. Creates the profile if it doesn't exist yet (upsert).
*   **Method**: `PUT`
*   **Path**: `/api/v1/users/:id/profile`
*   **Auth**: Requires `owner` or `admin` role
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | The **user ID** of the target member |

*   **Body** (all fields optional):
    ```json
    {
      "departmentId": "dept-uuid",
      "supervisorId": "supervisor-user-uuid",
      "status": "active"
    }
    ```

    | Field | Type | Validation | Description |
    |-------|------|------------|-------------|
    | `departmentId` | `string?` | Must be a valid department ID in the active org | Assigns the user to a department |
    | `supervisorId` | `string?` | Must be a user with `supervisor`, `admin`, or `owner` role in the org | Assigns the user to a supervisor's team |
    | `status` | `string?` | One of: `active`, `inactive`, `onLeave` | Sets the user's status in this org |

*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Profile updated successfully",
      "data": {
        "userId": "user-uuid",
        "organizationId": "org-uuid",
        "departmentId": "dept-uuid",
        "supervisorId": "supervisor-user-uuid",
        "status": "active",
        "user": {
          "id": "user-uuid",
          "name": "Bob Smith",
          "email": "bob@example.com",
          "image": null
        },
        "department": {
          "id": "dept-uuid",
          "name": "Engineering"
        }
      }
    }
    ```
*   **Errors**:
    - `404` — Target user is not a member of the organization
    - `400` — Department ID does not exist in this organization
    - `400` — Supervisor ID does not have a valid role (supervisor/admin/owner)
*   **Use Case**: Admin panel for managing team assignments, onboarding flow for new members.

---

#### 7. Reassign Team
Moves team members from one supervisor to another. Can move the entire team or specific members.
*   **Method**: `PATCH`
*   **Path**: `/api/v1/users/:id/reassign-team`
*   **Auth**: Requires `owner` or `admin` role
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | The **user ID** of the current supervisor |

*   **Body**:
    ```json
    {
      "targetSupervisorId": "new-supervisor-user-uuid",
      "memberIds": ["user-uuid-1", "user-uuid-2"]
    }
    ```

    | Field | Type | Validation | Description |
    |-------|------|------------|-------------|
    | `targetSupervisorId` | `string` | **Required**. Must be a member of the org | The user ID of the new supervisor |
    | `memberIds` | `string[]?` | Optional. Min 1 item if provided | Specific members to move. If omitted, **all** members under the current supervisor are moved |

*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Team reassigned successfully",
      "data": {
        "reassignedCount": 3
      }
    }
    ```
*   **Errors**:
    - `404` — Current supervisor not found in the organization
    - `404` — Target supervisor not found in the organization
    - `400` — No team members found to reassign (nothing matched the criteria)
*   **Use Case**: Supervisor leaving, restructuring teams, rebalancing workloads.

---

### Group B: Department Endpoints (Base: `/api/v1/departments`)

#### 1. Create Department
Creates a new department within the active organization.
*   **Method**: `POST`
*   **Path**: `/api/v1/departments`
*   **Auth**: Requires `owner` or `admin` role
*   **Body**:
    ```json
    {
      "name": "Engineering",
      "description": "Product development team",
      "headId": "user-uuid"
    }
    ```

    | Field | Type | Validation | Description |
    |-------|------|------------|-------------|
    | `name` | `string` | **Required**. Max 100 characters. Must be unique within the org | Department name |
    | `description` | `string?` | Max 500 characters | Description of the department |
    | `headId` | `string?` | Must be a member of the organization | User ID of the department head |

*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 201,
      "message": "Department created successfully!",
      "data": {
        "id": "dept-uuid",
        "name": "Engineering",
        "description": "Product development team",
        "organizationId": "org-uuid",
        "headId": "user-uuid",
        "createdAt": "2026-07-18T10:00:00.000Z",
        "updatedAt": "2026-07-18T10:00:00.000Z",
        "staff": []
      }
    }
    ```
*   **Errors**:
    - `409` — Department name already exists in this organization
    - `400` — Head user is not a member of this organization

---

#### 2. List All Departments
Returns all departments in the active organization with staff counts and head info.
*   **Method**: `GET`
*   **Path**: `/api/v1/departments`
*   **Auth**: Valid session cookie + active organization
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "All departments fetched successfully",
      "data": [
        {
          "id": "dept-uuid",
          "name": "Engineering",
          "description": "Product development team",
          "organizationId": "org-uuid",
          "headId": "user-uuid",
          "createdAt": "2026-07-18T10:00:00.000Z",
          "updatedAt": "2026-07-18T10:00:00.000Z",
          "staff": [
            {
              "userId": "user-uuid-1",
              "status": "active",
              "user": {
                "id": "user-uuid-1",
                "name": "Bob Smith",
                "email": "bob@example.com",
                "image": null
              }
            }
          ],
          "head": {
            "id": "user-uuid",
            "name": "Jane Doe",
            "email": "jane@example.com",
            "image": null
          },
          "staffCount": 3,
          "activeStaffCount": 2
        }
      ]
    }
    ```
*   **Notes**:
    - `head` is `null` if no department head is assigned.
    - `staffCount` includes all statuses. `activeStaffCount` only counts members with `status = "active"`.
    - Results are ordered alphabetically by department name.
*   **Use Case**: Department management page, org chart.

---

#### 3. Get Single Department
Returns a single department with full staff details.
*   **Method**: `GET`
*   **Path**: `/api/v1/departments/:id`
*   **Auth**: Valid session cookie + active organization
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | Department UUID |

*   **Response**: Same shape as a single item in the "List All" response (includes `staff`, `head`, `staffCount`, `activeStaffCount`).
*   **Error**:
    ```json
    {
      "success": false,
      "statusCode": 404,
      "message": "Department not found"
    }
    ```

---

#### 4. Update Department
Updates department name, description, or head.
*   **Method**: `PUT`
*   **Path**: `/api/v1/departments/:id`
*   **Auth**: Requires `owner` or `admin` role
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | Department UUID |

*   **Body** (all fields optional):
    ```json
    {
      "name": "Engineering & Platform",
      "description": "Updated description",
      "headId": "new-head-user-uuid"
    }
    ```
*   **Response**: The updated department object (same shape as Create response, with `staff` included).
*   **Errors**:
    - `404` — Department not found
    - `409` — New name conflicts with an existing department in the org
    - `400` — New head user is not a member of the organization

---

#### 5. Delete Department
Deletes a department. **Cannot delete a department that still has staff assigned.**
*   **Method**: `DELETE`
*   **Path**: `/api/v1/departments/:id`
*   **Auth**: Requires `owner` or `admin` role
*   **URL Params**:

    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `id` | `string` | Department UUID |

*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Department deleted successfully",
      "data": {
        "id": "dept-uuid",
        "name": "Engineering",
        "organizationId": "org-uuid"
      }
    }
    ```
*   **Errors**:
    - `404` — Department not found
    - `400` — Cannot delete department with assigned staff. Reassign them first.

---

### Group C: Invitation Endpoints (Base: `/api/v1/invitations`)

#### 1. List Organization Invitations
Returns all pending invitations for the active organization.
*   **Method**: `GET`
*   **Path**: `/api/v1/invitations`
*   **Auth**: Requires `owner` or `admin` role
*   **Response**:
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Invitations fetched successfully",
      "data": [
        {
          "id": "invitation-uuid",
          "email": "invitee@example.com",
          "status": "pending",
          "organizationId": "org-uuid",
          "role": "member",
          "expiresAt": "2026-07-25T10:00:00.000Z",
          "organizationName": "Acme Corp",
          "organizationSlug": "acme-corp",
          "organizationLogo": null,
          "inviterEmail": "admin@example.com"
        }
      ]
    }
    ```
*   **Errors**:
    - `404` — Organization not found
    - `403` — Access denied (requires `owner` or `admin`)
*   **Use Case**: Members page "Pending Invitations" tab/section.

---

#### 2. Delete / Revoke Invitation
Cancels and deletes a pending invitation within the active organization.
*   **Method**: `DELETE`
*   **Path**: `/api/v1/invitations/:invitationId`
*   **Auth**: Requires `owner` or `admin` role
*   **URL Params**:
    | Parameter | Type | Description |
    |-----------|------|-------------|
    | `invitationId` | `string` | The UUID of the invitation |

*   **Response**:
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
*   **Errors**:
    - `404` — Invitation not found in this organization
    - `403` — Access denied (requires `owner` or `admin`)
*   **Use Case**: Revoke accidental or expired invitation from the members page.

---

## 5. Quick Reference Table

| # | Method | Path | Roles | Description |
|---|--------|------|-------|-------------|
| U1 | `GET` | `/api/v1/users` | Any | Get all profiles (cross-org) |
| U2 | `GET` | `/api/v1/users/me` | Any | Get my profile (org-scoped) |
| U3 | `GET` | `/api/v1/users/organization/members` | Any | List org members (filterable) |
| U4 | `GET` | `/api/v1/users/supervisors` | Any | List supervisors with teams |
| U5 | `GET` | `/api/v1/users/:id/team` | owner, admin, supervisor | Get a supervisor's team |
| U6 | `PUT` | `/api/v1/users/:id/profile` | owner, admin | Update user profile (upsert) |
| U7 | `PATCH` | `/api/v1/users/:id/reassign-team` | owner, admin | Reassign team members |
| D1 | `POST` | `/api/v1/departments` | owner, admin | Create department |
| D2 | `GET` | `/api/v1/departments` | Any | List all departments |
| D3 | `GET` | `/api/v1/departments/:id` | Any | Get single department |
| D4 | `PUT` | `/api/v1/departments/:id` | owner, admin | Update department |
| D5 | `DELETE` | `/api/v1/departments/:id` | owner, admin | Delete department |
| I1 | `GET` | `/api/v1/invitations` | owner, admin | List org pending invitations |
| I2 | `DELETE` | `/api/v1/invitations/:invitationId` | owner, admin | Revoke/delete pending invitation |

---

## 6. Frontend Integration Notes

### Axios Client
Use the same Axios client from Phase 1 with `withCredentials: true`:

```typescript
import { client } from "@/lib/api/client";

// List all members
const { data } = await client.get("/users/organization/members");

// List members filtered by department
const { data } = await client.get("/users/organization/members", {
  params: { departmentId: "dept-uuid", status: "active" },
});

// Create department
const { data } = await client.post("/department", {
  name: "Engineering",
  description: "Product team",
});

// Update user profile (assign to department + supervisor)
const { data } = await client.put(`/users/${userId}/profile`, {
  departmentId: "dept-uuid",
  supervisorId: "supervisor-uuid",
  status: "active",
});

// Reassign entire team
const { data } = await client.patch(`/users/${currentSupervisorId}/reassign-team`, {
  targetSupervisorId: "new-supervisor-uuid",
});

// Reassign specific members
const { data } = await client.patch(`/users/${currentSupervisorId}/reassign-team`, {
  targetSupervisorId: "new-supervisor-uuid",
  memberIds: ["user-1", "user-2"],
});
```

### Important: Set Active Organization First
Before calling any Phase 2 endpoint, the frontend must set the active org:

```typescript
// On dashboard load or org switch
await authClient.organization.setActive({ organizationId: "org-uuid" });

// Now Phase 2 endpoints will work
const { data } = await client.get("/users/me");
```

### Handling Null Profiles
New members who were just invited won't have a `profile` yet (it's created on the first `PUT /users/:id/profile` call). The frontend should handle `profile: null` gracefully:

```typescript
const department = member.profile?.department?.name ?? "Unassigned";
const status = member.profile?.status ?? "Not set";
```
