import React, { useEffect, useMemo, useState } from 'react'
import { MemberModal } from '../components/MemberModal'
import { RankBadgeModal } from '../components/RankBadgeModal'
import { can, unitById, unitName } from '../lib/constants'
import { exportMemberCards } from '../lib/exporters'
import { memberQrDataUrl } from '../lib/qr'
import { scopeData } from '../lib/stats'
import { ageFromDob, currentRank, fmtDate, initials } from '../lib/util'
import { useApp } from '../state/AppContext'

export function MemberProfilePage() {
  const { user, data, route, navigate, scopeUnit, toast } = useApp()
  const [editOpen, setEditOpen] = useState(false)
  const [rankOpen, setRankOpen] = useState(false)
  const [qr, setQr] = useState('')

  const member = useMemo(
    () => data.members.find((m) => m.grId === route.param || m.id === route.param),
    [data.members, route.param],
  )

  useEffect(() => {
    if (member) void memberQrDataUrl(member.grId, 200).then(setQr)
  }, [member])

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

  const history = [...member.rankHistory].sort((a, b) => b.date.localeCompare(a.date))
  const badges = [...member.badges].sort((a, b) => b.year - a.year)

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

  const doc = member.document

  return (
    <section className="page active">
      <button className="back-link" onClick={() => navigate('members')}>← Back to members</button>
      <div className="page-header">
        <div>
          <p className="eyebrow">Member profile · {member.grId}</p>
          <h1>{member.fullName}</h1>
          <p>
            {unit?.name} · {grouping ? `${grouping.name} ${unit?.groupingLabel}` : 'Unassigned'} ·{' '}
            <span className={`tag ${member.status.toLowerCase()}`}>{member.status}</span>
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="button secondary" onClick={() => setEditOpen(true)}>✎ Edit profile</button>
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
              <div><small>School / institution</small><b>{member.school || '—'}</b></div>
              <div><small>Address</small><b>{member.address || '—'}</b></div>
            </div>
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
              <span>ALYABAD SCOUT GROUP</span>
              <b>Member card</b>
            </header>
            <div className="card-person">
              <div className="photo">
                {member.photoDataUrl ? <img src={member.photoDataUrl} alt="" /> : initials(member.fullName)}
              </div>
              <div>
                <h3>{member.fullName}</h3>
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
                <h3>Rank progression</h3>
                <small>{member.fullName} · {member.grId}</small>
              </div>
              <span className="tag rank">Current: {rank}</span>
            </div>
            <div className="timeline">
              {history.map((h, i) => (
                <article key={h.id}>
                  <h4>
                    {h.rank} {i === 0 && <span className="tag active">Current</span>}
                  </h4>
                  <p>
                    {i === history.length - 1 ? 'Joined' : 'Promoted'} {fmtDate(h.date)}
                    {h.note ? ` · ${h.note}` : ''}
                  </p>
                </article>
              ))}
              <article>
                <h4>Joined Alyabad Scouts</h4>
                <p>{fmtDate(member.memberSince)} · {unit?.name}</p>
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
                    <span>Qualified {b.year}</span>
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
    </section>
  )
}
