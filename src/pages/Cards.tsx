import React, { useEffect, useMemo, useState } from 'react'
import { UNITS, unitById, unitName } from '../lib/constants'
import { exportMemberCards } from '../lib/exporters'
import { memberQrDataUrl } from '../lib/qr'
import { currentRank, initials } from '../lib/util'
import { useApp } from '../state/AppContext'

export function CardsPage() {
  const { data, scopeUnit, toast } = useApp()
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [qrs, setQrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const members = useMemo(() => {
    const q = query.trim().toLowerCase()
    return data.members
      .filter((m) => !m.archivedAt)
      .filter((m) => !scopeUnit || m.unitId === scopeUnit)
      .filter((m) => unitFilter === 'all' || m.unitId === unitFilter)
      .filter((m) => m.status === 'Active')
      .filter((m) => !q || `${m.fullName} ${m.grId}`.toLowerCase().includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [data.members, scopeUnit, unitFilter, query])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const out: Record<string, string> = {}
      for (const m of members.slice(0, 30)) {
        out[m.grId] = await memberQrDataUrl(m.grId, 120)
      }
      if (!cancelled) setQrs((prev) => ({ ...prev, ...out }))
    })()
    return () => {
      cancelled = true
    }
  }, [members])

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const print = async () => {
    const chosen = members.filter((m) => selected.size === 0 || selected.has(m.id))
    if (!chosen.length) {
      toast('No cards to print for this filter.', true)
      return
    }
    setBusy(true)
    try {
      await exportMemberCards(
        chosen.map((m) => ({
          member: m,
          unitLabel: unitName(m.unitId),
          groupingLabel: (() => {
            const g = data.groupings.find((x) => x.id === m.groupingId)
            return g ? `${g.name} ${unitById(m.unitId)?.groupingLabel}` : 'Unassigned'
          })(),
          rank: currentRank(m),
        })),
      )
      toast(`${chosen.length} card${chosen.length > 1 ? 's' : ''} prepared as a printable PDF.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Identity &amp; access</p>
          <h1>Digital member cards</h1>
          <p>Printable cards with an embedded member QR reference.</p>
        </div>
        <button className="button secondary" onClick={() => void print()} disabled={busy}>
          {busy ? <span className="spinner dark" /> : `▣ Print ${selected.size > 0 ? `selected (${selected.size})` : 'all shown'}`}
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <input
            placeholder="Search cards by member or GR ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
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
        {selected.size > 0 && (
          <button className="button secondary" onClick={() => setSelected(new Set())}>
            Clear selection
          </button>
        )}
      </div>

      <div className="grid card-grid">
        {members.length === 0 && <div className="card empty-state">No active members match this filter.</div>}
        {members.map((m) => {
          const grouping = data.groupings.find((g) => g.id === m.groupingId)
          const isSel = selected.has(m.id)
          return (
            <article
              className="digital-card"
              key={m.id}
              style={{ cursor: 'pointer', outline: isSel ? '3px solid var(--gold)' : 'none' }}
              onClick={() => toggle(m.id)}
              title={isSel ? 'Selected for print — click to unselect' : 'Click to select for print'}
            >
              <header>
                <span>ISMAILI ALYABAD SCOUT GROUP</span>
                <b>{isSel ? '✓ Selected' : 'Member card'}</b>
              </header>
              <div className="card-person">
                <div className="photo">
                  {m.photoDataUrl ? <img src={m.photoDataUrl} alt="" /> : initials(m.fullName)}
                </div>
                <div>
                  <h3>{m.fullName}</h3>
                  <p>S/O {m.fatherName || '—'}</p>
                  <p>
                    {m.grId} · {currentRank(m)}
                  </p>
                  <p>
                    {unitName(m.unitId)} · {grouping ? `${grouping.name} ${unitById(m.unitId)?.groupingLabel}` : 'Unassigned'}
                  </p>
                </div>
              </div>
              <footer>Verified scout identity</footer>
              <i className="qr">{qrs[m.grId] && <img src={qrs[m.grId]} alt={`QR for ${m.grId}`} />}</i>
            </article>
          )
        })}
      </div>
    </section>
  )
}
