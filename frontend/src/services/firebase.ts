const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const firebaseConfigured = Object.values(config).every(Boolean);
async function firebase() {
  if (!firebaseConfigured) throw new Error('Google sign-in is temporarily unavailable.');
  const [app, sdk] = await Promise.all([import('@firebase/app'), import('@firebase/auth')]);
  const auth = sdk.getAuth(app.getApps()[0] ?? app.initializeApp(config));
  await sdk.setPersistence(auth, sdk.inMemoryPersistence);
  return { auth, sdk };
}
export async function firebaseSignIn(options: {
  google?: boolean;
  register?: boolean;
  email?: string;
  password?: string;
  name?: string;
}) {
  const { auth, sdk } = await firebase();
  try {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = options.google
      ? await sdk.signInWithPopup(auth, provider)
      : options.register
        ? await sdk.createUserWithEmailAndPassword(auth, options.email!, options.password!)
        : await sdk.signInWithEmailAndPassword(auth, options.email!, options.password!);
    if (options.register) {
      if (options.name) await sdk.updateProfile(credential.user, { displayName: options.name });
      await sdk.sendEmailVerification(credential.user);
    }
    return await credential.user.getIdToken(true);
  } finally {
    await sdk.signOut(auth);
  }
}
export async function firebaseForgotPassword(email: string) {
  const { auth, sdk } = await firebase();
  await sdk.sendPasswordResetEmail(auth, email);
}
export function firebaseError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const messages: Record<string, string> = {
    'auth/popup-closed-by-user': 'Sign-in was cancelled. Try again when ready.',
    'auth/popup-blocked': 'Allow popups for this site, then try Google sign-in again.',
    'auth/unauthorized-domain':
      'Sign-in is unavailable at this address. Please use the official XMarket website.',
    'auth/operation-not-allowed':
      'This sign-in method is temporarily unavailable. Please try again later.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'This email already has an account. Please sign in.',
    'auth/account-exists-with-different-credential':
      'Sign in using your existing account method first.',
    'auth/network-request-failed':
      'Unable to connect. Check your internet connection and try again.',
    'auth/invalid-api-key': 'Sign-in is temporarily unavailable. Please try again later.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/user-disabled': 'This account is currently unavailable.',
    'auth/weak-password': 'Choose a stronger password with at least 12 characters.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/expired-action-code': 'This link has expired. Please request a new one.',
    'auth/invalid-action-code': 'This link is no longer valid. Please request a new one.',
  };
  return (
    messages[code] ??
    (code.startsWith('auth/') || code.startsWith('app/')
      ? 'Sign-in could not be completed. Please try again.'
      : error instanceof Error
        ? error.message
        : 'Sign-in failed. Please try again.')
  );
}
