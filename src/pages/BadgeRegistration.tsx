import React, { useMemo, useState } from 'react'
import { MiniAvatar } from '../components/ui'
import { UNITS, unitById, unitName } from '../lib/constants'
import { exportReport, type ExportFormat } from '../lib/exporters'
import { completedYearsOn, decimalAgeOn, fmtDate, todayIso } from '../lib/util'
import { useApp } from '../state/AppContext'

/**
 * Badge Registration (spec §12): a selection/filtering workspace with precise
 * age-as-of-date eligibility. A member qualifies when they have COMPLETED the
 * minimum age by the reference date but have NOT completed the maximum age —
 * exact calendar logic, never floating-point.
 */
export function BadgeRegistrationPage() {
  const { user, data, scopeUnit, toast } = useApp()
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [asOf, setAsOf] = useState(todayIso())
  const [joinedAfter, setJoinedAfter] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [format, setFormat] = useState<ExportFormat>('excel')

  const groupings = useMemo(() => {
    const unit = scopeUnit ?? (unitFilter !== 'all' ? unitFilter : null)
    return data.groupings.filter((g) => !g.archivedAt && (!unit || g.unitId === unit))
  }, [data.groupings, scopeUnit, unitFilter])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const min = minAge === '' ? null : Number(minAge)
    const max = maxAge === '' ? null : Number(maxAge)
    return data.members
      .filter((m) => !m.archivedAt)
      .filter((m) => !scopeUnit || m.unitId === scopeUnit)
      .filter((m) => unitFilter === 'all' || m.unitId === unitFilter)
      .filter((m) => groupFilter === 'all' || m.groupingId === groupFilter)
      .filter((m) => !joinedAfter || m.memberSince >= joinedAfter)
      .filter(
        (m) =>
          !q ||
          [m.fullName, m.fatherName, m.grId, m.cnic]
            .concat(data.groupings.find((g) => g.id === m.groupingId)?.name ?? '')
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .filter((m) => {
        if (min == null && max == null) return true
        const completed = completedYearsOn(m.dob, asOf)
        if (completed == null) return false
        if (min != null && completed < min) return false // hasn't completed min years yet
        if (max != null && completed >= max) return false // has already completed max years
        return true
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [data.members, data.groupings, query, unitFilter, groupFilter, minAge, maxAge, asOf, joinedAfter, scopeUnit])

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const chosen = results.filter((m) => selected.has(m.id))

  const doExport = () => {
    if (!chosen.length) {
      toast('Select at least one member to export.', true)
      return
    }
    exportReport(format, {
      title: 'Badge registration list',
      subtitle: `${scopeUnit ? unitName(scopeUnit) : 'All units'} · age ${minAge || '—'}–${maxAge || '—'} as of ${fmtDate(asOf)} · ${chosen.length} selected · exported by ${user?.fullName}`,
      columns: ['Full name', "Father's name", 'Date of birth', 'CNIC / B-Form number'],
      rows: chosen.map((m) => [m.fullName, m.fatherName, fmtDate(m.dob), m.cnic || '—']),
    })
    toast(`${chosen.length} member${chosen.length > 1 ? 's' : ''} exported as ${format.toUpperCase()}.`)
  }

  return (
    <section className="page active">
      <div className="page-header">
        <div>
          <p className="eyebrow">Eligibility workspace</p>
          <h1>Badge registration</h1>
          <p>Filter members by precise age on a chosen date, select the eligible, and export the list.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="filter" value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
            <option value="excel">Excel (.xlsx)</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <button className="button gold" onClick={doExport}>
            ⇩ Export selected ({chosen.length})
          </button>
        </div>
      </div>

      <article className="card report-panel" style={{ marginBottom: 17 }}>
        <div className="card-title">
          <div>
            <h3>Eligibility filters</h3>
            <small>Age uses exact calendar logic — completed years on the reference date</small>
          </div>
        </div>
        <div className="form-grid filters-grid">
          <label>
            Search
            <input
              placeholder="Name, father, GR ID, CNIC, grouping…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Unit
            <select
              value={scopeUnit ?? unitFilter}
              disabled={Boolean(scopeUnit)}
              onChange={(e) => { setUnitFilter(e.target.value); setGroupFilter('all') }}
            >
              <option value="all">All units</option>
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </label>
          <label>
            Grouping
            <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
              <option value="all">All groupings</option>
              {groupings.map((g) => (
                <option key={g.id} value={g.id}>{g.name} {unitById(g.unitId)?.groupingLabel}</option>
              ))}
            </select>
          </label>
          <label>
            Member since (on or after)
            <input type="date" value={joinedAfter} onChange={(e) => setJoinedAfter(e.target.value)} />
          </label>
          <label>
            Minimum age (completed years)
            <input
              type="number" min={0} max={30} value={minAge}
              placeholder="e.g. 8"
              onChange={(e) => setMinAge(e.target.value)}
            />
          </label>
          <label>
            Maximum age (must be under)
            <input
              type="number" min={0} max={35} value={maxAge}
              placeholder="e.g. 11"
              onChange={(e) => setMaxAge(e.target.value)}
            />
          </label>
          <label>
            Age as of date
            <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          </label>
          <label>
            &nbsp;
            <button
              type="button"
              className="button secondary"
              style={{ marginTop: 5, width: '100%' }}
              onClick={() => { setQuery(''); setGroupFilter('all'); setMinAge(''); setMaxAge(''); setAsOf(todayIso()); setJoinedAfter(''); if (!scopeUnit) setUnitFilter('all') }}
            >
              Clear filters
            </button>
          </label>
        </div>
        {(minAge !== '' || maxAge !== '') && (
          <small style={{ color: 'var(--muted)', fontSize: 10, display: 'block', marginTop: 10 }}>
            Showing members who {minAge !== '' ? `have completed ${minAge} year${Number(minAge) === 1 ? '' : 's'}` : 'are any age'}
            {maxAge !== '' ? ` but have not completed ${maxAge} years` : ''} on <b>{fmtDate(asOf)}</b>.
          </small>
        )}
      </article>

      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>
          {results.length} eligible member{results.length === 1 ? '' : 's'} · {chosen.length} selected
        </span>
        <button
          className="button secondary"
          onClick={() =>
            setSelected(chosen.length === results.length && results.length > 0
              ? new Set()
              : new Set(results.map((m) => m.id)))
          }
        >
          {chosen.length === results.length && results.length > 0 ? 'Clear all' : 'Select all eligible'}
        </button>
      </div>

      <div className="card table-wrap">
        <table className="members-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}></th>
              <th>Member</th>
              <th>Father's name</th>
              <th>Date of birth</th>
              <th>Age on {fmtDate(asOf)}</th>
              <th>CNIC / B-Form</th>
              <th>Unit / Grouping</th>
            </tr>
          </thead>
          <tbody>
            {results.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 35, whiteSpace: 'normal' }}>
                  No members match these filters — widen the age window or clear the search.
                </td>
              </tr>
            )}
            {results.map((m) => {
              const completed = completedYearsOn(m.dob, asOf)
              const decimal = decimalAgeOn(m.dob, asOf)
              const grouping = data.groupings.find((g) => g.id === m.groupingId)
              return (
                <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => toggle(m.id)}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(m.id)}
                      onChange={() => toggle(m.id)}
                      aria-label={`Select ${m.fullName}`}
                    />
                  </td>
                  <td>
                    <div className="member-name">
                      <MiniAvatar name={m.fullName} photo={m.photoDataUrl} />
                      <div>
                        <b>{m.fullName}</b>
                        <br />
                        <small style={{ color: 'var(--muted)' }}>{m.grId}</small>
                      </div>
                    </div>
                  </td>
                  <td>{m.fatherName || '—'}</td>
                  <td>{fmtDate(m.dob)}</td>
                  <td>
                    <b>{completed != null ? `${completed} yrs` : '—'}</b>{' '}
                    {decimal != null && <small style={{ color: 'var(--muted)' }}>({decimal.toFixed(2)})</small>}
                  </td>
                  <td>{m.cnic || '—'}</td>
                  <td>
                    {unitName(m.unitId)}
                    <br />
                    <small style={{ color: 'var(--muted)' }}>
                      {grouping ? `${grouping.name} ${unitById(m.unitId)?.groupingLabel}` : 'Unassigned'}
                    </small>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
