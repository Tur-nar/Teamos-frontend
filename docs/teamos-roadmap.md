# TeamOS — Rebuilding TaskManager Pro as a Multi-Tenant SaaS

> **Working name — rename freely.** This is TaskManager Pro's architecture rebuilt on NestJS + Prisma + Better Auth, expanded from a single-organization internal tool into a sellable, multi-tenant product.

> **Stack:** Next.js 16 (App Router) · NestJS · PostgreSQL · Prisma ORM · Redis · Better Auth (Organization plugin) · Socket.io · Shadcn/ui · TanStack React Query v5 · Recharts

---

## What's Actually Changing, and Why

Your existing system (v2.9.0) is a real, iterated-on product — Express + Sequelize, raw JWT, hardcoded to `@msspaceglobal.com`. That last part is the important detail: **it's built for exactly one organization.** Everything else about the rebuild follows from fixing that one constraint.

**The single biggest structural change is multi-tenancy**, not the NestJS/Prisma migration itself. Every table needs an `organizationId`, every query needs to be scoped to it, and onboarding needs to become "create or join an organization" instead of a hardcoded email domain check. Get this wrong at the start and — per every source I checked on this specifically — you carry the technical debt for years and eventually have to migrate production data through it, which is much worse than doing it right from day one.

**What's carrying over essentially as-is** (rebuilt in NestJS/Prisma, same behavior): the 4-role hierarchy, task/sub-task/comment model, target/progress-entry tracking, the performance scoring formula, the complaints system with its 2-hour auto-overlooked timer, and the cron-based notification jobs.

**What's genuinely new**, researched against what 2026's actual enterprise performance/OKR platforms (Lattice, Betterworks, Tability, Profit.co) ship that yours doesn't yet: cascading/aligned OKRs with a visual strategy map, structured 360-degree review cycles with calibration tooling, a recognition/kudos system as the positive counterpart to complaints, an automation rules engine, Slack integration, AI-assisted goal writing and review drafting, multiple task views (Kanban/Calendar, not just a table), task dependencies and attachments, and a proper billing tier structure.

---

## A Note on Employee Data

This product handles performance reviews and disciplinary complaints — genuinely sensitive HR data. Employment law around performance documentation, right-to-access, and retention varies significantly by jurisdiction. This roadmap treats the data with the same security discipline as your Finance Tracker (audit logs, encrypted sensitive fields, right-to-export), but you should get real legal input before this is used for actual disciplinary or termination decisions at a real company — that's a genuine liability question this document can't resolve for you.

---

## Multi-Tenancy via Better Auth's Organization Plugin

Better Auth's official `organization` plugin handles exactly this: organizations, invitations, member roles, and access control, with database migration support included. Rather than hand-rolling an `Organization` model loosely tied to a `UserProfile` (the pattern in your other three roadmaps), this project uses the plugin natively since multi-tenancy is the actual core of the product, not an add-on.

```typescript
// api/src/lib/auth.ts
import { betterAuth } from 'better-auth';
import { organization } from 'better-auth/plugins';
import { prismaAdapter } from 'better-auth/adapters/prisma';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: { enabled: true, requireEmailVerification: true },

  plugins: [
    organization({
      allowUserToCreateOrganization: true,
      organizationLimit: 5,        // orgs a single user can belong to/create
      membershipLimit: 500,        // members per org — raise for enterprise plans
      creatorRole: 'owner',
      invitationExpiresIn: 60 * 60 * 24 * 7,   // 7 days
      sendInvitationEmail: async ({ email, organization, inviter, invitation }) => {
        await emailService.send({
          to: email,
          subject: `Join ${organization.name} on TeamOS`,
          html: renderInviteEmail({ inviterName: inviter.user.name, orgName: organization.name, invitationId: invitation.id }),
        });
      },
      // Custom roles replacing the default owner/admin/member —
      // matches your existing 4-tier hierarchy
      roles: {
        owner: { /* full control, maps from super_admin */ },
        admin: { /* everything except modifying other admins/owner */ },
        supervisor: { /* team-scoped task/target creation, own team visibility */ },
        member: { /* own tasks/targets only — maps from staff */ },
      },
    }),
    twoFactor(),
  ],
});
```

