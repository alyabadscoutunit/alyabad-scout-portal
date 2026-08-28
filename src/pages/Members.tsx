import React, { useMemo, useState } from 'react'
import { MemberModal } from '../components/MemberModal'
import { ConfirmDialog, MiniAvatar, Modal } from '../components/ui'
import { can, UNITS, unitById, unitName } from '../lib/constants'
import { exportReport, type ExportFormat } from '../lib/exporters'
import { isArchived, memberPctMap, scopeData } from '../lib/stats'
import type { Member } from '../lib/types'
import { currentRank, fmtDate } from '../lib/util'
import { useApp } from '../state/AppContext'

const PAGE_SIZE = 10

export function MembersPage() {
  const { user, data, scopeUnit, navigate, deleteMember, archiveMember, restoreMember, toast } = useApp()
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Member | null>(null)
  const [deleting, setDeleting] = useState<Member | null>(null)
  const [archiving, setArchiving] = useState<Member | null>(null)
  const [archiveReason, setArchiveReason] = useState('')
  const [archiveBusy, setArchiveBusy] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const isSuperAdmin = user ? can(user.role, 'delete_permanent') : false
  const pctMap = useMemo(() => memberPctMap(scopeData(data, null)), [data])

  const groupings = useMemo(() => {
    const unit = scopeUnit ?? (unitFilter !== 'all' ? unitFilter : null)
    return data.groupings.filter((g) => !g.archivedAt && (!unit || g.unitId === unit))
  }, [data.groupings, scopeUnit, unitFilter])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return data.members
      .filter((m) => (showArchived ? isArchived(m) : !isArchived(m)))
      .filter((m) => !scopeUnit || m.unitId === scopeUnit)
      .filter((m) => unitFilter === 'all' || m.unitId === unitFilter)
      .filter((m) => groupFilter === 'all' || m.groupingId === groupFilter)
      .filter((m) => statusFilter === 'all' || m.status === statusFilter)
      .filter(
        (m) =>
          !q ||
          [m.fullName, m.grId, m.fatherName, currentRank(m), m.cnic, m.email]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [data.members, query, unitFilter, groupFilter, statusFilter, scopeUnit, showArchived])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const groupName = (id: string | null) => data.groupings.find((g) => g.id === id)?.name

  const doExport = (format: ExportFormat) => {
    setExportOpen(false)
    exportReport(format, {
      title: showArchived ? 'Archived members' : 'Member roster',
      subtitle: `${scopeUnit ? unitName(scopeUnit) : 'All units'} · ${filtered.length} members · exported by ${user?.fullName}`,
      columns: ['GR ID', 'Full name', "Father's name", 'CNIC / B-Form', 'Date of birth', 'Email', 'Unit', 'Grouping', 'Rank', 'Status', 'Member since', 'Attendance %'],
      rows: filtered.map((m) => [
        m.grId, m.fullName, m.fatherName, m.cnic, fmtDate(m.dob), m.email, unitName(m.unitId),
        groupName(m.groupingId) ?? 'Unassigned', currentRank(m), m.status, fmtDate(m.memberSince),
        pctMap.has(m.id) ? `${pctMap.get(m.id)}%` : '—',
      ]),
    })
    toast(`Roster exported as ${format.toUpperCase()}.`)
  }

  const doArchive = async () => {
    if (!archiving) return
    setArchiveBusy(true)
    try {
      await archiveMember(archiving, archiveReason.trim() || undefined)
      setArchiving(null)
      setArchiveReason('')
    } catch {
      /* toasted */
    } finally {
      setArchiveBusy(false)
    }
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Member directory</p>
          <h1>Scout members</h1>
          <p>Search, filter, and manage your unit roster.</p>
        </div>
        <button className="button primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
          ＋ Add member
        </button>
      </div>

      <div className="view-tabs">
        <button className={!showArchived ? 'active' : ''} onClick={() => { setShowArchived(false); setPage(1) }}>
          Active roster
        </button>
        <button className={showArchived ? 'active' : ''} onClick={() => { setShowArchived(true); setPage(1) }}>
          Archived ({data.members.filter((m) => isArchived(m) && (!scopeUnit || m.unitId === scopeUnit)).length})
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <input
            placeholder="Search name, father, GR ID, CNIC, rank..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }}
          />
        </div>
        <select
          className="filter"
          value={scopeUnit ?? unitFilter}
          disabled={Boolean(scopeUnit)}
          onChange={(e) => { setUnitFilter(e.target.value); setGroupFilter('all'); setPage(1) }}
        >
          <option value="all">All units</option>
          {UNITS.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <select className="filter" value={groupFilter} onChange={(e) => { setGroupFilter(e.target.value); setPage(1) }}>
          <option value="all">All groupings</option>
          {groupings.map((g) => (
            <option key={g.id} value={g.id}>{g.name} {unitById(g.unitId)?.groupingLabel}</option>
          ))}
        </select>
        <select className="filter" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
          <option value="all">All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
          <option>Left</option>
          <option>Transferred</option>
        </select>
        <div style={{ position: 'relative' }}>
          <button className="button secondary" onClick={() => setExportOpen((o) => !o)}>
            ⇩ Export
          </button>
          {exportOpen && (
            <div className="dropdown open" style={{ top: 44, right: 0, width: 170 }}>
              <h4>Export roster</h4>
              <ul className="activity">
                {(['csv', 'excel', 'pdf'] as ExportFormat[]).map((f) => (
                  <li key={f} style={{ cursor: 'pointer' }} onClick={() => doExport(f)}>
                    <i className="activity-dot">⇩</i>
                    <div><b>{f.toUpperCase()}</b><span>{filtered.length} members</span></div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Desktop / tablet table */}
      <div className="card table-wrap desktop-only">
        <table className="members-table">
          <thead>
            <tr>
              <th>Profile</th>
              <th>Father's name</th>
              <th>GR ID</th>
              <th>Unit / Grouping</th>
              <th>Rank</th>
              <th>Attendance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 35, whiteSpace: 'normal' }}>
                  {showArchived ? 'No archived members in this scope.' : 'No members match this scope. Adjust your search or filters.'}
                </td>
              </tr>
            )}
            {visible.map((m) => (
              <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate('member-profile', m.grId)}>
                <td>
                  <div className="member-name">
                    <MiniAvatar name={m.fullName} photo={m.photoDataUrl} />
                    <b>{m.fullName}</b>
                  </div>
                </td>
                <td>{m.fatherName || '—'}</td>
                <td>{m.grId}</td>
                <td>
                  <b>{unitName(m.unitId)}</b>
                  <br />
                  <small style={{ color: 'var(--muted)' }}>
                    {groupName(m.groupingId)
                      ? `${groupName(m.groupingId)} ${unitById(m.unitId)?.groupingLabel}`
                      : 'Unassigned'}
                  </small>
                </td>
                <td><span className="tag rank">{currentRank(m)}</span></td>
                <td>{pctMap.has(m.id) ? `${pctMap.get(m.id)}%` : '—'}</td>
                <td>
                  {showArchived
                    ? <span className="tag inactive">Archived</span>
                    : <span className={`tag ${m.status.toLowerCase()}`}>{m.status}</span>}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="row-btns">
                    {showArchived ? (
                      <button className="button gold" onClick={() => void restoreMember(m)}>Restore</button>
                    ) : (
                      <>
                        <button className="button secondary" onClick={() => { setEditing(m); setModalOpen(true) }}>Edit</button>
                        <button className="button secondary" onClick={() => { setArchiving(m); setArchiveReason('') }}>Archive</button>
                      </>
                    )}
                    {isSuperAdmin && (
                      <button className="button danger" onClick={() => setDeleting(m)}>Delete</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone card list */}
      <div className="member-cards mobile-only">
        {visible.length === 0 && (
          <div className="card empty-state">
            {showArchived ? 'No archived members in this scope.' : 'No members match this scope.'}
          </div>
        )}
        {visible.map((m) => (
          <article className="card m-card" key={m.id} onClick={() => navigate('member-profile', m.grId)}>
            <div className="m-card-head">
              <MiniAvatar name={m.fullName} photo={m.photoDataUrl} size={40} />
              <div>
                <b>{m.fullName}</b>
                <span>S/O {m.fatherName || '—'} · {m.grId}</span>
              </div>
              {showArchived
                ? <span className="tag inactive">Archived</span>
                : <span className={`tag ${m.status.toLowerCase()}`}>{m.status}</span>}
            </div>
            <div className="m-card-meta">
              <span>{unitName(m.unitId)}</span>
              <span className="tag rank">{currentRank(m)}</span>
              <span>{pctMap.has(m.id) ? `${pctMap.get(m.id)}% attendance` : 'No attendance yet'}</span>
            </div>
            <div className="m-card-actions" onClick={(e) => e.stopPropagation()}>
              {showArchived ? (
                <button className="button gold" onClick={() => void restoreMember(m)}>Restore</button>
              ) : (
                <>
                  <button className="button secondary" onClick={() => { setEditing(m); setModalOpen(true) }}>Edit</button>
                  <button className="button secondary" onClick={() => { setArchiving(m); setArchiveReason('') }}>Archive</button>
                </>
              )}
              {isSuperAdmin && (
                <button className="button danger" onClick={() => setDeleting(m)}>Delete</button>
              )}
            </div>
          </article>
        ))}
      </div>

      <div className="pagination">
        <span>
          Showing <b>{visible.length}</b> of {filtered.length} members
        </span>
        <div className="pages">
          {Array.from({ length: pageCount }, (_, i) => (
            <button key={i} className={safePage === i + 1 ? 'active' : ''} onClick={() => setPage(i + 1)}>
              {i + 1}
            </button>
          ))}
          <button onClick={() => setPage((p) => Math.min(p + 1, pageCount))}>→</button>
        </div>
      </div>

      <MemberModal open={modalOpen} onClose={() => setModalOpen(false)} existing={editing} />

      <Modal
        open={Boolean(archiving)}
        onClose={() => setArchiving(null)}
        title={`Archive ${archiving?.fullName}`}
        subtitle="Archived members leave active lists, attendance and reports — restore anytime."
        onSubmit={(e) => { e.preventDefault(); void doArchive() }}
        footer={
          <>
            <button type="button" className="button secondary" onClick={() => setArchiving(null)}>Cancel</button>
            <button className="button primary" disabled={archiveBusy}>
              {archiveBusy ? <span className="spinner" /> : 'Archive member'}
            </button>
          </>
        }
      >
        <div className="form-grid">
          <label className="span2">
            Reason (optional)
            <input
              value={archiveReason}
              placeholder="e.g. Moved away for studies"
              onChange={(e) => setArchiveReason(e.target.value)}
            />
          </label>
          <small className="span2" style={{ color: 'var(--muted)', fontSize: 10 }}>
            {archiving?.grId} keeps its full history — ranks, badges and attendance are preserved and
            the action is written to the activity log.
          </small>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete member record"
        confirmLabel="Delete permanently"
        body={
          <>
            You are about to permanently delete <b>{deleting?.fullName}</b> ({deleting?.grId}). Their
            attendance history will be removed and this action is written to the activity log. GR ID{' '}
            <b>{deleting?.grId}</b> will never be reused. This cannot be undone — consider{' '}
            <b>archiving</b> instead if the record may be needed again.
          </>
        }
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteMember(deleting)
          setDeleting(null)
        }}
      />
    </section>
  )
}
