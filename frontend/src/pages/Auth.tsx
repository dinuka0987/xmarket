import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Brand } from '../components/Brand';
import { send } from '../services/api';
import { Button } from '../components/ui/button';
import {
  firebaseConfigured,
  firebaseSignIn,
  firebaseForgotPassword,
  firebaseError,
} from '../services/firebase';
const schema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(12, 'Use at least 12 characters.').max(128),
  name: z.string().optional(),
});
export function Auth() {
  const [params] = useSearchParams();
  const mode = params.get('mode') ?? 'login';
  const registerMode = mode === 'register';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const client = useQueryClient();
  useEffect(() => {
    setError('');
    setMessage('');
  }, [mode]);
  const authSchema =
    firebaseConfigured && !registerMode
      ? schema.extend({ password: z.string().min(1, 'Enter your password.').max(128) })
      : schema;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(authSchema) });
  async function tokenSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const fields = new FormData(e.currentTarget);
      if (mode === 'forgot' && firebaseConfigured) {
        await firebaseForgotPassword(String(fields.get('email')));
        setMessage('If that account exists, a password reset link will arrive in your inbox.');
        return;
      }
      const result = await send<{ message: string }>(
        mode === 'forgot'
          ? '/auth/forgot-password'
          : mode === 'verify'
            ? '/auth/verify-email'
            : '/auth/reset-password',
        {
          email: fields.get('email'),
          password: fields.get('password'),
          token: params.get('token'),
        },
      );
      setMessage(result.message);
    } catch (e) {
      setError(firebaseError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <aside>
        <Link className="brand" to="/">
          <Brand />
        </Link>
        <div>
          <span className="eyebrow">
            <i className="accent-dot" /> A CLEARER MARKET PERSPECTIVE
          </span>
          <h1>
            A world of markets.
            <br />
            A clearer
            <br />
            <em>perspective.</em>
          </h1>
          <p>
            Research companies, follow the markets, and understand your investments. All in one
            workspace.
          </p>
        </div>
        <div className="auth-assurance">
          <ShieldCheck size={18} />
          <small>
            Your research. Your perspective.
            <br />
            Securely connected, always in your control.
          </small>
        </div>
      </aside>
      <main>
        <span className="back-link">Sign in to access your market workspace</span>
        <div className="auth-card">
          <span className="eyebrow">YOUR PERSONAL MARKET WORKSPACE</span>
          <h2>
            {registerMode
              ? 'Create your account'
              : mode === 'forgot'
                ? 'Reset your password'
                : mode === 'verify'
                  ? 'Verify your email'
                  : mode === 'reset'
                    ? 'Choose a new password'
                    : 'Welcome back'}
          </h2>
          <p className="muted">
            {registerMode
              ? 'Start following what matters to you.'
              : 'Stay connected to your financial world.'}
          </p>
          {!['forgot', 'reset', 'verify'].includes(mode) && (
            <>
              {firebaseConfigured && (
                <>
                  <Button
                    className="google-sign-in"
                    variant="outline"
                    disabled={busy || !firebaseConfigured}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      try {
                        const idToken = await firebaseSignIn({ google: true });
                        await send('/auth/firebase', { idToken });
                        client.clear();
                        navigate('/', { replace: true });
                      } catch (e) {
                        setError(firebaseError(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <span aria-hidden="true" className="google-mark">
                      G
                    </span>
                    Continue with Google
                  </Button>
                  <div className="auth-divider">
                    <span>or continue with email</span>
                  </div>
                </>
              )}
            </>
          )}
          {['forgot', 'reset', 'verify'].includes(mode) ? (
            <form onSubmit={tokenSubmit}>
              {mode === 'forgot' && (
                <label>
                  Email address
                  <input name="email" type="email" required />
                </label>
              )}
              {mode === 'reset' && (
                <label>
                  New password
                  <input name="password" type="password" minLength={12} maxLength={128} required />
                </label>
              )}
              <Button disabled={busy}>
                {busy ? 'Processing…' : mode === 'verify' ? 'Verify email' : 'Continue'}
                <ArrowRight size={17} />
              </Button>
            </form>
          ) : (
            <form
              onSubmit={handleSubmit(async (values) => {
                setBusy(true);
                setError('');
                try {
                  if (firebaseConfigured) {
                    const idToken = await firebaseSignIn({ ...values, register: registerMode });
                    await send('/auth/firebase', { idToken });
                  } else {
                    await send('/auth/' + (registerMode ? 'register' : 'login'), values);
                  }
                  client.clear();
                  navigate('/', { replace: true });
                } catch (e) {
                  setError(firebaseError(e));
                } finally {
                  setBusy(false);
                }
              })}
            >
              {registerMode && (
                <label>
                  Full name
                  <input {...register('name')} required minLength={2} autoComplete="name" />
                </label>
              )}
              <label>
                Email address
                <input {...register('email')} autoComplete="email" type="email" />
                {errors.email && <small className="negative">{errors.email.message}</small>}
              </label>
              <label>
                Password
                <input
                  {...register('password')}
                  type="password"
                  autoComplete={registerMode ? 'new-password' : 'current-password'}
                />
                {errors.password && <small className="negative">{errors.password.message}</small>}
              </label>
              {!registerMode && (
                <Link className="text-link" to="/auth?mode=forgot">
                  Forgot password?
                </Link>
              )}
              <Button disabled={busy}>
                {busy ? 'Please wait…' : registerMode ? 'Create account' : 'Sign in'}
                <ArrowRight size={17} />
              </Button>
            </form>
          )}
          {error && (
            <p className="negative" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="positive" role="status">
              {message}
            </p>
          )}
          <p className="auth-switch">
            {registerMode ? 'Already have an account?' : 'New to XMarket?'}{' '}
            <Link to={registerMode ? '/auth' : '/auth?mode=register'}>
              {registerMode ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