**One deliberate decision:** Better Auth's organization plugin also offers a "Teams" feature (sub-groups within an org) that could tempt you to model Departments on top of it. Don't — Departments in your existing system carry domain-specific fields (a head, completion-rate stats) that don't belong in an auth library's generic team table. Keep `Department` as its own Prisma model scoped by `organizationId`, and leave Better Auth's Teams feature unused. Auth concerns and business domain concerns stay separated, same principle as your backend AGENTS.md's module-boundary rule, just applied one layer down.

---

## Prisma Schema (Core Models)

```prisma
// Better Auth's organization plugin generates: organization, member, invitation, team
// (unused), session, user, account. Do not define these manually — see `npx auth generate`.

model UserProfile {
  id          String   @id @default(uuid())
  userId      String   @unique   // FK → better-auth user.id
  departmentId String?
  supervisorId String?
  status      MemberStatus @default(ACTIVE)
  lastLogin   DateTime?
  createdAt   DateTime @default(now())

  department  Department? @relation(fields: [departmentId], references: [id])

  @@map("user_profiles")
}

enum MemberStatus { ACTIVE  INACTIVE }

model Department {
  id             String   @id @default(uuid())
  organizationId String
  name           String
  description    String?
  headId         String?
  createdAt      DateTime @default(now())

  staff  UserProfile[]
  tasks  Task[]
  targets Target[]

  @@map("departments")
}

model Task {
  id              String       @id @default(uuid())
  organizationId  String
  title           String
  description     String?
  status          TaskStatus   @default(NOT_STARTED)
  priority        Priority     @default(MEDIUM)
  deadline        DateTime
  completedAt     DateTime?
  assignedToId    String
  assignedById    String
  departmentId    String?
  dependsOnTaskId String?      // NEW — task dependencies
  estimatedHours  Float?       // NEW — lightweight time tracking
  actualHours     Float?
  tags            String[]     // NEW
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt

  department   Department?   @relation(fields: [departmentId], references: [id])
  dependsOn    Task?         @relation("TaskDependency", fields: [dependsOnTaskId], references: [id])
  dependents   Task[]        @relation("TaskDependency")
  subtasks     SubTask[]
  comments     TaskComment[]
  attachments  TaskAttachment[]

  @@map("tasks")
}

enum TaskStatus { NOT_STARTED  IN_PROGRESS  COMPLETED  OVERDUE  COMPLETED_LATE }
enum Priority { HIGH  MEDIUM  LOW }

model SubTask {
  id          String  @id @default(uuid())
  taskId      String
  title       String
  isCompleted Boolean @default(false)
  order       Int
  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@map("subtasks")
}

model TaskComment {
  id              String   @id @default(uuid())
  taskId          String
  userId          String
  content         String
  parentCommentId String?
  createdAt       DateTime @default(now())

  task    Task          @relation(fields: [taskId], references: [id], onDelete: Cascade)
  parent  TaskComment?  @relation("Replies", fields: [parentCommentId], references: [id])
  replies TaskComment[] @relation("Replies")

  @@map("task_comments")
}

model TaskAttachment {
  id         String   @id @default(uuid())
  taskId     String
  fileUrl    String
  fileName   String
  fileSize   Int
  uploadedById String
  createdAt  DateTime @default(now())

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  @@map("task_attachments")
}

model Target {
  id             String       @id @default(uuid())
  organizationId String
  title          String
  description    String?
  type           TargetType   // COMPANY | TEAM | INDIVIDUAL — COMPANY is new, enables cascading
  parentTargetId String?      // NEW — links a team/individual target up to its parent objective
  targetValue    Float
  currentValue   Float        @default(0)
  status         TargetStatus @default(ON_TRACK)
  deadline       DateTime
  assignedToId   String?
  createdById    String
  departmentId   String?
  createdAt      DateTime     @default(now())

  parent      Target?  @relation("TargetAlignment", fields: [parentTargetId], references: [id])
  children    Target[] @relation("TargetAlignment")
  entries     TargetEntry[]
  department  Department? @relation(fields: [departmentId], references: [id])

  @@map("targets")
}

enum TargetType { COMPANY  TEAM  INDIVIDUAL }
enum TargetStatus { ON_TRACK  AT_RISK  MISSED  COMPLETED }

model TargetEntry {
  id       String   @id @default(uuid())
  targetId String
  userId   String
  value    Float
  note     String?
  createdAt DateTime @default(now())
  target Target @relation(fields: [targetId], references: [id], onDelete: Cascade)
  @@map("target_entries")
}

model Performance {
  id                 String   @id @default(uuid())
  organizationId     String
  userId             String   @unique
  tasksCompleted     Int      @default(0)
  tasksOnTime        Int      @default(0)
  tasksCompletedLate Int      @default(0)
  tasksLate          Int      @default(0)
  totalTasksAssigned Int      @default(0)
  performanceScore   Float    @default(50)
  rating             String   @default("Average")
  aiSummary          String?  // NEW — natural-language AI-generated insight
  updatedAt          DateTime @updatedAt

  @@map("performance_records")
}

// ─── NEW: Structured Review Cycles & 360 Feedback ────────────────────────────

model ReviewCycle {
  id             String   @id @default(uuid())
  organizationId String
  name           String   // "Q3 2026 Review"
  startDate      DateTime
  endDate        DateTime
  status         ReviewCycleStatus @default(DRAFT)
  template       Json     // question set config: self/manager/peer/upward question lists
  createdAt      DateTime @default(now())

  reviews     PerformanceReview[]
  calibrations CalibrationSession[]

  @@map("review_cycles")
}

enum ReviewCycleStatus { DRAFT  ACTIVE  CALIBRATING  COMPLETED }

model PerformanceReview {
  id            String     @id @default(uuid())
  reviewCycleId String
  revieweeId    String
  reviewerId    String
  type          ReviewType // SELF | MANAGER | PEER | UPWARD
  responses     Json
  status        ReviewSubmissionStatus @default(PENDING)
  submittedAt   DateTime?
  createdAt     DateTime   @default(now())

  cycle ReviewCycle @relation(fields: [reviewCycleId], references: [id], onDelete: Cascade)
  @@map("performance_reviews")
}

enum ReviewType { SELF  MANAGER  PEER  UPWARD }
enum ReviewSubmissionStatus { PENDING  SUBMITTED  OVERDUE }

model CalibrationSession {
  id             String   @id @default(uuid())
  reviewCycleId  String
  departmentId   String?
  facilitatorId  String
  adjustedScores Json     // { userId: { originalScore, calibratedScore, note } }
  status         String   @default("in_progress")
  createdAt      DateTime @default(now())

  cycle ReviewCycle @relation(fields: [reviewCycleId], references: [id], onDelete: Cascade)
  @@map("calibration_sessions")
}

// ─── NEW: Recognition (the positive counterpart to Complaints) ──────────────

model Recognition {
  id             String   @id @default(uuid())
  organizationId String
  fromUserId     String
  toUserId       String
  message        String
  category       String   // "teamwork" | "innovation" | "leadership" | "customer_focus"
  isPublic       Boolean  @default(true)
  createdAt      DateTime @default(now())

  @@map("recognitions")
}

// ─── Complaints (ported as-is from your existing system, + organizationId) ──

model Complaint {
  id             String   @id @default(uuid())
  organizationId String
  title          String
  description    String
  category       String
  priority       String
  status         String   @default("open")   // open|in_review|overlooked|resolved|dismissed
  resolution     String?
  resolvedAt     DateTime?
  userId         String
  resolvedById   String?
  createdAt      DateTime @default(now())

  targets ComplaintTarget[]
  @@map("complaints")
}

model ComplaintTarget {
  id          String @id @default(uuid())
  complaintId String
  userId      String
  complaint Complaint @relation(fields: [complaintId], references: [id], onDelete: Cascade)
  @@unique([complaintId, userId])
  @@map("complaint_targets")
}

// ─── NEW: Automation Rules Engine ────────────────────────────────────────────

model AutomationRule {
  id             String   @id @default(uuid())
  organizationId String
  name           String
  trigger        AutomationTrigger
  condition      Json     // e.g. { field: "priority", equals: "high" }
  action         AutomationAction
  actionConfig   Json     // e.g. { notifyUserId, message } or { webhookUrl }
  isActive       Boolean  @default(true)
  createdAt      DateTime @default(now())

  @@map("automation_rules")
}

enum AutomationTrigger { TASK_ASSIGNED  TASK_OVERDUE  TASK_COMPLETED  TARGET_MISSED  TARGET_AT_RISK }
enum AutomationAction { NOTIFY  REASSIGN  CHANGE_PRIORITY  SLACK_MESSAGE  WEBHOOK }

// ─── NEW: Slack Integration ───────────────────────────────────────────────────

model SlackIntegration {
  id              String   @id @default(uuid())
  organizationId  String   @unique
  slackTeamId     String
  accessToken     String   // encrypted at rest — see Security section
  channelMappings Json     // { taskNotifications: "#tasks", overdueAlerts: "#alerts" }
  createdAt       DateTime @default(now())

  @@map("slack_integrations")
}

// ─── Notifications (ported, + channel expansion) ─────────────────────────────

model Notification {
  id             String   @id @default(uuid())
  organizationId String
  userId         String
  title          String
  message        String
  type           String
  severity       String   @default("info")
  channel        NotifyChannel @default(IN_APP)   // NEW
  isRead         Boolean  @default(false)
  relatedTaskId  String?
  createdAt      DateTime @default(now())

  @@map("notifications")
}

enum NotifyChannel { IN_APP  EMAIL  SLACK }

// ─── NEW: Audit Log, Subscriptions, AI Sessions ──────────────────────────────

model AuditLog {
  id             String   @id @default(uuid())
  organizationId String
  userId         String
  action         String
  targetId       String?
  metadata       Json?
  ipAddress      String?
  createdAt      DateTime @default(now())

  @@map("audit_logs")
}

model Subscription {
  id                String             @id @default(uuid())
  organizationId    String             @unique
  plan              SubscriptionPlan   @default(FREE)
  status            SubscriptionStatus @default(ACTIVE)
  paystackRef        String?
  currentPeriodEnd  DateTime?
  createdAt         DateTime           @default(now())

  @@map("subscriptions")
}

enum SubscriptionPlan { FREE  TEAM  BUSINESS  ENTERPRISE }
enum SubscriptionStatus { ACTIVE  CANCELLED  PAST_DUE }

model AIInsight {
  id             String   @id @default(uuid())
  organizationId String
  type           String   // "goal_suggestion" | "weekly_digest" | "review_draft" | "performance_summary"
  context        Json
  response       String
  createdAt      DateTime @default(now())

  @@map("ai_insights")
}
```

