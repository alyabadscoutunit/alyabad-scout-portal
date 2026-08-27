import React, { useMemo, useState } from 'react'
import { GroupModal } from '../components/SmallModals'
import { ConfirmDialog, MiniAvatar, Modal } from '../components/ui'
import { UNITS, unitById, unitName } from '../lib/constants'
import type { Grouping, Member } from '../lib/types'
import { useApp } from '../state/AppContext'

export function GroupingsPage() {
  const { data, scopeUnit, updateMember, deleteGrouping } = useApp()
  const [unitFilter, setUnitFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Grouping | null>(null)
  const [deleting, setDeleting] = useState<Grouping | null>(null)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveMemberId, setMoveMemberId] = useState('')
  const [moveTargetId, setMoveTargetId] = useState('')
  const [moveBusy, setMoveBusy] = useState(false)

  const isShaheenOnly = scopeUnit === 'shaheen'
  const list = useMemo(
    () =>
      data.groupings
        .filter((g) => (!scopeUnit || g.unitId === scopeUnit) && (unitFilter === 'all' || g.unitId === unitFilter))
        .sort((a, b) => a.unitId.localeCompare(b.unitId) || a.name.localeCompare(b.name)),
    [data.groupings, scopeUnit, unitFilter],
  )

  const membersIn = (g: Grouping): Member[] =>
    data.members.filter((m) => m.groupingId === g.id && m.status === 'Active')

  const movableMembers = useMemo(
    () =>
      data.members
        .filter((m) => !scopeUnit || m.unitId === scopeUnit)
        .filter((m) => m.status === 'Active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.members, scopeUnit],
  )
  const moveMember = data.members.find((m) => m.id === moveMemberId)
  const moveTargets = moveMember
    ? data.groupings.filter((g) => g.unitId === moveMember.unitId && g.id !== moveMember.groupingId)
    : []

  const doMove = async () => {
    if (!moveMember || !moveTargetId) return
    setMoveBusy(true)
    try {
      const target = data.groupings.find((g) => g.id === moveTargetId)
      await updateMember(
        { ...moveMember, groupingId: moveTargetId },
        `Moved to ${target?.name} ${unitById(moveMember.unitId)?.groupingLabel}`,
      )
      setMoveOpen(false)
    } catch {
      /* toasted */
    } finally {
      setMoveBusy(false)
    }
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Structure &amp; leadership</p>
          <h1>{isShaheenOnly ? 'Parwaaz' : 'Groupings'}</h1>
          <p>Keep members and leaders organized within each scout unit.</p>
        </div>
        <button className="button primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
          ＋ Create grouping
        </button>
      </div>

      <div className="toolbar">
        <select
          className="filter"
          value={scopeUnit ?? unitFilter}
          disabled={Boolean(scopeUnit)}
          onChange={(e) => setUnitFilter(e.target.value)}
        >
          <option value="all">All units</option>
          {UNITS.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <button
          className="button secondary"
          onClick={() => { setMoveMemberId(movableMembers[0]?.id ?? ''); setMoveTargetId(''); setMoveOpen(true) }}
        >
          ⇅ Move members
        </button>
      </div>

      <div className="grid grouping-grid">
        {list.length === 0 && <div className="card empty-state">No groupings yet — create the first one.</div>}
        {list.map((g) => {
          const unit = unitById(g.unitId)
          const leader = data.members.find((m) => m.id === g.leaderMemberId)
          const count = membersIn(g).length
          return (
            <article className="card grouping" key={g.id}>
              <h3>{g.name} {unit?.groupingLabel}</h3>
              <p>{unit?.name} · {unit?.groupingLabel}</p>
              <div className="leader">
                <MiniAvatar name={leader?.fullName ?? '—'} photo={leader?.photoDataUrl} size={25} />
                <span>
                  Leader
                  <br />
                  <b>{leader?.fullName ?? 'Not assigned'}</b>
                </span>
              </div>
              <footer>
                <span>{count} active member{count === 1 ? '' : 's'}</span>
                <span style={{ display: 'flex', gap: 10 }}>
                  <button className="link-btn" onClick={() => { setEditing(g); setModalOpen(true) }}>Edit</button>
                  <button className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => setDeleting(g)}>Delete</button>
                </span>
              </footer>
            </article>
          )
        })}
      </div>

      <GroupModal open={modalOpen} onClose={() => setModalOpen(false)} existing={editing} />

      <Modal
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Move a member"
        subtitle="Members can move between groupings within the same unit."
        onSubmit={(e) => { e.preventDefault(); void doMove() }}
        footer={
          <>
            <button type="button" className="button secondary" onClick={() => setMoveOpen(false)}>Cancel</button>
            <button className="button primary" disabled={!moveTargetId || moveBusy}>
              {moveBusy ? <span className="spinner" /> : 'Move member'}
            </button>
          </>
        }
      >
        <div className="form-grid">
          <label>
            Member
            <select value={moveMemberId} onChange={(e) => { setMoveMemberId(e.target.value); setMoveTargetId('') }}>
              {movableMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} · {unitName(m.unitId)} · {data.groupings.find((g) => g.id === m.groupingId)?.name ?? 'Unassigned'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Move to
            <select value={moveTargetId} onChange={(e) => setMoveTargetId(e.target.value)}>
              <option value="">Select grouping…</option>
              {moveTargets.map((g) => (
                <option key={g.id} value={g.id}>{g.name} {unitById(g.unitId)?.groupingLabel}</option>
              ))}
            </select>
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete grouping"
        body={
          <>
            Delete <b>{deleting?.name} {unitById(deleting?.unitId ?? 'boy')?.groupingLabel}</b>? Its{' '}
            {deleting ? membersIn(deleting).length : 0} member(s) will become unassigned — their records are kept.
          </>
        }
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteGrouping(deleting)
          setDeleting(null)
        }}
      />
    </section>
  )
}
