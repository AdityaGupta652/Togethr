import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Mail, User } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { TogethrLogo } from '@/components/common/TogethrLogo';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { authService } from '@/services/authService';

type AuthMode = 'register' | 'login' | 'forgot' | 'reset' | 'verify';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register, login } = useAuth();

  const initialMode = (searchParams.get('mode') as AuthMode) || 'register';
  const urlToken = searchParams.get('token') || '';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(urlToken);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const m = searchParams.get('mode') as AuthMode | null;
    const t = searchParams.get('token');
    if (m) setMode(m);
    if (t) setToken(t);
  }, [searchParams]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'register') {
        const res = await register({
          email: email.trim(),
          password,
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
        });
        setSuccessMsg(
          res.emailVerificationSent
            ? 'Account created! Check your inbox for your email verification link.'
            : 'Account created and signed in. Email verification link was generated on the server (configure SMTP in .env for email delivery).',
        );
        setTimeout(() => navigate('/profile'), 900);
      } else if (mode === 'login') {
        await login({ email: email.trim(), password });
        navigate('/profile');
      } else if (mode === 'forgot') {
        const res = await authService.forgotPassword(email.trim());
        setSuccessMsg(
          res.delivered
            ? 'Password reset instructions have been sent to your email.'
            : `${res.message} (Configure SMTP in backend/.env to send email externally.)`,
        );
      } else if (mode === 'reset') {
        await authService.resetPassword(token.trim(), password);
        setSuccessMsg('Password updated. You can now sign in with your new password.');
        setPassword('');
      } else if (mode === 'verify') {
        await authService.verifyEmail(token.trim());
        setSuccessMsg('Email verified successfully!');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D14] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <TogethrLogo size="md" />
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>
        </div>

        <Card padding="lg" className="space-y-5">
          <div>
            <Badge tone="accent" className="mb-2">
              Open Email Authentication
            </Badge>
            <h1 className="text-xl font-extrabold text-white">
              {mode === 'register' && 'Create your TOGETHR account'}
              {mode === 'login' && 'Welcome back'}
              {mode === 'forgot' && 'Recover your account'}
              {mode === 'reset' && 'Set a new password'}
              {mode === 'verify' && 'Verify your email'}
            </h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Register with any valid email provider. Passwords are hashed with bcrypt and protected by JWT + rotating sessions.
            </p>
          </div>

          {(mode === 'register' || mode === 'login') && (
            <div className="grid grid-cols-2 rounded-xl bg-[#0B0D14] p-1">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'register' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'login' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                }`}
              >
                Sign In
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="text-xs font-medium text-[#A1A1AA]">Display Name</span>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
                    <User className="h-4 w-4 text-[#71717A]" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#A1A1AA]">Username</span>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
                    <User className="h-4 w-4 text-[#71717A]" />
                    <input
                      type="text"
                      required
                      pattern="[a-zA-Z0-9_]{3,32}"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="alex_rivera"
                      className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
                    />
                  </div>
                </label>
              </>
            )}

            {(mode === 'register' || mode === 'login' || mode === 'forgot') && (
              <label className="block">
                <span className="text-xs font-medium text-[#A1A1AA]">Email address</span>
                <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
                  <Mail className="h-4 w-4 text-[#71717A]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
                  />
                </div>
              </label>
            )}

            {(mode === 'reset' || mode === 'verify') && (
              <label className="block">
                <span className="text-xs font-medium text-[#A1A1AA]">Verification / Reset Token</span>
                <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
                  <KeyRound className="h-4 w-4 text-[#71717A]" />
                  <input
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste token from email link"
                    className="w-full bg-transparent text-sm font-mono text-white placeholder-[#71717A] focus:outline-none"
                  />
                </div>
              </label>
            )}

            {(mode === 'register' || mode === 'login' || mode === 'reset') && (
              <label className="block">
                <span className="text-xs font-medium text-[#A1A1AA]">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </span>
                <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
                  <Lock className="h-4 w-4 text-[#71717A]" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
                  />
                </div>
              </label>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 p-3 text-xs text-[#86EFAC]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <Button type="submit" fullWidth loading={submitting}>
              {mode === 'register' && 'Create Account'}
              {mode === 'login' && 'Sign In'}
              {mode === 'forgot' && 'Send Reset Link'}
              {mode === 'reset' && 'Reset Password'}
              {mode === 'verify' && 'Verify Email'}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs text-[#A1A1AA]">
            {mode !== 'forgot' ? (
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="hover:text-white transition"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="hover:text-white transition"
              >
                Back to sign in
              </button>
            )}

            {mode !== 'verify' && (
              <button
                type="button"
                onClick={() => switchMode('verify')}
                className="hover:text-white transition"
              >
                Have a verify token?
              </button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
