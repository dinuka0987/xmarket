import { afterEach, describe, it, expect, vi } from 'vitest';
const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));
vi.mock('firebase-admin/app', () => ({
  getApps: () => [{ name: 'xmarket-auth' }],
  initializeApp: vi.fn(),
  cert: vi.fn(),
  applicationDefault: vi.fn(),
}));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken }) }));
import { verifyFirebaseToken } from './firebase.js';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
const identity = () => ({
  uid: 'firebase-test-user',
  email: 'test@gmail.com',
  email_verified: true,
  auth_time: Math.floor(Date.now() / 1000),
  firebase: { sign_in_provider: 'google.com' },
});
describe('Firebase ID token verification', () => {
  it('requires server configuration', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', '');
    await expect(verifyFirebaseToken('token')).rejects.toMatchObject({ status: 503 });
  });
  it('checks authenticity and revocation through Firebase Admin', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', 'test');
    verifyIdToken.mockResolvedValue(identity());
    await expect(verifyFirebaseToken('id-token')).resolves.toMatchObject({
      uid: 'firebase-test-user',
    });
    expect(verifyIdToken).toHaveBeenCalledWith('id-token', true);
  });
  it('rejects invalid signatures', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', 'test');
    verifyIdToken.mockRejectedValue(new Error('Invalid signature'));
    await expect(verifyFirebaseToken('forged')).rejects.toMatchObject({ status: 401 });
  });
  it('rejects stale sign-ins', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', 'test');
    verifyIdToken.mockResolvedValue({ ...identity(), auth_time: 1 });
    await expect(verifyFirebaseToken('stale')).rejects.toMatchObject({ status: 401 });
  });
  it('rejects unsupported identity providers', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', 'test');
    verifyIdToken.mockResolvedValue({ ...identity(), firebase: { sign_in_provider: 'anonymous' } });
    await expect(verifyFirebaseToken('anonymous')).rejects.toMatchObject({ status: 401 });
  });
});
