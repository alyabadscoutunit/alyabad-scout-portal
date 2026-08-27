import React, { useMemo, useState } from 'react'
import { MemberModal } from '../components/MemberModal'
import { ConfirmDialog, MiniAvatar } from '../components/ui'
import { can, UNITS, unitById, unitName } from '../lib/constants'
import { exportReport, type ExportFormat } from '../lib/exporters'
import { memberPctMap, scopeData } from '../lib/stats'
import type { Member } from '../lib/types'
import { currentRank, fmtDate } from '../lib/util'
import { useApp } from '../state/AppContext'

const PAGE_SIZE = 10

export function MembersPage() {
  const { user, data, scopeUnit, navigate, deleteMember, toast } = useApp()
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Member | null>(null)
  const [deleting, setDeleting] = useState<Member | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const isAdmin = user ? can(user.role, 'view_all_units') : false
  const scoped = useMemo(() => scopeData(data, scopeUnit), [data, scopeUnit])
  const pctMap = useMemo(() => memberPctMap(scopeData(data, null)), [data])

  const groupings = useMemo(() => {
    const unit = scopeUnit ?? (unitFilter !== 'all' ? unitFilter : null)
    return data.groupings.filter((g) => !unit || g.unitId === unit)
  }, [data.groupings, scopeUnit, unitFilter])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scoped.members
      .filter((m) => unitFilter === 'all' || m.unitId === unitFilter)
      .filter((m) => groupFilter === 'all' || m.groupingId === groupFilter)
      .filter((m) => statusFilter === 'all' || m.status === statusFilter)
      .filter(
        (m) =>
          !q ||
          [m.fullName, m.grId, m.fatherName, currentRank(m), m.cnic]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [scoped.members, query, unitFilter, groupFilter, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const groupName = (id: string | null) => data.groupings.find((g) => g.id === id)?.name

  const doExport = (format: ExportFormat) => {
    setExportOpen(false)
    exportReport(format, {
      title: 'Member roster',
      subtitle: `${scopeUnit ? unitName(scopeUnit) : 'All units'} · ${filtered.length} members · exported by ${user?.fullName}`,
      columns: ['GR ID', 'Full name', "Father's name", 'CNIC / B-Form', 'Date of birth', 'Unit', 'Grouping', 'Rank', 'Status', 'Member since', 'Attendance %'],
      rows: filtered.map((m) => [
        m.grId, m.fullName, m.fatherName, m.cnic, fmtDate(m.dob), unitName(m.unitId),
        groupName(m.groupingId) ?? 'Unassigned', currentRank(m), m.status, fmtDate(m.memberSince),
        pctMap.has(m.id) ? `${pctMap.get(m.id)}%` : '—',
      ]),
    })
    toast(`Roster exported as ${format.toUpperCase()}.`)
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

      <div className="toolbar">
        <div className="search">
          <input
            placeholder="Search name, GR ID, father, rank..."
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

      <div className="card table-wrap">
        <table className="members-table">
          <thead>
            <tr>
              <th>Profile</th>
              <th>GR ID</th>
              <th>Unit / Grouping</th>
              <th>Rank</th>
              <th>Age</th>
              <th>Attendance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 35, whiteSpace: 'normal' }}>
                  No members match this scope. Adjust your search or filters.
                </td>
              </tr>
            )}
            {visible.map((m) => {
              const age = m.dob ? Math.floor((Date.now() - new Date(m.dob).getTime()) / 3.15576e10) : null
              return (
                <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate('member-profile', m.grId)}>
                  <td>
                    <div className="member-name">
                      <MiniAvatar name={m.fullName} photo={m.photoDataUrl} />
                      <b>{m.fullName}</b>
                    </div>
                  </td>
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
                  <td>{age != null ? `${age} yrs` : '—'}</td>
                  <td>{pctMap.has(m.id) ? `${pctMap.get(m.id)}%` : '—'}</td>
                  <td><span className={`tag ${m.status.toLowerCase()}`}>{m.status}</span></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      className="button secondary"
                      style={{ padding: '6px 9px', fontSize: 10 }}
                      onClick={() => { setEditing(m); setModalOpen(true) }}
                    >
                      Edit
                    </button>{' '}
                    {isAdmin && (
                      <button
                        className="button danger"
                        style={{ padding: '6px 9px', fontSize: 10 }}
                        onClick={() => setDeleting(m)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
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
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete member record"
        confirmLabel="Delete permanently"
        body={
          <>
            You are about to permanently delete <b>{deleting?.fullName}</b> ({deleting?.grId}). Their
            attendance history will be removed and this action is written to the activity log. GR ID{' '}
            <b>{deleting?.grId}</b> will never be reused. This cannot be undone.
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
