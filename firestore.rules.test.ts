/**
 * Security Rules Payload Verification Spec (Dirty Dozen)
 * Verifies every collection rejects unauthenticated, cross-user, shadow-field,
 * unverified, invalid-ID, negative-value, and timestamp-spoofing writes.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  { name: 'unauthenticated_read_write', path: '/users/u1/products/p1', auth: null, expected: 'PERMISSION_DENIED' },
  { name: 'cross_user_read', path: '/users/u1/products', auth: { uid: 'u2', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'cross_user_write', path: '/users/u1/expenses/e1', auth: { uid: 'u2', email_verified: true }, data: { ownerId: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'owner_spoofing', path: '/users/u1/products/p1', auth: { uid: 'u1', email_verified: true }, data: { ownerId: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'shadow_field_injection', path: '/users/u1/products/p1', auth: { uid: 'u1', email_verified: true }, data: { ownerId: 'u1', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'email_unverified_write', path: '/users/u1/sales/s1', auth: { uid: 'u1', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'id_poisoning', path: '/users/u1/products/bad id$!', auth: { uid: 'u1', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'type_poisoning', path: '/users/u1/expenses/e1', auth: { uid: 'u1', email_verified: true }, data: { amount: '1000' }, expected: 'PERMISSION_DENIED' },
  { name: 'negative_quantity', path: '/users/u1/openingStock/o1', auth: { uid: 'u1', email_verified: true }, data: { qty: -5 }, expected: 'PERMISSION_DENIED' },
  { name: 'timestamp_spoofing', path: '/users/u1/sales/s1', auth: { uid: 'u1', email_verified: true }, data: { createdAt: '2020-01-01' }, expected: 'PERMISSION_DENIED' },
  { name: 'immutable_owner_mutation', path: '/users/u1/products/p1', auth: { uid: 'u1', email_verified: true }, data: { ownerId: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'unbounded_bills_array', path: '/users/u1/openingValueProducts/ov1', auth: { uid: 'u1', email_verified: true }, data: { billsCount: 51 }, expected: 'PERMISSION_DENIED' },
];
