import React, { useEffect, useMemo, useState } from 'react'
import { MemberModal } from '../components/MemberModal'
import { RankBadgeModal } from '../components/RankBadgeModal'
import { Modal } from '../components/ui'
import { RANKS, TRANSFER_TARGETS, unitById, unitName } from '../lib/constants'
import { exportMemberCards } from '../lib/exporters'
import { memberQrDataUrl } from '../lib/qr'
import { ageFromDob, currentRank, fmtDate, initials, todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'

export function MemberProfilePage() {
  const { user, data, route, navigate, scopeUnit, toast, transferMember } = useApp()
  const [editOpen, setEditOpen] = useState(false)
  const [rankOpen, setRankOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [qr, setQr] = useState('')

  // transfer form state
  const [tGrouping, setTGrouping] = useState('')
  const [tRank, setTRank] = useState('')
  const [tDate, setTDate] = useState(todayIso())
  const [tNote, setTNote] = useState('')
  const [tBusy, setTBusy] = useState(false)
  const [tError, setTError] = useState('')

  const member = useMemo(
    () => data.members.find((m) => m.grId === route.param || m.id === route.param),
    [data.members, route.param],
  )

  useEffect(() => {
    if (member) void memberQrDataUrl(member.grId, 200).then(setQr)
  }, [member])

  const targetUnit = member ? TRANSFER_TARGETS[member.unitId][0] ?? null : null

  useEffect(() => {
    if (!transferOpen || !targetUnit) return
    setTGrouping('')
    setTRank(RANKS[targetUnit][0] ?? '')
    setTDate(todayIso())
    setTNote('')
    setTError('')
    setTBusy(false)
  }, [transferOpen, targetUnit])

  if (!member) {
    return (
      <section className="page active">
        <button className="back-link" onClick={() => navigate('members')}>← Back to members</button>
        <div className="card empty-state">
          Member not found in your scope. They may belong to another unit, or the record was deleted.
        </div>
      </section>
    )
  }

  if (scopeUnit && member.unitId !== scopeUnit) {
    return (
      <section className="page active">
        <button className="back-link" onClick={() => navigate('members')}>← Back to members</button>
        <div className="card empty-state">
          This member belongs to {unitName(member.unitId)} — outside your unit scope.
        </div>
      </section>
    )
  }

  const unit = unitById(member.unitId)
  const grouping = data.groupings.find((g) => g.id === member.groupingId)
  const rank = currentRank(member)
  const age = ageFromDob(member.dob)

  const sessionsById = new Map(data.sessions.map((s) => [s.id, s]))
  const records = data.attendance.filter((a) => a.memberId === member.id)
  const attended = records.filter((r) => r.status === 'Present' || r.status === 'Late').length
  const pct = records.length ? Math.round((attended / records.length) * 100) : null

  /** Unified progression timeline: ranks + transfers + grouping moves, newest first. */
  const timeline = useMemo(() => {
    const items: { key: string; date: string; title: string; sub: string; kind: 'rank' | 'transfer' | 'grouping' }[] = []
    for (const h of member.rankHistory) {
      items.push({
        key: h.id, date: h.date, kind: 'rank',
        title: h.rank,
        sub: [
          h.prevRank ? `from ${h.prevRank}` : null,
          h.unitId ? unitName(h.unitId) : null,
          h.actorName ? `by ${h.actorName}` : null,
          h.note ?? null,
        ].filter(Boolean).join(' · '),
      })
    }
    for (const t of member.transferHistory) {
      items.push({
        key: t.id, date: t.date, kind: 'transfer',
        title: `Transferred from ${unitName(t.fromUnit)} to ${unitName(t.toUnit)}`,
        sub: [`as ${t.toRank}`, t.actorName ? `by ${t.actorName}` : null, t.note ?? null].filter(Boolean).join(' · '),
      })
    }
    for (const g of member.groupingHistory) {
      items.push({
        key: g.id, date: g.date, kind: 'grouping',
        title: `Moved to ${g.toGrouping || 'Unassigned'} ${unitById(g.unitId)?.groupingLabel ?? ''}`,
        sub: [`from ${g.fromGrouping || 'Unassigned'}`, g.actorName ? `by ${g.actorName}` : null, g.note ?? null].filter(Boolean).join(' · '),
      })
    }
    return items.sort((a, b) => b.date.localeCompare(a.date))
  }, [member])

  const badges = [...member.badges].sort((a, b) => b.date.localeCompare(a.date))

  const downloadCard = async () => {
    await exportMemberCards([
      {
        member,
        unitLabel: unit?.name ?? '',
        groupingLabel: grouping ? `${grouping.name} ${unit?.groupingLabel}` : 'Unassigned',
        rank,
      },
    ])
    toast('Digital member card PDF downloaded.')
  }

  const doTransfer = async () => {
    if (!targetUnit) return
    if (!tRank) return setTError('Select the starting rank in the new unit.')
    if (!tDate) return setTError('Effective date is required.')
    setTBusy(true)
    try {
      await transferMember(
        member,
        {
          id: uid(),
          fromUnit: member.unitId,
          toUnit: targetUnit,
          date: tDate,
          actorName: user?.fullName ?? '',
          fromRank: rank,
          toRank: tRank,
          note: tNote.trim() || undefined,
        },
        tGrouping || null,
        tRank,
      )
      setTransferOpen(false)
    } catch {
      /* toasted */
    } finally {
      setTBusy(false)
    }
  }

  const doc = member.document
  const targetGroupings = targetUnit
    ? data.groupings.filter((g) => !g.archivedAt && g.unitId === targetUnit)
    : []

  return (
    <section className="page active">
      <button className="back-link" onClick={() => navigate('members')}>← Back to members</button>
      <div className="page-header">
        <div>
          <p className="eyebrow">Member profile · {member.grId}</p>
          <h1>{member.fullName}</h1>
          <p>
            S/O {member.fatherName || '—'} · {unit?.name} ·{' '}
            {grouping ? `${grouping.name} ${unit?.groupingLabel}` : 'Unassigned'} ·{' '}
            {member.archivedAt
              ? <span className="tag inactive">Archived</span>
              : <span className={`tag ${member.status.toLowerCase()}`}>{member.status}</span>}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="button secondary" onClick={() => setEditOpen(true)}>✎ Edit profile</button>
          {targetUnit && !member.archivedAt && (
            <button className="button secondary" onClick={() => setTransferOpen(true)}>
              ⇗ Transfer to {unitName(targetUnit)}
            </button>
          )}
          <button className="button primary" onClick={() => setRankOpen(true)}>✦ Update rank / badge</button>
        </div>
      </div>

      <div className="grid profile-layout">
        <div style={{ display: 'grid', gap: 17 }}>
          <article className="card">
            <div className="profile-hero">
              <span className="big-avatar">
                {member.photoDataUrl ? <img src={member.photoDataUrl} alt="" /> : initials(member.fullName)}
              </span>
              <div>
                <h2>{member.fullName}</h2>
                <p>S/O {member.fatherName || '—'}</p>
                <p style={{ marginTop: 8 }}>
                  <span className="tag rank">{rank}</span>{' '}
                  {pct != null && <span className="tag active">{pct}% attendance</span>}
                </p>
              </div>
            </div>
            <div className="detail-grid">
              <div><small>GR ID</small><b>{member.grId}</b></div>
              <div><small>CNIC / B-Form</small><b>{member.cnic || '—'}</b></div>
              <div><small>Date of birth</small><b>{fmtDate(member.dob)}{age != null ? ` · ${age} yrs` : ''}</b></div>
              <div><small>Member since</small><b>{fmtDate(member.memberSince)}</b></div>
              <div><small>Gender</small><b>{member.gender}</b></div>
              <div><small>Blood group</small><b>{member.bloodGroup}</b></div>
              <div><small>Phone</small><b>{member.phone || '—'}</b></div>
              <div><small>Guardian phone</small><b>{member.guardianPhone || '—'}</b></div>
              <div><small>Email</small><b>{member.email || '—'}</b></div>
              <div><small>School / institution</small><b>{member.school || '—'}</b></div>
              <div><small>Address</small><b>{member.address || '—'}</b></div>
              <div>
                <small>Transfer history</small>
                <b>
                  {member.transferHistory.length
                    ? member.transferHistory.map((t) => `${unitName(t.fromUnit)} → ${unitName(t.toUnit)}`).join(', ')
                    : 'None'}
                </b>
              </div>
            </div>
            {member.archivedAt && (
              <div style={{ padding: '14px 22px' }}>
                <div className="form-error" style={{ gridColumn: 'auto' }}>
                  Archived {fmtDate(member.archivedAt.slice(0, 10))} by {member.archivedBy || '—'}
                  {member.archiveReason ? ` — ${member.archiveReason}` : ''}
                </div>
              </div>
            )}
            {doc?.dataUrl && (
              <>
                <div style={{ padding: '16px 22px 8px' }}>
                  <small style={{ color: 'var(--muted)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '.8px', fontWeight: 800 }}>
                    CNIC / B-Form document — {doc.name}
                  </small>
                </div>
                <div className="doc-preview">
                  {doc.type === 'application/pdf' ? (
                    <iframe title="CNIC / B-Form document" src={doc.dataUrl} />
                  ) : (
                    <img src={doc.dataUrl} alt="CNIC / B-Form document" />
                  )}
                </div>
              </>
            )}
          </article>

          <article className="digital-card">
            <header>
              <span>ISMAILI ALYABAD SCOUT GROUP</span>
              <b>Member card</b>
            </header>
            <div className="card-person">
              <div className="photo">
                {member.photoDataUrl ? <img src={member.photoDataUrl} alt="" /> : initials(member.fullName)}
              </div>
              <div>
                <h3>{member.fullName}</h3>
                <p>S/O {member.fatherName || '—'}</p>
                <p>{member.grId} · {rank}</p>
                <p>{unit?.name} · {grouping ? `${grouping.name} ${unit?.groupingLabel}` : 'Unassigned'}</p>
              </div>
            </div>
            <footer>Verified scout identity</footer>
            <i className="qr">{qr && <img src={qr} alt={`QR code for ${member.grId}`} />}</i>
          </article>
          <button className="button gold" onClick={() => void downloadCard()}>
            ▣ Download printable card (PDF)
          </button>
        </div>

        <div style={{ display: 'grid', gap: 17 }}>
          <article className="card rank-card">
            <div className="card-title">
              <div>
                <h3>Progression timeline</h3>
                <small>Ranks, transfers and grouping history — nothing is ever lost</small>
              </div>
              <span className="tag rank">Current: {rank}</span>
            </div>
            <div className="timeline">
              {timeline.map((t, i) => (
                <article key={t.key} className={t.kind === 'transfer' ? 'milestone' : ''}>
                  <h4>
                    {t.kind === 'transfer' ? '⇗ ' : t.kind === 'grouping' ? '⌘ ' : ''}
                    {t.title} {i === 0 && t.kind === 'rank' && <span className="tag active">Current</span>}
                  </h4>
                  <p>{fmtDate(t.date)}{t.sub ? ` · ${t.sub}` : ''}</p>
                </article>
              ))}
              <article>
                <h4>Joined Alyabad Scouts</h4>
                <p>{fmtDate(member.memberSince)} · {member.transferHistory.length ? unitName(member.transferHistory[0]!.fromUnit) : unit?.name}</p>
              </article>
            </div>
          </article>

          <article className="card rank-card">
            <div className="card-title">
              <div>
                <h3>Badge collection</h3>
                <small>{badges.length} qualification{badges.length === 1 ? '' : 's'} on record</small>
              </div>
            </div>
            {badges.length === 0 ? (
              <div className="empty-state">No badges recorded yet.</div>
            ) : (
              <div className="badge-gallery">
                {badges.map((b) => (
                  <div className="badge-item" key={b.id}>
                    <div className="badge-mark">✦</div>
                    <b>{b.badge}</b>
                    <span>{b.category ? `${b.category} · ` : ''}Awarded {fmtDate(b.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="card rank-card">
            <div className="card-title">
              <div>
                <h3>Attendance record</h3>
                <small>{records.length} duty session{records.length === 1 ? '' : 's'} on record</small>
              </div>
              {pct != null && <span className="tag active">{pct}%</span>}
            </div>
            {records.length === 0 ? (
              <div className="empty-state">No attendance records yet.</div>
            ) : (
              [...records]
                .sort((a, b) => (sessionsById.get(b.sessionId)?.date ?? '').localeCompare(sessionsById.get(a.sessionId)?.date ?? ''))
                .slice(0, 8)
                .map((r) => {
                  const s = sessionsById.get(r.sessionId)
                  if (!s) return null
                  return (
                    <div className="session-row" key={r.sessionId}>
                      <div className="session-date">
                        {s.date.slice(8, 10)}
                        <small>{new Date(s.date + 'T00:00:00').toLocaleString('en', { month: 'short' })}</small>
                      </div>
                      <div>
                        <b>{s.dutyType}</b>
                        <span>{unitName(s.unitId)} · {s.time}</span>
                      </div>
                      <span className={`tag ${r.status === 'Present' ? 'active' : r.status === 'Absent' ? 'danger' : r.status === 'Late' ? 'inactive' : 'transferred'}`}>
                        {r.status}
                      </span>
                    </div>
                  )
                })
            )}
          </article>
        </div>
      </div>

      <MemberModal open={editOpen} onClose={() => setEditOpen(false)} existing={member} />
      <RankBadgeModal open={rankOpen} onClose={() => setRankOpen(false)} member={member} />

      {targetUnit && (
        <Modal
          open={transferOpen}
          onClose={() => setTransferOpen(false)}
          title={`Transfer to ${unitName(targetUnit)}`}
          subtitle="One identity, full history — old unit records stay visible on this profile."
          onSubmit={(e) => { e.preventDefault(); void doTransfer() }}
          footer={
            <>
              <button type="button" className="button secondary" onClick={() => setTransferOpen(false)}>Cancel</button>
              <button className="button primary" disabled={tBusy}>
                {tBusy ? <span className="spinner" /> : `Transfer to ${unitName(targetUnit)}`}
              </button>
            </>
          }
        >
          <div className="form-grid">
            {tError && <div className="form-error">{tError}</div>}
            <label>
              From
              <input disabled value={`${unitName(member.unitId)} · ${rank}`} />
            </label>
            <label>
              To unit
              <input disabled value={unitName(targetUnit)} />
            </label>
            <label>
              New {unitById(targetUnit)?.groupingLabel} (optional)
              <select value={tGrouping} onChange={(e) => setTGrouping(e.target.value)}>
                <option value="">Unassigned</option>
                {targetGroupings.map((g) => (
                  <option key={g.id} value={g.id}>{g.name} {unitById(targetUnit)?.groupingLabel}</option>
                ))}
              </select>
            </label>
            <label>
              Starting rank in {unitName(targetUnit)} *
              <select value={tRank} onChange={(e) => setTRank(e.target.value)}>
                {RANKS[targetUnit].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Effective date *
              <input type="date" value={tDate} max={todayIso()} onChange={(e) => setTDate(e.target.value)} />
            </label>
            <label>
              Note (optional)
              <input value={tNote} placeholder="e.g. Age progression" onChange={(e) => setTNote(e.target.value)} />
            </label>
            <small className="span2" style={{ color: 'var(--muted)', fontSize: 10 }}>
              All historical {unitName(member.unitId)} records — ranks, badges, attendance and grouping
              history — remain on this profile. The member appears in the {unitName(targetUnit)} active
              roster from the effective date, and the transfer is written to the activity log.
            </small>
          </div>
        </Modal>
      )}
    </section>
  )
}
