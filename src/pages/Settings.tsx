import React, { useMemo, useState } from 'react'
import { UserModal } from '../components/SmallModals'
import { ConfirmDialog, MiniAvatar } from '../components/ui'
import { roleLabel } from '../lib/constants'
import type { UserProfile } from '../lib/types'
import { useApp } from '../state/AppContext'

export function SettingsPage() {
  const { user, data, backendMode, toggleTheme, resetDemo, deleteUser } = useApp()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<UserProfile | null>(null)
  const [approveMode, setApproveMode] = useState(false)
  const [deleting, setDeleting] = useState<UserProfile | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const pending = useMemo(() => data.users.filter((u) => u.status === 'pending'), [data.users])
  const activeUsers = useMemo(
    () => data.users.filter((u) => u.status !== 'pending').sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.users],
  )

  const open = (u: UserProfile | null, approve: boolean) => {
    setEditing(u)
    setApproveMode(approve)
    setModalOpen(true)
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Super Admin only</p>
          <h1>User access &amp; settings</h1>
          <p>Manage role assignments, invitations, and organization preferences.</p>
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
          {pending.length === 0 && (
            <div className="empty-state">No accounts waiting for review.</div>
          )}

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
                  {u.id === user?.id && <span className="tag rank">You</span>}
                </b>
                <span>
                  {roleLabel(u.role)} · {u.email}
                </span>
              </div>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 7 }}>
                <button className="button secondary" onClick={() => open(u, false)}>
                  Manage
                </button>
                {u.id !== user?.id && (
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
              <b>Session policy</b>
              <span>
                {backendMode === 'supabase'
                  ? 'Supabase-managed sessions with automatic refresh tokens.'
                  : 'Demo sessions persist in this browser until you sign out.'}
              </span>
            </div>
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
              <button className="button danger" style={{ marginLeft: 'auto' }} onClick={() => setConfirmReset(true)}>
                Reset
              </button>
            </div>
          )}
        </article>
      </div>

      <UserModal open={modalOpen} onClose={() => setModalOpen(false)} existing={editing} approveMode={approveMode} />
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
