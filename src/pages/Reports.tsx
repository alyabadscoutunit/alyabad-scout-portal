import React, { useMemo, useState } from 'react'
import { UNITS, unitName } from '../lib/constants'
import { exportReport, type ExportFormat, type ReportTable } from '../lib/exporters'
import { attendancePct, memberPctMap, scopeData } from '../lib/stats'
import type { UnitId } from '../lib/types'
import { currentRank, fmtDate, monthKeyOf, monthLabel, todayIso } from '../lib/util'
import { useApp } from '../state/AppContext'

type ReportKind = 'individual' | 'attendance' | 'rank' | 'badge' | 'unitwise' | 'stats'

const REPORT_TYPES: { id: ReportKind; icon: string; label: string; desc: string }[] = [
  { id: 'individual', icon: '♙', label: 'Individual member', desc: 'Profile, ranks & attendance' },
  { id: 'attendance', icon: '✓', label: 'Attendance', desc: 'Duty and monthly detail' },
  { id: 'rank', icon: '✦', label: 'Rank progress', desc: 'Current rank breakdown' },
  { id: 'badge', icon: '⚜', label: 'Badge history', desc: 'Qualifications over time' },
  { id: 'unitwise', icon: '⌘', label: 'Unit-wise members', desc: 'Roster by grouping' },
  { id: 'stats', icon: '▤', label: 'Member statistics', desc: 'High-level trend report' },
]