---

## Phase Breakdown

---

## Phase 1 — Foundation: Multi-Tenant Better Auth & Org Onboarding
**Duration: 2 weeks**

Set up the Organization plugin exactly as shown above. Onboarding flow: sign up → create an organization (becomes `owner`) or accept a pending invitation → for a new org, seed default departments and the owner's `UserProfile`. Every subsequent guard/service must filter by the caller's active organization — build a `CurrentOrg` decorator (parallel to `@Session()`) early and use it everywhere, the same way `@CurrentUser()` works in your other projects.

**NestJS learned:** Better Auth's organization plugin end-to-end, a custom decorator for organization-scoping, the discipline of never writing a Prisma query without an `organizationId` filter.

---

## Phase 2 — Departments & Team Hierarchy
**Duration: 1 week**

Direct rebuild of your existing Staff/Department/Supervisor management, scoped per organization: department CRUD, staff registration (now via Better Auth invitations instead of direct creation — an invited user picks their own password), role assignment via Better Auth's custom roles, team reassignment (individual or bulk, same-department constraint preserved from your existing system).

---

## Phase 3 — Task Management Core
**Duration: 2 weeks**

Tasks, sub-tasks, threaded comments — same behavior as your existing system, rebuilt as NestJS modules. New additions: `TaskAttachment` (Multer upload, same pattern as your other projects), `dependsOnTaskId` (a task can't move to `IN_PROGRESS` while its dependency is incomplete — enforce in the service layer), and Socket.io real-time updates so a task's status change reflects instantly for anyone viewing it, replacing your current toast-only feedback loop.

**NestJS learned:** dependency-graph validation logic, the Socket.io gateway pattern from your other projects applied to task events (`task_updated`, `comment_added`).

---

## Phase 4 — Multiple Task Views (Kanban, Calendar, List)
**Duration: 1 week**

Your existing system has only a sortable table. Add a Kanban board (drag between status columns via `@dnd-kit`, same pattern as your Goals Kanban in the Habit Tracker) and a Calendar view (deadline-based, using a library like FullCalendar or `react-big-calendar`) as alternate views over the same task data — a single `useTasks()` query hook feeding three different visual components.

---

## Phase 5 — OKR System with Cascading Alignment
**Duration: 1.5 weeks**

This is the most researched-and-validated addition: 2026's enterprise OKR platforms (Tability, Betterworks, Profit.co) all lead with cascading alignment — a company objective that team and individual targets link up to, with a visual "strategy map" showing how everyone's work ladders up to company priorities. Your existing `Target` model already has `type: individual/team` — this phase adds `COMPANY` as a third type and `parentTargetId` for the alignment chain.

**5.1 — Strategy map endpoint**
```
GET /api/targets/strategy-map   — returns the full alignment tree for a given period,
                                    company objectives with their linked team/individual
                                    targets nested beneath, progress rolled up from children
```

**Frontend:** a tree/org-chart-style visualization — company objective at the top, department targets branching below, individual targets as leaves, color-coded by status (on track/at risk/missed), matching the color-coding convention every researched platform uses.

---

## Phase 6 — Performance Scoring + AI Insights
**Duration: 1 week**

Keep your existing scoring formula exactly as documented (`base 50 + on_time_bonus - overdue_penalty + completion_bonus + late_completion`) — it's a sound, transparent formula and there's no reason to replace working logic. Add one thing: an `AIInsight` generated alongside each recalculation, a 2-3 sentence natural-language summary ("consistently on-time, but overdue rate rose this month on Project X tasks") — the same OpenAI-summarization pattern from your Finance Tracker's weekly review, applied here.

---

## Phase 7 — Structured Review Cycles & 360 Feedback
**Duration: 2 weeks**

The biggest genuinely new capability. Your existing `Performance` model is a continuous auto-score — this phase adds discrete, scheduled review cycles with actual human feedback, the thing every enterprise performance platform in the research treats as core.

**7.1 — Review cycle endpoints**
```
POST /api/review-cycles                    — admin creates a cycle with a question template
POST /api/review-cycles/:id/activate       — opens self/manager/peer/upward reviews for submission
GET  /api/review-cycles/:id/my-reviews     — reviews assigned to the current user to fill out
POST /api/reviews/:id/submit
```

**7.2 — Calibration tool**

Once a cycle's reviews are in, a facilitator (typically an admin/HR lead) runs a calibration session: view raw scores across a department side-by-side, adjust for manager-to-manager rating bias (a documented, real problem — different managers score the same performance differently), and record the calibrated score with a note explaining the adjustment. This is a genuinely complex, valuable feature most competitors in this space charge enterprise-tier pricing for.

---

## Phase 8 — Recognition & Complaints
**Duration: 1 week**

**8.1 — Recognition (new)**
```
POST /api/recognitions   — give kudos to a colleague, public by default (shows on a company feed)
GET  /api/recognitions/feed
```
A lightweight, positive-only system — no approval workflow, no status, just genuine peer recognition. Deliberately simple in contrast to Complaints' heavier workflow.

**8.2 — Complaints (ported as-is)**

Rebuild your existing complaints system exactly as documented — targeted users, the 2-hour auto-overlooked cron timer, status workflow, visibility rules. This is already a well-designed feature; the only change is scoping every query by `organizationId`.

---

## Phase 9 — Automation Rules Engine & Slack Integration
**Duration: 1.5 weeks**

**9.1 — Rule engine**

A simple trigger→condition→action model (schema above). When a `Task` event fires (assigned, overdue, completed), a service checks all `AutomationRule`s for that organization matching the trigger, evaluates the JSON condition, and executes the action — notify, reassign, change priority, post to Slack, or call a webhook. Keep the condition evaluator genuinely simple (field/operator/value matching) — a full rule-scripting language is out of scope for v1.

**9.2 — Slack integration**

OAuth flow to install a Slack app into the customer's workspace, storing the access token encrypted (same KMS-wrapper pattern as your Finance Tracker's sensitive fields), with configurable channel mappings so overdue alerts and task assignments can post to specific channels — directly validated by the research showing this as a table-stakes integration for enterprise adoption.

