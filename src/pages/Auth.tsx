import React, { useState } from 'react'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../data/demoData'
import { useApp } from '../state/AppContext'

type Mode = 'signin' | 'signup' | 'forgot'

export function LoginPage() {
  const { signInPassword, signUp, resetPassword, backendMode, toast } = useApp()
  const [mode, setMode] = useState<Mode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const switchMode = (m: Mode) => {
    setMode(m)
    setError('')
    setInfo('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (mode === 'forgot') {
      if (!email.trim()) return setError('Enter your email address first.')
      setBusy(true)
      try {
        await resetPassword(email.trim())
        toast(
          backendMode === 'demo'
            ? 'Demo mode uses the fixed password "scout123" — no email needed.'
            : 'Password reset email sent. Check your inbox.',
        )
        switchMode('signin')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send the reset email.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'signup') {
      if (!fullName.trim()) return setError('Enter your full name.')
      if (password.length < 8) return setError('Password must be at least 8 characters.')
      if (password !== confirm) return setError('Passwords do not match.')
      setBusy(true)
      try {
        const needsConfirm = await signUp(email.trim(), password, fullName)
        if (needsConfirm) {
          switchMode('signin')
          setInfo(
            `Confirmation email sent to ${email.trim()}. Click the link inside to verify, then sign in — your account will wait for Super Admin approval.`,
          )
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Sign-up failed.')
      } finally {
        setBusy(false)
      }
      return
    }

    setBusy(true)
    try {
      await signInPassword(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  const heading =
    mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Sign in to the portal'
  const sub =
    mode === 'signup'
      ? 'New accounts start as Pending — a Super Admin assigns your role and unit.'
      : mode === 'forgot'
        ? 'We will email you a secure reset link.'
        : 'Use your leader account credentials.'

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <div className="brand">
          <div className="crest">A</div>
          <div>
            <strong>Alyabad Scouts</strong>
            <small style={{ display: 'block', opacity: 0.63, fontSize: 10 }}>Leadership Portal</small>
          </div>
        </div>
        <h2>Every member, every duty, every badge — one accountable portal.</h2>
        <p>
          Shaheen, Boy Scouts, and Rover Scouts, managed with role-based access, live attendance
          analytics, and a complete audit trail.
        </p>
        <div className="auth-points" style={{ marginBottom: 'auto' }}>
          <div><i>♙</i> Member registry with auto-generated GR IDs</div>
          <div><i>✓</i> Field-ready duty attendance, even on a phone</div>
          <div><i>✦</i> Rank &amp; badge history with digital ID cards</div>
        </div>
      </div>
      <div className="auth-form-col">
        <div className="auth-card">
          <div className="brand" style={{ padding: 0 }}>
            <div className="crest">A</div>
          </div>
          <h1>{heading}</h1>
          <p>{sub}</p>
          {error && <div className="auth-error">{error}</div>}
          {info && (
            <div className="auth-error" style={{ background: 'var(--sage-soft)', color: 'var(--forest)' }}>
              {info}
            </div>
          )}
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <div className="auth-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  required
                  autoComplete="name"
                  placeholder="e.g. Ahmed Khan"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            )}
            <div className="auth-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@alyabad.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {mode !== 'forgot' && (
              <div className="auth-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}
            {mode === 'signup' && (
              <div className="auth-field">
                <label htmlFor="confirm">Confirm password</label>
                <input
                  id="confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            )}
            <button className="button primary" disabled={busy}>
              {busy ? (
                <span className="spinner" />
              ) : mode === 'signup' ? (
                'Create account'
              ) : mode === 'forgot' ? (
                'Send reset link'
              ) : (
                'Sign in'
              )}
            </button>
          </form>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 11 }}>
            {mode === 'signin' ? (
              <>
                <button className="link-btn" onClick={() => switchMode('signup')}>
                  Create an account
                </button>
                <button className="link-btn" onClick={() => switchMode('forgot')}>
                  Forgot password?
                </button>
              </>
            ) : (
              <button className="link-btn" onClick={() => switchMode('signin')}>
                ← Back to sign in
              </button>
            )}
          </div>
          {backendMode === 'demo' && (
            <div className="auth-note">
              <b>Demo mode</b> — no Supabase project connected yet. Sign in with any account below,
              password <b>{DEMO_PASSWORD}</b>:
              <br />
              {DEMO_ACCOUNTS.map((a) => (
                <span key={a.email}>
                  · <button className="link-btn" onClick={() => { setEmail(a.email); setPassword(DEMO_PASSWORD); switchMode('signin') }}>{a.email}</button> — {a.role}
                  <br />
                </span>
              ))}
              Creating an account simulates the pending-approval flow.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function PendingPage() {
  const { user, signOut } = useApp()
  return (
    <div className="pending-wrap">
      <div className="card pending-card">
        <div className="p-icon">◷</div>
        <h1>Your account is awaiting approval</h1>
        <p>
          You signed in as <b>{user?.email}</b>. A Super Admin must assign your role and unit before
          you can access any module — you will get access on your next sign-in after approval.
        </p>
        <button className="button primary" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  )
}
