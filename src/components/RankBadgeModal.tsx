import React, { useEffect, useMemo, useState } from 'react'
import { BADGE_CATALOG, CUSTOM_BADGE_CATEGORY, RANKS, unitById } from '../lib/constants'
import type { Member } from '../lib/types'
import { currentRank, todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'
import { Modal } from './ui'

interface BadgeRow {
  key: string
  badge: string
  date: string // full award date (spec §5)
}

/**
 * Update rank OR award badges:
 *  - ranks are unit-specific ladders (spec §4) with provenance (actor, previous rank)
 *  - badges come from the official categorized catalog + portal custom badges,
 *    awarded with a full date, any number of rows at once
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
  const { user, data, scopeUnit, addRankEntry, addBadges, addCustomBadge } = useApp()

  const members = useMemo(
    () =>
      data.members
        .filter((m) => !m.archivedAt)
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
    setRows([{ key: uid(), badge: '', date: todayIso() }])
    setRank('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetMember?.id])

  /** Categorized catalog for the member's unit: official categories + custom. */
  const catalog = useMemo(() => {
    if (!member) return []
    const cats = BADGE_CATALOG[member.unitId].map((c) => ({ ...c }))
    const custom = data.customBadges.filter((b) => b.unitId === member.unitId).map((b) => b.name)
    if (custom.length) cats.push({ name: CUSTOM_BADGE_CATEGORY, badges: custom })
    return cats
  }, [member, data.customBadges])

  const categoryOf = (badgeName: string): string =>
    catalog.find((c) => c.badges.includes(badgeName))?.name ?? ''

  const flatCatalog = catalog.flatMap((c) => c.badges)
  const ranks = member ? RANKS[member.unitId] : []
  const memberCurrent = member ? currentRank(member) : '—'

  useEffect(() => {
    if (!member) return
    const idx = ranks.indexOf(memberCurrent)
    setRank(ranks[Math.min(idx + 1, ranks.length - 1)] ?? ranks[0] ?? '')
    setRows([{ key: uid(), badge: '', date: todayIso() }])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId, open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!member) return setError('Select a member first.')

    if (mode === 'rank') {
      if (!rank) return setError('Select a rank.')
      if (!date) return setError('Effective date is required.')
      if (rank === memberCurrent) return setError(`${member.fullName} already holds the rank “${rank}”.`)
      setBusy(true)
      try {
        await addRankEntry(member, {
          id: uid(),
          rank,
          date,
          unitId: member.unitId,
          prevRank: memberCurrent === '—' ? undefined : memberCurrent,
          actorName: user?.fullName,
          note: note.trim() || undefined,
        })
        onClose()
      } catch {
        /* toasted */
      } finally {
        setBusy(false)
      }
    } else {
      const chosen = rows.filter((r) => r.badge)
      if (!chosen.length) return setError('Select at least one badge to award.')
      if (chosen.some((r) => !r.date)) return setError('Every badge needs an award date.')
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
          chosen.map((r) => ({
            id: uid(),
            badge: r.badge,
            year: Number(r.date.slice(0, 4)),
            date: r.date,
            category: categoryOf(r.badge),
          })),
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
    if (flatCatalog.some((b) => b.toLowerCase() === name.toLowerCase()))
      return setError(`“${name}” is already in the ${unitById(member.unitId)?.name} catalog.`)
    try {
      await addCustomBadge(member.unitId, name)
      setNewBadge('')
      setRows((prev) => {
        const i = prev.findIndex((r) => !r.badge)
        if (i === -1) return [...prev, { key: uid(), badge: name, date: todayIso() }]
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
              New rank ({unitById(member?.unitId ?? 'boy')?.name} ladder)
              <select value={rank} onChange={(e) => setRank(e.target.value)}>
                {ranks.map((r) => (
                  <option key={r}>{r}</option>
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
                Current rank: <b>{memberCurrent}</b> — the latest entry always displays as the current
                rank. This update records the previous rank, date, and your name.
              </small>
            )}
          </>
        ) : (
          <>
            <div className="badge-rows">
              {rows.map((row, i) => (
                <div className="badge-row wide" key={row.key}>
                  <select
                    aria-label={`Badge ${i + 1}`}
                    value={row.badge}
                    onChange={(e) =>
                      setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, badge: e.target.value } : r)))
                    }
                  >
                    <option value="">Select badge…</option>
                    {catalog.map((c) => (
                      <optgroup key={c.name} label={c.name}>
                        {c.badges.map((b) => (
                          <option key={`${c.name}:${b}`} value={b}>
                            {b}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label="Award date"
                    max={todayIso()}
                    value={row.date}
                    onChange={(e) =>
                      setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, date: e.target.value } : r)))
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
                onClick={() => setRows((prev) => [...prev, { key: uid(), badge: '', date: todayIso() }])}
              >
                ＋ Add another badge
              </button>
            </div>
            <label className="span2">
              Add a new badge to the {member ? unitById(member.unitId)?.name : 'unit'} catalog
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
