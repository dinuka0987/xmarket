import { describe, expect, it } from 'vitest';
import { firebaseError } from './firebase';

describe('customer sign-in messages', () => {
  it('keeps setup details out of configuration and unknown SDK errors', () => {
    for (const code of [
      'auth/unauthorized-domain',
      'auth/operation-not-allowed',
      'auth/invalid-api-key',
      'auth/internal-error',
      'app/invalid-credential',
    ]) {
      const message = firebaseError({ code, message: 'Configure API_KEY in .env' });
      expect(message).not.toMatch(/Firebase|\.env|API_KEY|Authorized domains|configure/i);
      expect(message.length).toBeGreaterThan(10);
    }
  });
  it('preserves actionable account errors and application validation', () => {
    expect(firebaseError({ code: 'auth/invalid-credential' })).toContain('email or password');
    expect(firebaseError(new Error('An account already exists for this email.'))).toBe(
      'An account already exists for this email.',
    );
  });
});
