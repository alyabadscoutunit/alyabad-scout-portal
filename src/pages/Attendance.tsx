import React, { useEffect, useMemo, useState } from 'react'
import { DutyModal } from '../components/SmallModals'
import { ConfirmDialog, MiniAvatar } from '../components/ui'
import { unitById, unitName } from '../lib/constants'
import type { AttendanceStatus, DutySession } from '../lib/types'
import { ATTENDANCE_STATUSES } from '../lib/types'
import { fmtDate } from '../lib/util'
import { useApp } from '../state/AppContext'

export function AttendancePage() {
  const { data, scopeUnit, saveAttendance, deleteSession } = useApp()
  const [selectedId, setSelectedId] = useState('')
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({})
  const [dutyOpen, setDutyOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<DutySession | null>(null)
  const [deleting, setDeleting] = useState<DutySession | null>(null)
  const [busy, setBusy] = useState<false | 'draft' | 'submit'>(false)

  const sessions = useMemo(
    () =>
      data.sessions
        .filter((s) => !scopeUnit || s.unitId === scopeUnit)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.sessions, scopeUnit],
  )

  const selected = sessions.find((s) => s.id === selectedId) ?? sessions[0] ?? null

  const roster = useMemo(
    () =>
      selected
        ? data.members
            .filter((m) => m.unitId === selected.unitId && m.status !== 'Left' && m.status !== 'Transferred')
            .sort((a, b) => a.fullName.localeCompare(b.fullName))
        : [],
    [data.members, selected],
  )

  /* initialize draft marks whenever the selected session changes */
  useEffect(() => {
    if (!selected) return
    const existing: Record<string, AttendanceStatus> = {}
    for (const r of data.attendance.filter((a) => a.sessionId === selected.id)) {
      existing[r.memberId] = r.status
    }
    setMarks(existing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, data.attendance])

  const markedCount = roster.filter((m) => marks[m.id]).length
  const pctComplete = roster.length ? Math.round((markedCount / roster.length) * 100) : 0

  const save = async (submit: boolean) => {
    if (!selected) return
    setBusy(submit ? 'submit' : 'draft')
    try {
      const records = roster
        .filter((m) => marks[m.id])
        .map((m) => ({ sessionId: selected.id, memberId: m.id, status: marks[m.id]! }))
      await saveAttendance(selected, records, submit)
    } catch {
      /* toasted */
    } finally {
      setBusy(false)
    }
  }

  const monthLabel = (d: string) => new Date(d + 'T00:00:00').toLocaleString('en', { month: 'short' })

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Fast, field-ready workflow</p>
          <h1>Attendance &amp; duties</h1>
          <p>Record attendance for every duty session, wherever you are.</p>
        </div>
        <button className="button primary" onClick={() => { setEditingSession(null); setDutyOpen(true) }}>
          ＋ Create duty session
        </button>
      </div>

      <div className="grid attendance-layout">
        <article className="card side-card">
          <div className="card-title">
            <div>
              <h3>Duty sessions</h3>
              <small>{sessions.length} sessions · newest first</small>
            </div>
          </div>
          {sessions.length === 0 && <div className="empty-state">No duty sessions yet.</div>}
          {sessions.slice(0, 14).map((s) => (
            <div
              key={s.id}
              className={`session-row clickable${selected?.id === s.id ? ' selected' : ''}`}
              onClick={() => setSelectedId(s.id)}
            >
              <div className="session-date">
                {s.date.slice(8, 10)}
                <small>{monthLabel(s.date)}</small>
              </div>
              <div>
                <b>{s.dutyType}</b>
                <span>{unitName(s.unitId)} · {s.time}</span>
              </div>
              <span className={`tag ${s.status === 'Submitted' ? 'active' : 'inactive'}`}>{s.status}</span>
            </div>
          ))}
        </article>

        <article className="card attendance-sheet">
          {!selected ? (
            <div className="empty-state">Create a duty session to start marking attendance.</div>
          ) : (
            <>
              <header>
                <div>
                  <h3>Mark attendance</h3>
                  <p>
                    {selected.dutyType} · {unitName(selected.unitId)} · {fmtDate(selected.date)} at {selected.time}
                  </p>
                </div>
                <span className="tag rank">
                  {markedCount} of {roster.length} marked
                </span>
              </header>
              <div className="meter">
                <i style={{ width: `${pctComplete}%` }}></i>
              </div>
              <small style={{ color: 'var(--muted)', fontSize: 9 }}>
                {pctComplete}% complete — {selected.status === 'Submitted' ? 're-submitting will update the analytics.' : 'save as draft anytime, submit when done.'}
              </small>
              <div>
                {roster.map((m) => {
                  const grouping = data.groupings.find((g) => g.id === m.groupingId)
                  return (
                    <div className="attendance-person" key={m.id}>
                      <MiniAvatar name={m.fullName} photo={m.photoDataUrl} />
                      <div>
                        <b>{m.fullName}</b>
                        <small>
                          {grouping ? `${grouping.name} ${unitById(m.unitId)?.groupingLabel}` : 'Unassigned'} · {m.grId}
                        </small>
                      </div>
                      <div className="segments">
                        {ATTENDANCE_STATUSES.map((st) => (
                          <button
                            key={st}
                            className={marks[m.id] === st ? `sel ${st.toLowerCase()}` : ''}
                            onClick={() => setMarks((prev) => ({ ...prev, [m.id]: st }))}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
                {roster.length === 0 && <div className="empty-state">No active members in this unit yet.</div>}
              </div>
              <div className="attendance-actions" style={{ flexWrap: 'wrap' }}>
                <button
                  className="button secondary"
                  onClick={() =>
                    setMarks(Object.fromEntries(roster.map((m) => [m.id, 'Present' as AttendanceStatus])))
                  }
                >
                  Mark all present
                </button>
                <button className="button secondary" disabled={busy !== false || markedCount === 0} onClick={() => void save(false)}>
                  {busy === 'draft' ? <span className="spinner dark" /> : 'Save draft'}
                </button>
                <button className="button gold" disabled={busy !== false || markedCount === 0} onClick={() => void save(true)}>
                  {busy === 'submit' ? <span className="spinner dark" /> : 'Submit attendance'}
                </button>
                <span style={{ flex: 1 }} />
                <button className="button secondary" onClick={() => { setEditingSession(selected); setDutyOpen(true) }}>
                  ✎ Edit
                </button>
                <button className="button danger" onClick={() => setDeleting(selected)}>
                  Delete
                </button>
              </div>
            </>
          )}
        </article>
      </div>

      <DutyModal open={dutyOpen} onClose={() => setDutyOpen(false)} existing={editingSession} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete duty session"
        body={
          <>
            Delete <b>{deleting?.dutyType}</b> on <b>{fmtDate(deleting?.date ?? '')}</b>? All its attendance
            records will be removed from analytics.
          </>
        }
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteSession(deleting)
            setSelectedId('')
          }
          setDeleting(null)
        }}
      />
    </section>
  )
}
