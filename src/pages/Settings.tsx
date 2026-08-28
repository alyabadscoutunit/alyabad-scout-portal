import React, { useMemo, useState } from 'react'
import { UserModal } from '../components/SmallModals'
import { ConfirmDialog, MiniAvatar, Modal } from '../components/ui'
import { sendReauthOtp, verifyReauthOtp } from '../data/supabaseProvider'
import { roleLabel, unitName } from '../lib/constants'
import type { UserProfile } from '../lib/types'
import { fmtDate } from '../lib/util'
import { useApp } from '../state/AppContext'

const RESET_PHRASE = 'RESET ALL OPERATIONAL DATA'

export function SettingsPage() {
  const { user, data, backendMode, toggleTheme, resetDemo, deleteUser, resetOperationalData, toast } = useApp()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<UserProfile | null>(null)
  const [approveMode, setApproveMode] = useState(false)
  const [deleting, setDeleting] = useState<UserProfile | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [viewingOfficer, setViewingOfficer] = useState<UserProfile | null>(null)

  // protected reset flow state
  const [resetOpen, setResetOpen] = useState(false)
  const [resetStep, setResetStep] = useState<'otp' | 'confirm'>('otp')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [phrase, setPhrase] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState('')

  const pending = useMemo(() => data.users.filter((u) => u.status === 'pending'), [data.users])
  const activeUsers = useMemo(
    () => data.users.filter((u) => u.status !== 'pending').sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.users],
  )

  const isPrimary = Boolean(user?.isPrimary && user.role === 'super_admin')

  const open = (u: UserProfile | null, approve: boolean) => {
    setEditing(u)
    setApproveMode(approve)
    setModalOpen(true)
  }

  const openReset = () => {
    setResetStep(backendMode === 'supabase' ? 'otp' : 'confirm')
    setOtp('')
    setOtpSent(false)
    setPhrase('')
    setResetError('')
    setResetBusy(false)
    setResetOpen(true)
  }

  const sendOtp = async () => {
    if (!user) return
    setResetBusy(true)
    setResetError('')
    try {
      await sendReauthOtp(user.email)
      setOtpSent(true)
      toast(`Verification code sent to ${user.email}.`)
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Could not send the verification code.')
    } finally {
      setResetBusy(false)
    }
  }

  const verifyOtp = async () => {
    if (!user) return
    setResetBusy(true)
    setResetError('')
    try {
      await verifyReauthOtp(user.email, otp.trim())
      setResetStep('confirm')
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Invalid or expired code.')
    } finally {
      setResetBusy(false)
    }
  }

  const executeReset = async () => {
    setResetError('')
    if (phrase !== RESET_PHRASE) {
      setResetError(`Type exactly: ${RESET_PHRASE}`)
      return
    }
    setResetBusy(true)
    try {
      await resetOperationalData(phrase)
      setResetOpen(false)
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Reset failed. Nothing was deleted.')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Super Admin only</p>
          <h1>User access &amp; settings</h1>
          <p>Manage role assignments, invitations, officers, and organization preferences.</p>
        </div>
        <button className="button primary" onClick={() => open(null, false)}>
          ＋ Invite user
        </button>
      </div>

      <div className="grid rank-layout">
        <article className="card rank-card">
          <div className="card-title">
            <div>
              <h3>Access requests</h3>
              <small>Approval required before module access</small>
            </div>
            <span className={`tag ${pending.length ? 'inactive' : 'active'}`}>
              {pending.length ? `${pending.length} pending` : 'All clear'}
            </span>
          </div>
          {pending.map((u) => (
            <div className="session-row" key={u.id}>
              <MiniAvatar name={u.fullName || u.email} />
              <div>
                <b>{u.fullName || u.email}</b>
                <span>
                  {u.email} · {u.authProvider === 'google' ? 'Google sign-in' : 'Email sign-up'}
                </span>
              </div>
              <button className="button gold" style={{ marginLeft: 'auto' }} onClick={() => open(u, true)}>
                Review
              </button>
            </div>
          ))}
          {pending.length === 0 && <div className="empty-state">No accounts waiting for review.</div>}

          <div className="card-title" style={{ marginTop: 22 }}>
            <div>
              <h3>Portal users</h3>
              <small>{activeUsers.length} accounts with assigned roles</small>
            </div>
          </div>
          {activeUsers.map((u) => (
            <div className="session-row" key={u.id}>
              <MiniAvatar name={u.fullName || u.email} />
              <div>
                <b>
                  {u.fullName || u.email}{' '}
                  {u.status === 'disabled' && <span className="tag danger">Disabled</span>}
                  {u.isPrimary && <span className="tag rank">Primary</span>}
                  {u.id === user?.id && <span className="tag active">You</span>}
                </b>
                <span>
                  {roleLabel(u.role)} · {u.email}
                </span>
              </div>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 7 }}>
                <button className="button secondary" onClick={() => open(u, false)}>
                  Manage
                </button>
                {u.id !== user?.id && !u.isPrimary && (
                  <button className="button danger" onClick={() => setDeleting(u)}>
                    Remove
                  </button>
                )}
              </span>
            </div>
          ))}
        </article>

        <article className="card rank-card">
          <div className="card-title">
            <div>
              <h3>Portal preferences</h3>
              <small>Organization-wide defaults</small>
            </div>
          </div>
          <div className="session-row">
            <div>
              <b>Backend</b>
              <span>
                {backendMode === 'supabase'
                  ? 'Connected to Supabase — RLS enforces unit scoping server-side.'
                  : 'Demo mode — data persists in this browser. Add Supabase keys in .env.local to go live.'}
              </span>
            </div>
            <span className={`mode-pill ${backendMode === 'demo' ? 'demo' : ''}`} style={{ marginLeft: 'auto' }}>
              {backendMode === 'supabase' ? '● Supabase' : '● Demo mode'}
            </span>
          </div>
          <div className="session-row">
            <div>
              <b>GR ID policy</b>
              <span>Organization-wide sequence per year (GR-YYYY-NNNN) — IDs are never reused.</span>
            </div>
          </div>
          <div className="session-row">
            <div>
              <b>Appearance</b>
              <span>Theme preference saved in this browser</span>
            </div>
            <button className="button secondary" style={{ marginLeft: 'auto' }} onClick={toggleTheme}>
              Toggle theme
            </button>
          </div>
          {backendMode === 'demo' && (
            <div className="session-row">
              <div>
                <b>Demo data</b>
                <span>Restore the original seed dataset (removes your local changes).</span>
              </div>
              <button className="button secondary" style={{ marginLeft: 'auto' }} onClick={() => setConfirmReset(true)}>
                Reset seed
              </button>
            </div>
          )}

          <div className="card-title" style={{ marginTop: 22 }}>
            <div>
              <h3 style={{ color: 'var(--danger)' }}>Danger zone</h3>
              <small>Protected actions — separate from everyday record management</small>
            </div>
          </div>
          <div className="danger-zone-box">
            <b>Reset operational data</b>
            <p>
              Permanently clears members, groupings, attendance, duties, ranks, badges, certificates,
              activity logs, and all portal users <b>except the primary Super Admin</b>. Schema, RLS
              policies, functions, configuration, and the GR-ID sequence are preserved. Intended for
              clearing test data before going live.
            </p>
            {isPrimary ? (
              <button className="button danger" onClick={openReset}>
                ⚠ Reset Operational Data…
              </button>
            ) : (
              <small style={{ color: 'var(--muted)' }}>
                Only the designated <b>primary Super Admin</b>{' '}
                ({data.users.find((u) => u.isPrimary)?.email ?? 'not configured'}) can perform this action.
              </small>
            )}
          </div>
        </article>
      </div>

      {/* Officers / cabinet directory (spec §10) */}
      <div className="card-title" style={{ margin: '26px 0 12px' }}>
        <div>
          <h3>Officers &amp; cabinet members</h3>
          <small>Full registration details for every portal account — visible to Super Admin only</small>
        </div>
      </div>
      <div className="card table-wrap">
        <table className="members-table">
          <thead>
            <tr>
              <th>Officer</th>
              <th>Father's name</th>
              <th>Role</th>
              <th>Unit</th>
              <th>CNIC</th>
              <th>Phone</th>
              <th>Joining date</th>
              <th>Status</th>
              <th>Document</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="member-name">
                    <MiniAvatar name={u.fullName || u.email} />
                    <div>
                      <b>{u.fullName || '—'}</b>
                      <br />
                      <small style={{ color: 'var(--muted)' }}>{u.email}</small>
                    </div>
                  </div>
                </td>
                <td>{u.fatherName || '—'}</td>
                <td>{roleLabel(u.role)}</td>
                <td>{u.unitId ? unitName(u.unitId) : 'Organization'}</td>
                <td>{u.cnic || '—'}</td>
                <td>{u.phone || '—'}</td>
                <td>{u.joinedDate ? fmtDate(u.joinedDate) : '—'}</td>
                <td>
                  <span className={`tag ${u.status === 'active' ? 'active' : u.status === 'pending' ? 'inactive' : 'danger'}`}>
                    {u.status === 'pending' ? 'Awaiting approval' : u.status === 'active' ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td>
                  {u.document
                    ? <span className="tag active">Uploaded</span>
                    : <span className="tag inactive">Missing</span>}
                </td>
                <td>
                  <button className="button secondary" style={{ padding: '6px 9px', fontSize: 10 }} onClick={() => setViewingOfficer(u)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <UserModal open={modalOpen} onClose={() => setModalOpen(false)} existing={editing} approveMode={approveMode} />

      {/* Officer detail viewer */}
      <Modal
        open={Boolean(viewingOfficer)}
        onClose={() => setViewingOfficer(null)}
        wide
        title={viewingOfficer?.fullName || viewingOfficer?.email || ''}
        subtitle={`${viewingOfficer ? roleLabel(viewingOfficer.role) : ''} · ${viewingOfficer?.unitId ? unitName(viewingOfficer.unitId) : 'Organization-wide'}`}
      >
        {viewingOfficer && (
          <>
            <div className="detail-grid" style={{ borderRadius: 12, overflow: 'hidden' }}>
              <div><small>Email</small><b>{viewingOfficer.email}</b></div>
              <div><small>Father's name</small><b>{viewingOfficer.fatherName || '—'}</b></div>
              <div><small>CNIC</small><b>{viewingOfficer.cnic || '—'}</b></div>
              <div><small>Date of birth</small><b>{viewingOfficer.dob ? fmtDate(viewingOfficer.dob) : '—'}</b></div>
              <div><small>Phone</small><b>{viewingOfficer.phone || '—'}</b></div>
              <div><small>Address</small><b>{viewingOfficer.address || '—'}</b></div>
              <div><small>Joining date</small><b>{viewingOfficer.joinedDate ? fmtDate(viewingOfficer.joinedDate) : '—'}</b></div>
              <div><small>Account</small><b>{viewingOfficer.status} · {viewingOfficer.authProvider}{viewingOfficer.isPrimary ? ' · PRIMARY' : ''}</b></div>
            </div>
            {viewingOfficer.document?.dataUrl && (
              <div className="doc-preview" style={{ margin: '14px 0 0' }}>
                {viewingOfficer.document.type === 'application/pdf' ? (
                  <iframe title="Identity document" src={viewingOfficer.document.dataUrl} />
                ) : (
                  <img src={viewingOfficer.document.dataUrl} alt="Identity document" />
                )}
              </div>
            )}
            <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button className="button secondary" onClick={() => { setViewingOfficer(null); open(viewingOfficer, false) }}>
                ✎ Manage account
              </button>
            </footer>
          </>
        )}
      </Modal>

      {/* Protected operational reset (spec §3) */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="⚠ Reset operational data"
        subtitle="Protected action — primary Super Admin only, with re-authentication."
      >
        <div style={{ display: 'grid', gap: 13 }}>
          <div className="reset-summary">
            <b>Will be deleted:</b> all members, groupings, duty sessions &amp; attendance, rank
            histories, badge awards, custom badges &amp; duty types, certificate events &amp;
            records, activity logs, and every portal user except the primary Super Admin.
            <br />
            <b>Will be preserved:</b> database schema, migrations, RLS policies, functions, storage
            and app configuration, the GR-ID sequence (IDs are never reused), and your primary Super
            Admin account.
          </div>
          {resetError && <div className="form-error" style={{ gridColumn: 'auto' }}>{resetError}</div>}

          {resetStep === 'otp' ? (
            <>
              <p className="confirm-body">
                Step 1 of 2 — verify it's really you. A one-time code will be sent to the primary
                Super Admin email: <b>{user?.email}</b>.
              </p>
              {!otpSent ? (
                <button className="button primary" disabled={resetBusy} onClick={() => void sendOtp()}>
                  {resetBusy ? <span className="spinner" /> : 'Send verification code'}
                </button>
              ) : (
                <>
                  <label style={{ fontSize: 10, fontWeight: 800, color: 'var(--muted)' }}>
                    Enter the 6-digit code from your email
                    <input
                      style={{ width: '100%', marginTop: 5, height: 39, borderRadius: 9, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', padding: '0 10px', letterSpacing: 4, fontWeight: 800 }}
                      value={otp}
                      inputMode="numeric"
                      maxLength={8}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="button secondary" disabled={resetBusy} onClick={() => void sendOtp()}>
                      Resend code
                    </button>
                    <button className="button primary" disabled={resetBusy || otp.trim().length < 6} onClick={() => void verifyOtp()}>
                      {resetBusy ? <span className="spinner" /> : 'Verify & continue'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <p className="confirm-body">
                {backendMode === 'supabase' ? 'Step 2 of 2 — final confirmation. ' : ''}
                Type <b>{RESET_PHRASE}</b> to confirm. This cannot be undone.
              </p>
              <input
                style={{ width: '100%', height: 39, borderRadius: 9, border: '1px solid var(--danger)', background: 'var(--bg)', color: 'var(--ink)', padding: '0 10px', fontWeight: 800 }}
                value={phrase}
                placeholder={RESET_PHRASE}
                onChange={(e) => setPhrase(e.target.value)}
              />
              <button
                className="button danger"
                disabled={resetBusy || phrase !== RESET_PHRASE}
                onClick={() => void executeReset()}
              >
                {resetBusy ? <span className="spinner" /> : 'Permanently reset operational data'}
              </button>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove portal account"
        confirmLabel="Remove account"
        body={
          <>
            Remove <b>{deleting?.fullName || deleting?.email}</b> ({deleting ? roleLabel(deleting.role) : ''})?
            They will lose all portal access. Member records are unaffected.
          </>
        }
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteUser(deleting)
          setDeleting(null)
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Reset demo data"
        confirmLabel="Reset demo data"
        body={<>All local changes will be discarded and the original demo dataset restored. This only affects demo mode in this browser.</>}
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          await resetDemo()
          setConfirmReset(false)
        }}
      />
    </section>
  )
}
