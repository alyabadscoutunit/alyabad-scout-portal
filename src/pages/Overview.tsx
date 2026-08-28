import React, { useMemo, useState } from 'react'
import { MemberModal } from '../components/MemberModal'
import { DutyModal } from '../components/SmallModals'
import { can, roleLabel, UNITS, unitName } from '../lib/constants'
import { attendancePct, monthlyTrend, scopeData, todaySessions, upcomingSessions } from '../lib/stats'
import { fmtLongDate, greeting, timeAgo } from '../lib/util'
import { useApp } from '../state/AppContext'

const KIND_ICON: Record<string, string> = {
  create: '♙', edit: '✎', delete: '✕', attendance: '✓', rank: '✦', badge: '✦', auth: '⎆', user: '⌘',
}

export function OverviewPage() {
  const { user, data, scopeUnit, navigate } = useApp()
  const [memberOpen, setMemberOpen] = useState(false)
  const [dutyOpen, setDutyOpen] = useState(false)

  const scoped = useMemo(() => scopeData(data, scopeUnit), [data, scopeUnit])
  const active = scoped.members.filter((m) => m.status === 'Active')
  const pct = attendancePct(scoped.attendance)
  const trend = useMemo(() => monthlyTrend(scoped), [scoped])
  const prevMonth = trend[trend.length - 2]?.pct
  const thisMonth = trend[trend.length - 1]?.pct
  const delta = prevMonth != null && thisMonth != null ? Math.round((thisMonth - prevMonth) * 10) / 10 : null
  const upcoming = upcomingSessions(scoped.sessions)
  const todays = todaySessions(scoped.sessions)
  const isAdmin = user ? can(user.role, 'view_all_units') : false

  const yearStart = `${new Date().getFullYear()}-01-01`
  const joinedThisTerm = scoped.members.filter((m) => m.memberSince >= yearStart).length

  const firstName = user?.fullName.split(' ')[0] ?? ''
  const activity = useMemo(
    () => data.activity.filter((a) => !scopeUnit || !a.unitId || a.unitId === scopeUnit).slice(0, 4),
    [data.activity, scopeUnit],
  )

  const unitCards = UNITS.map((u) => {
    const s = scopeData(data, u.id)
    const activeCount = s.members.filter((m) => m.status === 'Active').length
    const p = attendancePct(s.attendance)
    const groupCount = data.groupings.filter((g) => g.unitId === u.id).length
    return { unit: u, activeCount, pct: p, groupCount }
  })

  const maxBar = 100

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">{fmtLongDate(new Date())}</p>
          <h1>
            {greeting()}, {firstName}.
          </h1>
          <p>
            {scopeUnit
              ? `Here is how your ${unitName(scopeUnit)} unit is progressing today.`
              : 'Here is how Alyabad Scout Group is progressing today.'}
          </p>
        </div>
        <span className="scope-chip">
          {scopeUnit ? unitName(scopeUnit) : 'All units'} · {user ? roleLabel(user.role) : ''}
        </span>
      </div>

      <div className="grid kpis">
        <article className="card kpi">
          <p>Total Members</p>
          <h2>{scoped.members.length}</h2>
          <span className="delta">↑ {joinedThisTerm} this term</span>
        </article>
        <article className="card kpi">
          <p>Active Members</p>
          <h2>{active.length}</h2>
          <span className="delta">
            {scoped.members.length ? ((active.length / scoped.members.length) * 100).toFixed(1) : '0'}% of roster
          </span>
        </article>
        <article className="card kpi">
          <p>Attendance Rate</p>
          <h2>{pct != null ? `${pct}%` : '—'}</h2>
          {delta != null && (
            <span className={`delta${delta < 0 ? ' down' : ''}`}>
              {delta < 0 ? '↓' : '↑'} {Math.abs(delta)}% vs {trend[trend.length - 2]?.label}
            </span>
          )}
        </article>
        <article className="card kpi">
          <p>Upcoming Duties</p>
          <h2>{String(upcoming.length).padStart(2, '0')}</h2>
          {todays.length > 0 ? (
            <span className="delta">Today: {todays[0]!.dutyType} at {todays[0]!.time}</span>
          ) : upcoming[0] ? (
            <span className="delta">Next: {upcoming[0].dutyType}, {upcoming[0].date.slice(8, 10)} {new Date(upcoming[0].date + 'T00:00:00').toLocaleString('en', { month: 'short' })}</span>
          ) : (
            <span className="delta">No duties scheduled</span>
          )}
        </article>
      </div>

      {isAdmin && (
        <div className="grid unit-grid">
          {unitCards.map(({ unit, activeCount, pct: p, groupCount }) => (
            <article className="card unit-overview" key={unit.id}>
              <span className="unit-icon">{unit.icon}</span>
              <b>{unit.name}</b>
              <p>
                {unit.ageRange} · {groupCount}{' '}
                {unit.groupingLabel === 'Patrol' && groupCount !== 1 ? 'Patrols' : unit.groupingLabel}
              </p>
              <div className="progress">
                <i style={{ width: `${p ?? 0}%` }}></i>
              </div>
              <div className="statline">
                <span>{activeCount} active members</span>
                <b>{p != null ? `${Math.round(p)}%` : '—'}</b>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="grid dash-main" style={{ marginTop: 18 }}>
        <article className="card chart-card">
          <div className="card-title">
            <div>
              <h3>Attendance trend</h3>
              <small>{scopeUnit ? `${unitName(scopeUnit)} monthly average` : 'Monthly organization average'}</small>
            </div>
            <small>
              {trend[0]?.label} — {trend[trend.length - 1]?.label} {new Date().getFullYear()}
            </small>
          </div>
          <div className="chart" aria-label="Attendance bar chart">
            {trend.map((t, i) => (
              <i
                key={i}
                className="bar"
                data-month={t.label}
                style={{ '--h': `${t.pct != null ? Math.max((t.pct / maxBar) * 100, 3) : 2}%` } as React.CSSProperties}
                title={t.pct != null ? `${t.label}: ${t.pct}%` : `${t.label}: no records`}
              ></i>
            ))}
          </div>
          <div className="legend">
            <span>
              <i></i>
              {scopeUnit ? 'Unit average' : 'Organization average'}
            </span>
            <span>
              <i className="green"></i>Target: 85%
            </span>
          </div>
        </article>
        <article className="card side-card">
          <div className="card-title">
            <div>
              <h3>Recent activity</h3>
              <small>A complete audit trail</small>
            </div>
            <button className="link-btn" onClick={() => navigate('activity')}>
              View all →
            </button>
          </div>
          <ul className="activity">
            {activity.length === 0 && (
              <li>
                <div>
                  <b>No activity yet</b>
                  <span>Actions you take will appear here.</span>
                </div>
              </li>
            )}
            {activity.map((a) => (
              <li key={a.id}>
                <i className="activity-dot">{KIND_ICON[a.kind] ?? '◦'}</i>
                <div>
                  <b>{a.action} — {a.target}</b>
                  <span>
                    {a.details} · {timeAgo(a.timestamp)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="grid quick">
        <button onClick={() => setMemberOpen(true)}>
          <i className="qicon">＋</i>
          <strong>Add member</strong>
        </button>
        <button onClick={() => navigate('attendance')}>
          <i className="qicon">✓</i>
          <strong>Mark attendance</strong>
        </button>
        <button onClick={() => setDutyOpen(true)}>
          <i className="qicon">◷</i>
          <strong>Create duty</strong>
        </button>
        <button onClick={() => navigate('reports')}>
          <i className="qicon">▤</i>
          <strong>View reports</strong>
        </button>
      </div>

      <MemberModal open={memberOpen} onClose={() => setMemberOpen(false)} />
      <DutyModal open={dutyOpen} onClose={() => setDutyOpen(false)} />
    </section>
  )
}
