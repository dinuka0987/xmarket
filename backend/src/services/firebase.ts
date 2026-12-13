import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AppError } from '../utils/errors.js';

export async function verifyFirebaseToken(idToken: string) {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId)
    throw new AppError(503, 'Sign-in is temporarily unavailable. Please try again later.');
  try {
    const name = 'xmarket-auth';
    const app =
      getApps().find((app) => app.name === name) ??
      initializeApp(
        {
          projectId,
          credential:
            process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY
              ? cert({
                  projectId,
                  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                  privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
                })
              : applicationDefault(),
        },
        name,
      );
    const token = await getAuth(app).verifyIdToken(idToken, true);
    if (!token.email || !['google.com', 'password'].includes(token.firebase.sign_in_provider))
      throw new AppError(401, 'Use Google or email/password sign-in.');
    if (token.auth_time < Date.now() / 1000 - 300)
      throw new AppError(401, 'Please sign in again to start a new session.');
    return token;
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    if (
      [
        'auth/invalid-credential',
        'app/invalid-credential',
        'auth/insufficient-permission',
      ].includes(code)
    )
      throw new AppError(503, 'Sign-in is temporarily unavailable. Please try again later.');
    throw new AppError(
      401,
      'Google or Firebase sign-in could not be verified. Please sign in again.',
    );
  }
}
