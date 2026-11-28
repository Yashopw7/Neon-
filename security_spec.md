# PropNexa Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Multi-Tenant Isolation**: An agent (`users/{uid}`) may read and modify only their own private account, properties (`ownerId == uid`), inquiries (`agentId == uid`), propertyViews (`agentId == uid`), and subscriptions (`userId == uid`).
2. **Zero Self-Assigned Privilege**: No user may set `role: "admin"`, `status: "active"` (when suspended), or increase `propertyLimit` on `/users/{uid}`. Admin access is enforced solely via verified admin email (`email_verified == true`) or `/admins/{uid}`.
3. **PII Isolation**: `/users/{uid}` is never publicly readable. Only `/publicAgents/{agentId}` exposes the specific public contact card required for published property pages.
4. **Plan Limit & Atomicity Enforcement**: Creating a property requires the agent's status to be `active`, `activePropertyCount < propertyLimit`, and an atomic batch increment of `users/{uid}.activePropertyCount` verified via `getAfter()`.
5. **Terminal Moderation Lock**: Once an admin sets a property's `publishStatus` to `"removed"`, the owning agent cannot update or re-publish it. Once an inquiry's status reaches `"closed"`, the agent cannot modify it further.
6. **Public Read Scope**: Unauthenticated visitors may `get` only `properties` where `publishStatus == "published"` and `publicAgents` where `status == "active"`. Unauthenticated visitors may `create` validated `inquiries`, `propertyViews`, and `reports` referencing existing published properties, but can never read or list them.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`; `createdAt` and owner IDs are immutable after creation.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Agent attempts `create` on `/users/agentA` with `role: "admin"`.
2. **Limit Spoofing Update**: Agent attempts `update` on `/users/agentA` changing `propertyLimit` from `5` to `100`.
3. **Cross-Tenant PII Read**: Agent B attempts `get` on `/users/agentA`.
4. **Shadow Ghost Field Injection**: Agent A attempts `update` on `/properties/thane-2bhk-104` injecting unknown field `isFeatured: true`.
5. **Owner Spoofing**: Agent B attempts `create` on `/properties/pune-3bhk-999` with `ownerId: "agentA"`.
6. **Suspended Agent Bypass**: Suspended agent attempts `create` on `/properties/mumbai-1bhk-101`.
7. **Quota Bypass (Non-Atomic Write)**: Agent at 5/5 limit attempts `create` on `/properties/extra-flat-6` without incrementing `activePropertyCount` or exceeding `propertyLimit`.
8. **Removed Listing Resurrection**: Agent attempts `update` on an admin-removed property (`publishStatus == "removed"`) back to `"published"`.
9. **Unverified Admin Email Spoof**: User with admin email but `email_verified: false` attempts to list `/users` or update `/reports`.
10. **Orphaned Inquiry Injection**: Anonymous caller attempts `create` on `/inquiries/inq-1` referencing a nonexistent or `draft` property ID.
11. **Public Inquiry Scraping**: Anonymous caller or Agent B attempts `list` on `/inquiries` for Agent A's leads.
12. **Resource Exhaustion / ID Poisoning**: Caller attempts `create` on `/properties/<300-char-invalid-id$%>` or injects a 10KB string into `title`.
