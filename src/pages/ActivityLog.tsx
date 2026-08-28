import React, { useMemo, useState } from 'react'
import { UNITS, unitName } from '../lib/constants'
import { exportReport } from '../lib/exporters'
import type { ActivityKind } from '../lib/types'
import { fmtDateTime } from '../lib/util'
import { useApp } from '../state/AppContext'

const KIND_DOT: Record<ActivityKind, string> = {
  create: '', edit: 'gold', delete: 'danger', archive: 'gold', restore: '', transfer: 'blue',
  attendance: '', rank: 'blue', badge: 'blue', certificate: 'blue', auth: 'gold', user: 'blue', reset: 'danger',
}

export function ActivityLogPage() {
  const { user, data, scopeUnit, toast } = useApp()
  const [kindFilter, setKindFilter] = useState('all')
  const [actorFilter, setActorFilter] = useState('all')
  const [unitFilter, setUnitFilter] = useState('all')

  const entries = useMemo(
    () =>
      data.activity
        .filter((a) => !scopeUnit || !a.unitId || a.unitId === scopeUnit)
        .filter((a) => kindFilter === 'all' || a.kind === kindFilter)
        .filter((a) => actorFilter === 'all' || a.actorName === actorFilter)
        .filter((a) => unitFilter === 'all' || a.unitId === unitFilter),
    [data.activity, scopeUnit, kindFilter, actorFilter, unitFilter],
  )

  const actors = useMemo(() => [...new Set(data.activity.map((a) => a.actorName))].sort(), [data.activity])

  const exportLog = () => {
    if (!entries.length) {
      toast('No log entries to export for this filter.', true)
      return
    }
    exportReport('excel', {
      title: 'Activity log',
      subtitle: `${scopeUnit ? unitName(scopeUnit) : 'All units'} · ${entries.length} entries · exported by ${user?.fullName}`,
      columns: ['Time', 'Action', 'Actor', 'Affected record', 'Unit', 'Details'],
      rows: entries.map((a) => [
        new Date(a.timestamp).toLocaleString(), a.action, a.actorName, a.target,
        a.unitId ? unitName(a.unitId) : 'Organization', a.details,
      ]),
    })
    toast('Activity log exported as Excel.')
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Organization audit</p>
          <h1>Activity log</h1>
          <p>Every important member record and attendance action in one accountable trail.</p>
        </div>
        <button className="button secondary" onClick={exportLog}>
          ⇩ Export log
        </button>
      </div>

      <div className="toolbar">
        <select className="filter" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="all">All action types</option>
          <option value="create">Created</option>
          <option value="edit">Edited</option>
          <option value="delete">Deleted</option>
          <option value="archive">Archived</option>
          <option value="restore">Restored</option>
          <option value="transfer">Transfers</option>
          <option value="attendance">Attendance</option>
          <option value="certificate">Certificates</option>
          <option value="rank">Rank updates</option>
          <option value="badge">Badge updates</option>
          <option value="user">User management</option>
          <option value="auth">Sign-ins</option>
        </select>
        <select className="filter" value={actorFilter} onChange={(e) => setActorFilter(e.target.value)}>
          <option value="all">All actors</option>
          {actors.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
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
      </div>

      <div className="card table-wrap">
        <table className="members-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Actor</th>
              <th>Affected record</th>
              <th>Unit</th>
              <th>Details</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 35 }}>
                  No activity recorded for this filter yet.
                </td>
              </tr>
            )}
            {entries.slice(0, 100).map((a) => (
              <tr key={a.id}>
                <td>
                  <span className={`audit-dot ${KIND_DOT[a.kind]}`}></span>
                  {a.action}
                </td>
                <td>{a.actorName}</td>
                <td>{a.target}</td>
                <td>{a.unitId ? unitName(a.unitId) : 'Organization'}</td>
                <td style={{ whiteSpace: 'normal', maxWidth: 320 }}>{a.details}</td>
                <td>{fmtDateTime(a.timestamp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
