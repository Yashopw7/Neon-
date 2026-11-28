/**
 * PropNexa Firestore Security Rules Verification Suite (Dirty Dozen Specification)
 *
 * Designed for execution against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 * Verifies every adversarial payload defined in security_spec.md receives PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  authContext: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcingRule: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Admin Escalation on User Registration',
    collectionPath: '/users/agentA',
    operation: 'create',
    authContext: { uid: 'agentA', email: 'agentA@example.com', email_verified: true },
    payload: { uid: 'agentA', role: 'admin', status: 'active', subscriptionPlan: 'starter', propertyLimit: 5, activePropertyCount: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: "incoming().role == 'agent' enforced on non-admin create",
  },
  {
    id: 2,
    name: 'Property Limit Spoofing via Profile Update',
    collectionPath: '/users/agentA',
    operation: 'update',
    authContext: { uid: 'agentA', email: 'agentA@example.com', email_verified: true },
    payload: { propertyLimit: 100 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'affectedKeys().hasOnly(...) excludes propertyLimit and subscriptionPlan',
  },
  {
    id: 3,
    name: 'Cross-Tenant PII Read',
    collectionPath: '/users/agentA',
    operation: 'get',
    authContext: { uid: 'agentB', email: 'agentB@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'users get requires request.auth.uid == userId || isAdmin()',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection on Property Update',
    collectionPath: '/properties/thane-2bhk-104',
    operation: 'update',
    authContext: { uid: 'agentA', email: 'agentA@example.com', email_verified: true },
    payload: { isFeatured: true, title: 'Updated' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidProperty enforces data.keys().hasOnly(...) and action affectedKeys().hasOnly(...)',
  },
  {
    id: 5,
    name: 'Owner Spoofing on Property Create',
    collectionPath: '/properties/pune-3bhk-999',
    operation: 'create',
    authContext: { uid: 'agentB', email: 'agentB@example.com', email_verified: true },
    payload: { slug: 'pune-3bhk-999', ownerId: 'agentA' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Suspended Agent Property Creation',
    collectionPath: '/properties/mumbai-1bhk-101',
    operation: 'create',
    authContext: { uid: 'suspendedAgent', email: 'sus@example.com', email_verified: true },
    payload: { slug: 'mumbai-1bhk-101', ownerId: 'suspendedAgent' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: "get(/users/$(uid)).data.status == 'active'",
  },
  {
    id: 7,
    name: 'Plan Quota Bypass Without Atomic Count Increment',
    collectionPath: '/properties/extra-flat-6',
    operation: 'create',
    authContext: { uid: 'agentAtLimit', email: 'limit@example.com', email_verified: true },
    payload: { slug: 'extra-flat-6', ownerId: 'agentAtLimit' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'activePropertyCount < propertyLimit && getAfter() atomic increment == +1',
  },
  {
    id: 8,
    name: 'Resurrecting Admin-Removed Property',
    collectionPath: '/properties/removed-listing-1',
    operation: 'update',
    authContext: { uid: 'agentA', email: 'agentA@example.com', email_verified: true },
    payload: { publishStatus: 'published' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: "Terminal lock: existing().publishStatus != 'removed'",
  },
  {
    id: 9,
    name: 'Unverified Admin Email Spoof Attack',
    collectionPath: '/reports/rep-1',
    operation: 'get',
    authContext: { uid: 'spoofUid', email: 'yashshinge907@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 10,
    name: 'Orphaned Inquiry Against Draft/Nonexistent Property',
    collectionPath: '/inquiries/inq-orphan-1',
    operation: 'create',
    authContext: null,
    payload: { propertyId: 'draft-prop-1', agentId: 'agentA', status: 'new' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: "exists(/properties/$(propertyId)) && publishStatus == 'published'",
  },
  {
    id: 11,
    name: 'Unauthorized Listing of Agent Inquiries',
    collectionPath: '/inquiries',
    operation: 'list',
    authContext: { uid: 'agentB', email: 'agentB@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow list requires resource.data.agentId == request.auth.uid || isAdminEmail()',
  },
  {
    id: 12,
    name: 'Path ID Poisoning and Oversized String Payload',
    collectionPath: '/properties/invalid$id%with@symbols',
    operation: 'create',
    authContext: { uid: 'agentA', email: 'agentA@example.com', email_verified: true },
    payload: { title: 'x'.repeat(5000) },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidId(propertyId) regex + title.size() <= 140',
  },
];
