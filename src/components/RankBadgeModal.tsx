import React, { useEffect, useMemo, useState } from 'react'
import { BADGES, RANKS, unitById } from '../lib/constants'
import type { Member } from '../lib/types'
import { currentRank, todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'
import { Modal } from './ui'

interface BadgeRow {
  key: string
  badge: string
  year: number
}

/**
 * Update rank OR award badges (FR-R1/R2 + multi-badge requirement):
 * badge mode supports any number of dropdown rows added on the same screen,
 * plus adding a brand-new badge name into the unit's catalog on the fly.
 */
export function RankBadgeModal({
  open,
  onClose,
  member: presetMember,
}: {
  open: boolean
  onClose: () => void
  member?: Member | null
}) {
  const { data, scopeUnit, addRankEntry, addBadges, addCustomBadge, toast } = useApp()

  const members = useMemo(
    () =>
      data.members
        .filter((m) => !scopeUnit || m.unitId === scopeUnit)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.members, scopeUnit],
  )

  const [memberId, setMemberId] = useState('')
  const [mode, setMode] = useState<'rank' | 'badge'>('rank')
  const [rank, setRank] = useState('')
  const [date, setDate] = useState(todayIso())
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<BadgeRow[]>([])
  const [newBadge, setNewBadge] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const member = members.find((m) => m.id === memberId) ?? null
  const year = new Date().getFullYear()

  useEffect(() => {
    if (!open) return
    const first = presetMember ?? members[0] ?? null
    setMemberId(first?.id ?? '')
    setMode('rank')
    setDate(todayIso())
    setNote('')
    setNewBadge('')
    setError('')
    setBusy(false)
    setRows([{ key: uid(), badge: '', year }])
    setRank('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetMember?.id])

  /** Unit-specific catalog: hardcoded list + custom badges added in the portal. */
  const catalog = useMemo(() => {
    if (!member) return []
    const custom = data.customBadges.filter((b) => b.unitId === member.unitId).map((b) => b.name)
    return [...BADGES[member.unitId], ...custom]
  }, [member, data.customBadges])

  const ranks = member ? RANKS[member.unitId] : []
  const memberCurrent = member ? currentRank(member) : '—'

  useEffect(() => {
    // default the rank dropdown to the next step of the ladder
    if (!member) return
    const idx = ranks.indexOf(memberCurrent)
    setRank(ranks[Math.min(idx + 1, ranks.length - 1)] ?? ranks[0] ?? '')
    setRows([{ key: uid(), badge: '', year }])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId, open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!member) return setError('Select a member first.')
    if (!date) return setError('Effective date is required.')

    if (mode === 'rank') {
      if (!rank) return setError('Select a rank.')
      if (rank === memberCurrent) return setError(`${member.fullName} already holds the rank “${rank}”.`)
      setBusy(true)
      try {
        await addRankEntry(member, { id: uid(), rank, date, note: note.trim() || undefined })
        onClose()
      } catch {
        /* toasted */
      } finally {
        setBusy(false)
      }
    } else {
      const chosen = rows.filter((r) => r.badge)
      if (!chosen.length) return setError('Select at least one badge to award.')
      const dupes = chosen.filter((r) => member.badges.some((b) => b.badge === r.badge))
      if (dupes.length)
        return setError(`${member.fullName} already holds: ${dupes.map((d) => d.badge).join(', ')}.`)
      const seen = new Set<string>()
      for (const r of chosen) {
        if (seen.has(r.badge)) return setError(`“${r.badge}” is selected more than once.`)
        seen.add(r.badge)
      }
      setBusy(true)
      try {
        await addBadges(
          member,
          chosen.map((r) => ({ id: uid(), badge: r.badge, year: r.year, date })),
        )
        onClose()
      } catch {
        /* toasted */
      } finally {
        setBusy(false)
      }
    }
  }

  const addNewBadgeToCatalog = async () => {
    const name = newBadge.trim()
    if (!member) return
    if (!name) return setError('Type the new badge name first.')
    if (catalog.some((b) => b.toLowerCase() === name.toLowerCase()))
      return setError(`“${name}” is already in the ${unitById(member.unitId)?.name} catalog.`)
    try {
      await addCustomBadge(member.unitId, name)
      setNewBadge('')
      // put it straight into the first empty row
      setRows((prev) => {
        const i = prev.findIndex((r) => !r.badge)
        if (i === -1) return [...prev, { key: uid(), badge: name, year }]
        const next = [...prev]
        next[i] = { ...next[i]!, badge: name }
        return next
      })
    } catch {
      /* toasted */
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update rank or badge"
      subtitle="A new entry will appear in the member's history."
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <span className="spinner" /> : mode === 'rank' ? 'Save rank update' : 'Award badges'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {error && <div className="form-error">{error}</div>}
        <label>
          Member
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} · {m.grId}
              </option>
            ))}
          </select>
        </label>
        <label>
          Update type
          <select value={mode} onChange={(e) => setMode(e.target.value as 'rank' | 'badge')}>
            <option value="rank">Rank update</option>
            <option value="badge">Award badge(s)</option>
          </select>
        </label>

        {mode === 'rank' ? (
          <>
            <label>
              New rank
              <select value={rank} onChange={(e) => setRank(e.target.value)}>
                {ranks.map((r) => (
                  <option key={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Effective date
              <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="span2">
              Note (optional)
              <input
                value={note}
                placeholder="e.g. Leadership readiness review"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {member && (
              <small className="span2" style={{ color: 'var(--muted)', fontSize: 10 }}>
                Current rank: <b>{memberCurrent}</b> — the latest entry always displays as the current rank.
              </small>
            )}
          </>
        ) : (
          <>
            <div className="badge-rows">
              {rows.map((row, i) => (
                <div className="badge-row" key={row.key}>
                  <select
                    aria-label={`Badge ${i + 1}`}
                    value={row.badge}
                    onChange={(e) =>
                      setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, badge: e.target.value } : r)))
                    }
                  >
                    <option value="">Select badge…</option>
                    {catalog.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Year of qualification"
                    min={2000}
                    max={year}
                    value={row.year}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) => (r.key === row.key ? { ...r, year: Number(e.target.value) } : r)),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="remove"
                    aria-label="Remove badge row"
                    disabled={rows.length === 1}
                    onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="add-row"
                onClick={() => setRows((prev) => [...prev, { key: uid(), badge: '', year }])}
              >
                ＋ Add another badge
              </button>
            </div>
            <label>
              Awarded date
              <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label>
              New badge for {member ? unitById(member.unitId)?.name : 'unit'} catalog
              <div style={{ display: 'flex', gap: 7 }}>
                <input
                  value={newBadge}
                  placeholder="e.g. Astronomy"
                  onChange={(e) => setNewBadge(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void addNewBadgeToCatalog()
                    }
                  }}
                />
                <button
                  type="button"
                  className="button gold"
                  style={{ marginTop: 5, whiteSpace: 'nowrap' }}
                  onClick={() => void addNewBadgeToCatalog()}
                >
                  Add
                </button>
              </div>
            </label>
          </>
        )}
      </div>
    </Modal>
  )
}
