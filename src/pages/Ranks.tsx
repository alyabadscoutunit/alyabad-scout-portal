import React, { useMemo, useState } from 'react'
import { RankBadgeModal } from '../components/RankBadgeModal'
import { Modal } from '../components/ui'
import { BADGES, UNITS, unitById, unitName } from '../lib/constants'
import { currentRank, fmtDate } from '../lib/util'
import { useApp } from '../state/AppContext'

export function RanksPage() {
  const { data, scopeUnit } = useApp()
  const [modalOpen, setModalOpen] = useState(false)
  const [browseOpen, setBrowseOpen] = useState(false)
  const [memberId, setMemberId] = useState('')

  const members = useMemo(
    () =>
      data.members
        .filter((m) => !scopeUnit || m.unitId === scopeUnit)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.members, scopeUnit],
  )
  const member = members.find((m) => m.id === memberId) ?? members[0] ?? null
  const history = member ? [...member.rankHistory].sort((a, b) => b.date.localeCompare(a.date)) : []

  /** Most recent badge awards across the visible scope. */
  const recentBadges = useMemo(() => {
    const all = members.flatMap((m) => m.badges.map((b) => ({ ...b, member: m })))
    return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  }, [members])

  const marks = ['♜', '♧', '⌂', '✦', '☼', '⚑']

  const catalogUnits = scopeUnit ? UNITS.filter((u) => u.id === scopeUnit) : UNITS

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Growth &amp; recognition</p>
          <h1>Ranks &amp; badges</h1>
          <p>Celebrate progress while retaining an accurate development history.</p>
        </div>
        <button className="button primary" onClick={() => setModalOpen(true)}>
          ＋ Update rank / badge
        </button>
      </div>

      <div className="grid rank-layout">
        <article className="card rank-card">
          <div className="card-title">
            <div>
              <h3>Member progression</h3>
              <small>{member ? `${member.fullName} · ${member.grId}` : 'No members in scope'}</small>
            </div>
            {member && <span className="tag rank">Current: {currentRank(member)}</span>}
          </div>
          <select
            className="filter"
            style={{ width: '100%', marginBottom: 14 }}
            value={member?.id ?? ''}
            onChange={(e) => setMemberId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} · {m.grId} · {unitName(m.unitId)}
              </option>
            ))}
          </select>
          {member && (
            <div className="timeline">
              {history.map((h, i) => (
                <article key={h.id}>
                  <h4>
                    {h.rank} {i === 0 && <span className="tag active">Current</span>}
                  </h4>
                  <p>
                    {i === history.length - 1 ? 'Started as' : 'Promoted'} {fmtDate(h.date)}
                    {h.note ? ` · ${h.note}` : ''}
                  </p>
                </article>
              ))}
              <article>
                <h4>Joined Alyabad Scouts</h4>
                <p>
                  {fmtDate(member.memberSince)} ·{' '}
                  {data.groupings.find((g) => g.id === member.groupingId)?.name ?? unitName(member.unitId)}
                </p>
              </article>
            </div>
          )}
        </article>

        <article className="card rank-card">
          <div className="card-title">
            <div>
              <h3>Badge collection</h3>
              <small>Recent qualifications across the group</small>
            </div>
            <button className="button secondary" onClick={() => setBrowseOpen(true)}>
              Browse all
            </button>
          </div>
          {recentBadges.length === 0 ? (
            <div className="empty-state">No badges awarded yet — award the first one.</div>
          ) : (
            <div className="badge-gallery">
              {recentBadges.map((b, i) => (
                <div className="badge-item" key={b.id}>
                  <div className="badge-mark">{marks[i % marks.length]}</div>
                  <b>{b.badge}</b>
                  <span>
                    {b.member.fullName} · {b.year}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      <RankBadgeModal open={modalOpen} onClose={() => setModalOpen(false)} member={member} />

      <Modal
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        wide
        title="Badge catalog"
        subtitle="Hardcoded per-unit catalogs, plus badges added in this portal."
      >
        {catalogUnits.map((u) => {
          const custom = data.customBadges.filter((b) => b.unitId === u.id)
          const holders = (name: string) =>
            members.filter((m) => m.unitId === u.id && m.badges.some((b) => b.badge === name)).length
          return (
            <div key={u.id} style={{ marginBottom: 18 }}>
              <div className="form-section" style={{ marginBottom: 10 }}>
                {u.icon} {u.name} — {BADGES[u.id].length + custom.length} badges
              </div>
              <div className="chip-set">
                {BADGES[u.id].map((b) => (
                  <span className="chip" key={b} title={`${holders(b)} holder(s)`}>
                    {b}{holders(b) > 0 ? ` · ${holders(b)}` : ''}
                  </span>
                ))}
                {custom.map((b) => (
                  <span className="chip" key={b.id} style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }} title="Custom badge added in the portal">
                    {b.name}{holders(b.name) > 0 ? ` · ${holders(b.name)}` : ''}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </Modal>
    </section>
  )
}
