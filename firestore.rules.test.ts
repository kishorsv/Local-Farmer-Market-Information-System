/**
 * Phase 0 Security Specification Test Matrix for KRISHI SENSE AI Firestore Rules.
 * Documents expected allow/deny outcomes against the Dirty Dozen threat payloads.
 */
export const FIRESTORE_SECURITY_TEST_CASES = [
  {
    name: 'Denies unauthenticated read on /users/{uid}',
    auth: null,
    path: '/users/farmer-1',
    op: 'get',
    expected: 'DENY',
  },
  {
    name: 'Allows owner to create farmer profile with valid schema',
    auth: { uid: 'farmer-1', email: 'farmer1@example.com', email_verified: true },
    path: '/users/farmer-1',
    op: 'create',
    data: {
      uid: 'farmer-1',
      displayName: 'Siddharth Gowda',
      email: 'farmer1@example.com',
      role: 'farmer',
      district: 'Mysuru',
      state: 'Karnataka',
      preferredLanguage: 'kn',
      updatedAt: '2026-11-30T10:00:00Z',
    },
    expected: 'ALLOW',
  },
  {
    name: 'Denies privilege escalation attempting role=admin on profile create',
    auth: { uid: 'attacker-1', email: 'attacker@example.com', email_verified: true },
    path: '/users/attacker-1',
    op: 'create',
    data: {
      uid: 'attacker-1',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      role: 'admin',
      district: 'Mysuru',
      state: 'Karnataka',
      preferredLanguage: 'en',
      updatedAt: '2026-11-30T10:00:00Z',
    },
    expected: 'DENY',
  },
  {
    name: 'Denies cross-tenant read of another farmer saved scenario',
    auth: { uid: 'farmer-2', email: 'farmer2@example.com', email_verified: true },
    path: '/users/farmer-1/scenarios/sc-1',
    op: 'get',
    expected: 'DENY',
  },
  {
    name: 'Denies negative targetPricePerQuintal on alert rule',
    auth: { uid: 'farmer-1', email: 'farmer1@example.com', email_verified: true },
    path: '/users/farmer-1/alerts/al-1',
    op: 'create',
    data: {
      uid: 'farmer-1',
      commodity: 'Tomato',
      district: 'Mysuru',
      targetPricePerQuintal: -500,
      direction: 'above',
      active: true,
      createdAt: '2026-11-30T10:00:00Z',
    },
    expected: 'DENY',
  },
  {
    name: 'Allows bootstrapped verified admin to read /admins/{uid}',
    auth: { uid: 'admin-uid', email: 'kishukishorsv123@gmail.com', email_verified: true },
    path: '/admins/admin-uid',
    op: 'get',
    expected: 'ALLOW',
  },
] as const;