---

## Phase 10 — Notifications, Real-time & Automated Jobs
**Duration: 1 week**

Rebuild your existing cron jobs (overdue detection, deadline warnings, missed-target detection, performance recalculation) as NestJS `@Cron()` tasks + BullMQ for the actual delivery work, same pattern as your other three projects. Multi-channel delivery: in-app (always) + email (Resend, same as your existing system) + Slack (if integrated) — the `NotifyChannel` enum on `Notification` picks the path per notification type per organization's settings.

---

## Phase 11 — Analytics, Audit Log & Executive Dashboard
**Duration: 1 week**

An executive-only view aggregating across all departments (not just one supervisor's team) — company-wide completion rates, OKR rollup progress, department comparison charts. `AuditLog` writes on every sensitive action (role changes, complaint resolutions, calibration adjustments) — same discipline as your other two roadmaps' finance-adjacent security sections, applied here because performance/HR data deserves the same rigor.

---

## Phase 12 — Billing & Production Hardening
**Duration: 1.5 weeks**

**Tier structure**, reflecting what's gated behind more complex features:

| Feature | Free | Team | Business | Enterprise |
|---|---|---|---|---|
| Users | Up to 10 | Up to 50 | Unlimited | Unlimited |
| Tasks/Targets | ✅ | ✅ | ✅ | ✅ |
| Kanban/Calendar views | ✅ | ✅ | ✅ | ✅ |
| Cascading OKRs | — | ✅ | ✅ | ✅ |
| Structured review cycles | — | — | ✅ | ✅ |
| Calibration tool | — | — | ✅ | ✅ |
| Automation rules | — | Limited (3 rules) | ✅ | ✅ |
| Slack integration | — | — | ✅ | ✅ |
| AI insights | — | — | ✅ | ✅ |
| SSO/SAML | — | — | — | ✅ |
| Audit log export | — | — | ✅ | ✅ |

Paystack for African customers, with the door open to add Stripe alongside it once you have non-Nigerian enterprise deals — this product's market isn't inherently regional the way the Community Savings Platform is, so don't over-commit to one processor long-term.

---

## Phased Timeline

| Phase | Focus | Duration |
|---|---|---|
| 1 | Multi-tenant Better Auth + org onboarding | 2 weeks |
| 2 | Departments + team hierarchy | 1 week |
| 3 | Task management core | 2 weeks |
| 4 | Kanban + Calendar views | 1 week |
| 5 | Cascading OKR system | 1.5 weeks |
| 6 | Performance scoring + AI insights | 1 week |
| 7 | Review cycles + 360 feedback + calibration | 2 weeks |
| 8 | Recognition + complaints | 1 week |
| 9 | Automation engine + Slack | 1.5 weeks |
| 10 | Notifications + real-time | 1 week |
| 11 | Analytics + audit log + exec dashboard | 1 week |
| 12 | Billing + production hardening | 1.5 weeks |

**Total: ~17 weeks.** This is the largest of your four roadmaps, honestly — you're not building from zero, but you are rebuilding a real production system's data model onto a new auth paradigm (multi-tenancy) while adding genuinely enterprise-grade capabilities (360 reviews, calibration, automation) that the original never had. Don't compress this estimate to match a smaller project; the existing system's own changelog shows it took real iteration to get right the first time, without multi-tenancy in scope at all.

---

## First Step Tomorrow

```bash
# Backend
nest new api --package-manager npm
cd api
npm install better-auth @thallesp/nestjs-better-auth
npm install @prisma/client prisma
npx prisma init
# → paste the schema above, then:
npx auth generate   # adds organization, member, invitation tables
npx prisma migrate dev --name init

# Set up the organization plugin in lib/auth.ts exactly as shown above —
# get org creation + invitation working end-to-end before writing a single
# Task or Target endpoint. Every other model in this schema depends on
# organizationId being reliably available from the session.
```

Migrate your existing seed data's *shape* (departments, the super-admin-equivalent owner account) conceptually, not literally — this is a fresh multi-tenant database, not a migration of Msspaceglobal's actual production data, unless a real data-migration phase gets added separately once the new schema is proven.