export function ReportsPage() {
  const { user, data, scopeUnit, toast } = useApp()
  const [kind, setKind] = useState<ReportKind>('stats')
  const [range, setRange] = useState<'term' | '30' | 'all' | 'custom'>('term')
  const [customStart, setCustomStart] = useState(`${new Date().getFullYear()}-01-01`)
  const [customEnd, setCustomEnd] = useState(todayIso())
  const [unitFilter, setUnitFilter] = useState<'all' | UnitId>(scopeUnit ?? 'all')
  const [statusFilter, setStatusFilter] = useState('Active')
  const [memberId, setMemberId] = useState('')
  const [format, setFormat] = useState<ExportFormat>('pdf')

  const effUnit = scopeUnit ?? (unitFilter === 'all' ? null : unitFilter)
  const scoped = useMemo(() => scopeData(data, effUnit), [data, effUnit])

  const rangeStart = useMemo(() => {
    if (range === 'term') return `${new Date().getFullYear()}-01-01`
    if (range === '30') return new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
    if (range === 'custom') return customStart || '0000-00-00'
    return '0000-00-00'
  }, [range, customStart])

  const rangeEnd = useMemo(
    () => (range === 'custom' ? customEnd || '9999-12-31' : '9999-12-31'),
    [range, customEnd],
  )
  const inRange = (iso: string) => iso >= rangeStart && iso <= rangeEnd

  const filteredMembers = useMemo(
    () => scoped.members.filter((m) => statusFilter === 'all' || m.status === statusFilter),
    [scoped.members, statusFilter],
  )
  const pctMap = useMemo(() => memberPctMap(scoped), [scoped])
  const groupName = (id: string | null) => data.groupings.find((g) => g.id === id)?.name ?? 'Unassigned'
  const selectableMembers = scoped.members
  const member = selectableMembers.find((m) => m.id === memberId) ?? selectableMembers[0] ?? null

  const scopeLabel = effUnit ? unitName(effUnit) : 'All units'
  const rangeLabel =
    range === 'term' ? 'Current term'
    : range === '30' ? 'Last 30 days'
    : range === 'custom' ? `${fmtDate(rangeStart)} — ${fmtDate(rangeEnd)}`
    : 'All time'

  const buildReport = (): ReportTable | null => {
    const stamp = `${scopeLabel} · ${rangeLabel} · exported by ${user?.fullName} on ${fmtDate(new Date().toISOString().slice(0, 10))}`
    const sessionsById = new Map(data.sessions.map((s) => [s.id, s]))

    switch (kind) {
      case 'individual': {
        if (!member) return null
        const recs = data.attendance.filter(
          (a) => a.memberId === member.id && inRange(sessionsById.get(a.sessionId)?.date ?? ''),
        )
        const byMonth = new Map<string, typeof recs>()
        for (const r of recs) {
          const key = monthKeyOf(sessionsById.get(r.sessionId)?.date ?? '')
          byMonth.set(key, [...(byMonth.get(key) ?? []), r])
        }
        const monthRows: (string | number)[][] = [...byMonth.entries()]
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([key, rs]) => {
            const present = rs.filter((r) => r.status === 'Present' || r.status === 'Late').length
            return [
              `Attendance · ${monthLabel(key)}`,
              `${present} present out of ${rs.length} duties (${Math.round((present / rs.length) * 100)}%)`,
            ]
          })
        return {
          title: `Member report — ${member.fullName}`,
          subtitle: `${member.grId} · ${stamp}`,
          columns: ['Field', 'Value'],
          rows: [
            ['GR ID', member.grId],
            ['Full name', member.fullName],
            ["Father's name", member.fatherName],
            ['CNIC / B-Form', member.cnic || '—'],
            ['Date of birth', fmtDate(member.dob)],
            ['Member since', fmtDate(member.memberSince)],
            ['Unit', unitName(member.unitId)],
            ['Grouping', groupName(member.groupingId)],
            ['Status', member.status],
            ['Current rank', currentRank(member)],
            ['Rank history', member.rankHistory.map((r) => `${r.rank} (${fmtDate(r.date)})`).join('; ') || '—'],
            ['Badges', member.badges.map((b) => `${b.badge} (${b.year})`).join('; ') || '—'],
            ['Attendance in range', recs.length ? `${attendancePct(recs)}% of ${recs.length} sessions` : 'No records'],
            ...monthRows,
          ],
        }
      }
      case 'attendance': {
        const sessions = scoped.sessions
          .filter((s) => inRange(s.date) && s.status === 'Submitted')
          .sort((a, b) => b.date.localeCompare(a.date))
        const rows: (string | number)[][] = []
        const months = [...new Set(sessions.map((s) => monthKeyOf(s.date)))].sort((a, b) => b.localeCompare(a))
        for (const key of months) {
          const monthSessions = sessions.filter((s) => monthKeyOf(s.date) === key)
          const monthRecs = data.attendance.filter((a) => monthSessions.some((s) => s.id === a.sessionId))
          const count = (st: string) => monthRecs.filter((r) => r.status === st).length
          rows.push([
            `— ${monthLabel(key)} —`, `${monthSessions.length} duties`, '',
            count('Present'), count('Late'), count('Leave'), count('Absent'),
            monthRecs.length ? `${attendancePct(monthRecs)}%` : '—',
          ])
          for (const s of monthSessions) {
            const recs = data.attendance.filter((a) => a.sessionId === s.id)
            const c = (st: string) => recs.filter((r) => r.status === st).length
            rows.push([
              fmtDate(s.date), s.dutyType, unitName(s.unitId),
              c('Present'), c('Late'), c('Leave'), c('Absent'),
              recs.length ? `${attendancePct(recs)}%` : '—',
            ])
          }
        }
        return {
          title: 'Attendance report',
          subtitle: `Month-wise summary with per-duty detail · ${stamp}`,
          columns: ['Date / Month', 'Duty type', 'Unit', 'Present', 'Late', 'Leave', 'Absent', 'Attendance %'],
          rows,
        }
      }
      case 'rank':
        return {
          title: 'Rank progress report',
          subtitle: stamp,
          columns: ['GR ID', 'Member', 'Unit', 'Grouping', 'Current rank', 'Since', 'Total promotions'],
          rows: filteredMembers.map((m) => {
            const latest = [...m.rankHistory].sort((a, b) => b.date.localeCompare(a.date))[0]
            return [
              m.grId, m.fullName, unitName(m.unitId), groupName(m.groupingId),
              currentRank(m), latest ? fmtDate(latest.date) : '—', m.rankHistory.length,
            ]
          }),
        }
      case 'badge': {
        const awards = filteredMembers
          .flatMap((m) => m.badges.map((b) => ({ m, b })))
          .filter(({ b }) => range === 'all' || inRange(b.date))
          .sort((a, b) => b.b.date.localeCompare(a.b.date))
        return {
          title: 'Badge history report',
          subtitle: stamp,
          columns: ['Awarded', 'Badge', 'Year', 'Member', 'GR ID', 'Unit'],
          rows: awards.map(({ m, b }) => [fmtDate(b.date), b.badge, b.year, m.fullName, m.grId, unitName(m.unitId)]),
        }
      }
      case 'unitwise':
        return {
          title: 'Unit-wise members report',
          subtitle: stamp,
          columns: ['Unit', 'Grouping', 'GR ID', 'Member', 'Rank', 'Status', 'Attendance %'],
          rows: [...filteredMembers]
            .sort((a, b) => a.unitId.localeCompare(b.unitId) || (a.groupingId ?? '').localeCompare(b.groupingId ?? ''))
            .map((m) => [
              unitName(m.unitId), groupName(m.groupingId), m.grId, m.fullName,
              currentRank(m), m.status, pctMap.has(m.id) ? `${pctMap.get(m.id)}%` : '—',
            ]),
        }
      case 'stats': {
        const rows: (string | number)[][] = []
        const units = effUnit ? UNITS.filter((u) => u.id === effUnit) : UNITS
        for (const u of units) {
          const s = scopeData(data, u.id)
          const active = s.members.filter((m) => m.status === 'Active').length
          const pct = attendancePct(s.attendance)
          rows.push([
            u.name, s.members.length, active,
            s.members.filter((m) => m.status === 'Inactive').length,
            data.groupings.filter((g) => g.unitId === u.id).length,
            s.sessions.filter((x) => x.status === 'Submitted').length,
            pct != null ? `${pct}%` : '—',
            s.members.reduce((acc, m) => acc + m.badges.length, 0),
          ])
        }
        return {
          title: 'Member statistics report',
          subtitle: stamp,
          columns: ['Unit', 'Total members', 'Active', 'Inactive', 'Groupings', 'Duties held', 'Attendance %', 'Badges awarded'],
          rows,
        }
      }
    }
  }

  const preview = useMemo(buildReport, [kind, member, filteredMembers, scoped, rangeStart, rangeEnd, data, effUnit])

  const doExport = () => {
    const report = buildReport()
    if (!report || report.rows.length === 0) {
      toast('Nothing to export for this scope — adjust the filters.', true)
      return
    }
    exportReport(format, report)
    toast(`${report.title} exported as ${format.toUpperCase()}.`)
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Shareable intelligence</p>
          <h1>Report center</h1>
          <p>Configure a scoped report, preview the result, and export with confidence.</p>
        </div>
        <button className="button gold" onClick={doExport}>
          ⇩ Export report
        </button>
      </div>

      <div className="grid report-layout">
        <article className="card report-panel">
          <div className="card-title">
            <div>
              <h3>Choose report type</h3>
              <small>Available within your scope</small>
            </div>
          </div>
          <div className="reports">
            {REPORT_TYPES.map((r) => (
              <button
                key={r.id}
                className={`report-type${kind === r.id ? ' selected' : ''}`}
                onClick={() => setKind(r.id)}
              >
                <i className="r-icon">{r.icon}</i>
                <b>{r.label}</b>
                <p>{r.desc}</p>
              </button>
            ))}
          </div>
        </article>

        <article className="card report-panel">
          <div className="card-title">
            <div>
              <h3>Report builder</h3>
              <small>{REPORT_TYPES.find((r) => r.id === kind)?.label} · live preview</small>
            </div>
            <span className="tag active">Ready</span>
          </div>
          <div className="form-grid">
            <label>
              Date range
              <select value={range} onChange={(e) => setRange(e.target.value as typeof range)}>
                <option value="term">Current term</option>
                <option value="30">Last 30 days</option>
                <option value="all">All time</option>
                <option value="custom">Custom range…</option>
              </select>
            </label>
            {range === 'custom' && (
              <>
                <label>
                  Start date
                  <input type="date" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} />
                </label>
                <label>
                  End date
                  <input type="date" value={customEnd} min={customStart} onChange={(e) => setCustomEnd(e.target.value)} />
                </label>
              </>
            )}
            <label>
              Unit
              <select
                value={scopeUnit ?? unitFilter}
                disabled={Boolean(scopeUnit)}
                onChange={(e) => setUnitFilter(e.target.value as 'all' | UnitId)}
              >
                <option value="all">All units</option>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </label>
            {kind === 'individual' ? (
              <label>
                Member
                <select value={member?.id ?? ''} onChange={(e) => setMemberId(e.target.value)}>
                  {selectableMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.fullName} · {m.grId}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Status
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="Active">Active members</option>
                  <option value="Inactive">Inactive members</option>
                  <option value="all">All statuses</option>
                </select>
              </label>
            )}
            <label>
              Export format
              <select value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
                <option value="pdf">PDF</option>
                <option value="excel">Excel (.xlsx)</option>
                <option value="csv">CSV</option>
              </select>
            </label>
          </div>

          <div className="preview">
            <div className="preview-head">
              <b style={{ fontSize: 11 }}>{preview?.title ?? 'Preview'}</b>
              <span style={{ fontSize: 10, color: 'var(--sage)', fontWeight: 800 }}>
                {preview ? `${preview.rows.length} row${preview.rows.length === 1 ? '' : 's'}` : ''}
              </span>
            </div>
            {preview && preview.rows.length > 0 ? (
              <div className="table-wrap" style={{ marginTop: 12, maxHeight: 260, overflow: 'auto' }}>
                <table className="members-table" style={{ background: 'var(--surface)' }}>
                  <thead>
                    <tr>
                      {preview.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.slice(0, 12).map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">No rows for this scope yet.</div>
            )}
          </div>
        </article>
      </div>
    </section>
  )
}
