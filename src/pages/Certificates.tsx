import React, { useEffect, useMemo, useState } from 'react'
import { ConfirmDialog, MiniAvatar, Modal } from '../components/ui'
import { UNITS, unitById, unitName } from '../lib/constants'
import { exportCertificates } from '../lib/exporters'
import type { CertificateEvent } from '../lib/types'
import { currentRank, fmtDate, fmtDateTime, todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'

export function CertificatesPage() {
  const { user, data, scopeUnit, saveCertEvent, deleteCertEvent, addCertRecords, toast } = useApp()

  const [eventModal, setEventModal] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CertificateEvent | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<CertificateEvent | null>(null)
  const [selectedEventId, setSelectedEventId] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  // event form
  const [evName, setEvName] = useState('')
  const [evDate, setEvDate] = useState(todayIso())
  const [evUnit, setEvUnit] = useState(scopeUnit ?? 'boy')
  const [evError, setEvError] = useState('')
  const [evBusy, setEvBusy] = useState(false)

  const events = useMemo(
    () =>
      data.certEvents
        .filter((e) => !scopeUnit || e.unitId === scopeUnit)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.certEvents, scopeUnit],
  )
  const event = events.find((e) => e.id === selectedEventId) ?? events[0] ?? null

  useEffect(() => {
    setSelected(new Set())
    setQuery('')
  }, [event?.id])

  /** Eligible members: active, non-archived, in the event's unit. */
  const eligible = useMemo(() => {
    if (!event) return []
    const q = query.trim().toLowerCase()
    return data.members
      .filter((m) => !m.archivedAt && m.unitId === event.unitId && m.status === 'Active')
      .filter(
        (m) => !q || [m.fullName, m.fatherName, m.grId, m.cnic].join(' ').toLowerCase().includes(q),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [data.members, event, query])

  const eventHistory = useMemo(
    () => (event ? data.certRecords.filter((r) => r.eventId === event.id) : []),
    [data.certRecords, event],
  )

  const openEventModal = (e: CertificateEvent | null) => {
    setEditingEvent(e)
    setEvName(e?.name ?? '')
    setEvDate(e?.date ?? todayIso())
    setEvUnit(e?.unitId ?? scopeUnit ?? 'boy')
    setEvError('')
    setEvBusy(false)
    setEventModal(true)
  }

  const saveEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evName.trim()) return setEvError('Event name is required.')
    if (!evDate) return setEvError('Event date is required.')
    setEvBusy(true)
    try {
      const ev: CertificateEvent = {
        id: editingEvent?.id ?? uid(),
        name: evName.trim(),
        date: evDate,
        unitId: evUnit,
        createdBy: editingEvent?.createdBy ?? (user?.fullName ?? ''),
        createdAt: editingEvent?.createdAt ?? new Date().toISOString(),
      }
      await saveCertEvent(ev, !editingEvent)
      setEventModal(false)
      if (!editingEvent) setSelectedEventId(ev.id)
    } catch {
      /* toasted */
    } finally {
      setEvBusy(false)
    }
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const generate = async () => {
    if (!event) return
    const chosen = eligible.filter((m) => selected.has(m.id))
    if (!chosen.length) {
      toast('Select at least one member first.', true)
      return
    }
    setBusy(true)
    try {
      exportCertificates(
        chosen.map((m) => ({
          memberName: m.fullName,
          fatherName: m.fatherName,
          eventName: event.name,
          eventDate: fmtDate(event.date),
          unitLabel: unitName(event.unitId),
          grId: m.grId,
        })),
      )
      await addCertRecords(
        event,
        chosen.map((m) => ({
          id: uid(),
          eventId: event.id,
          memberId: m.id,
          memberName: m.fullName,
          generatedBy: user?.fullName ?? '',
          generatedAt: new Date().toISOString(),
        })),
      )
      setSelected(new Set())
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Recognition &amp; events</p>
          <h1>E-Certificates</h1>
          <p>Create an event, select participants, and generate polished A4 landscape certificates.</p>
        </div>
        <button className="button primary" onClick={() => openEventModal(null)}>
          ＋ Create event
        </button>
      </div>

      <div className="grid attendance-layout">
        <article className="card side-card">
          <div className="card-title">
            <div>
              <h3>Certificate events</h3>
              <small>{events.length} event{events.length === 1 ? '' : 's'} in your scope</small>
            </div>
          </div>
          {events.length === 0 && (
            <div className="empty-state">No events yet — create the first one to start issuing certificates.</div>
          )}
          {events.map((e) => {
            const count = data.certRecords.filter((r) => r.eventId === e.id).length
            return (
              <div
                key={e.id}
                className={`session-row clickable${event?.id === e.id ? ' selected' : ''}`}
                onClick={() => setSelectedEventId(e.id)}
              >
                <div className="session-date">
                  {e.date.slice(8, 10)}
                  <small>{new Date(e.date + 'T00:00:00').toLocaleString('en', { month: 'short' })}</small>
                </div>
                <div>
                  <b>{e.name}</b>
                  <span>{unitName(e.unitId)} · {fmtDate(e.date)}</span>
                </div>
                <span className={`tag ${count ? 'active' : 'inactive'}`}>
                  {count ? `${count} issued` : 'None yet'}
                </span>
              </div>
            )
          })}
        </article>

        <article className="card attendance-sheet">
          {!event ? (
            <div className="empty-state">Create an event to select members and generate certificates.</div>
          ) : (
            <>
              <header>
                <div>
                  <h3>{event.name}</h3>
                  <p>
                    {unitName(event.unitId)} · {fmtDate(event.date)} · created by {event.createdBy || '—'}
                  </p>
                </div>
                <span className="tag rank">{selected.size} selected</span>
              </header>
              <div className="toolbar" style={{ marginTop: 6 }}>
                <div className="search">
                  <input
                    placeholder="Search eligible members…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <button
                  className="button secondary"
                  onClick={() =>
                    setSelected(
                      selected.size === eligible.length
                        ? new Set()
                        : new Set(eligible.map((m) => m.id)),
                    )
                  }
                >
                  {selected.size === eligible.length && eligible.length > 0 ? 'Clear all' : 'Select all'}
                </button>
              </div>
              <div>
                {eligible.length === 0 && (
                  <div className="empty-state">No eligible active members in {unitName(event.unitId)}.</div>
                )}
                {eligible.map((m) => (
                  <label className="attendance-person selectable" key={m.id}>
                    <input
                      type="checkbox"
                      checked={selected.has(m.id)}
                      onChange={() => toggle(m.id)}
                      aria-label={`Select ${m.fullName}`}
                    />
                    <MiniAvatar name={m.fullName} photo={m.photoDataUrl} />
                    <div>
                      <b>{m.fullName}</b>
                      <small>S/O {m.fatherName || '—'} · {m.grId} · {currentRank(m)}</small>
                    </div>
                  </label>
                ))}
              </div>
              <div className="attendance-actions" style={{ flexWrap: 'wrap' }}>
                <button className="button gold" disabled={busy || selected.size === 0} onClick={() => void generate()}>
                  {busy ? <span className="spinner dark" /> : `✮ Generate ${selected.size || ''} certificate${selected.size === 1 ? '' : 's'} (PDF)`}
                </button>
                <span style={{ flex: 1 }} />
                <button className="button secondary" onClick={() => openEventModal(event)}>✎ Edit event</button>
                <button className="button danger" onClick={() => setDeletingEvent(event)}>Delete</button>
              </div>

              {eventHistory.length > 0 && (
                <>
                  <div className="card-title" style={{ marginTop: 20 }}>
                    <div>
                      <h3>Generation history</h3>
                      <small>{eventHistory.length} certificate{eventHistory.length === 1 ? '' : 's'} issued for this event</small>
                    </div>
                  </div>
                  {eventHistory.slice(0, 10).map((r) => (
                    <div className="session-row" key={r.id}>
                      <MiniAvatar name={r.memberName} size={26} />
                      <div>
                        <b>{r.memberName}</b>
                        <span>Issued by {r.generatedBy || '—'} · {fmtDateTime(r.generatedAt)}</span>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </article>
      </div>

      <Modal
        open={eventModal}
        onClose={() => setEventModal(false)}
        title={editingEvent ? `Edit ${editingEvent.name}` : 'Create certificate event'}
        subtitle="Certificates carry the event name and date automatically."
        onSubmit={saveEvent}
        footer={
          <>
            <button type="button" className="button secondary" onClick={() => setEventModal(false)}>Cancel</button>
            <button className="button primary" disabled={evBusy}>
              {evBusy ? <span className="spinner" /> : editingEvent ? 'Save changes' : 'Create event'}
            </button>
          </>
        }
      >
        <div className="form-grid">
          {evError && <div className="form-error">{evError}</div>}
          <label className="span2">
            Event name *
            <input required value={evName} placeholder="e.g. Annual Winter Camp 2026" onChange={(e) => setEvName(e.target.value)} />
          </label>
          <label>
            Event date *
            <input type="date" required value={evDate} onChange={(e) => setEvDate(e.target.value)} />
          </label>
          <label>
            Unit *
            <select value={evUnit} disabled={Boolean(scopeUnit)} onChange={(e) => setEvUnit(e.target.value as typeof evUnit)}>
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEvent)}
        title="Delete certificate event"
        body={
          <>
            Delete <b>{deletingEvent?.name}</b> and its generation history (
            {deletingEvent ? data.certRecords.filter((r) => r.eventId === deletingEvent.id).length : 0} records)?
            Already-downloaded PDFs are unaffected.
          </>
        }
        onCancel={() => setDeletingEvent(null)}
        onConfirm={async () => {
          if (deletingEvent) {
            await deleteCertEvent(deletingEvent)
            setSelectedEventId('')
          }
          setDeletingEvent(null)
        }}
      />
    </section>
  )
}
