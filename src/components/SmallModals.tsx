import React, { useEffect, useMemo, useState } from 'react'
import { ASSIGNABLE_ROLES, ROLE_META, roleLabel, roleUnit, UNITS, unitById } from '../lib/constants'
import type { DutySession, Grouping, MemberDocument, Role, UnitId, UserProfile } from '../lib/types'
import { DUTY_TYPES } from '../lib/types'
import { todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'
import { DocumentDrop, Modal } from './ui'

/* ------------------------------ Grouping modal ------------------------------ */

export function GroupModal({
  open,
  onClose,
  existing,
}: {
  open: boolean
  onClose: () => void
  existing?: Grouping | null
}) {
  const { data, scopeUnit, saveGrouping } = useApp()
  const [name, setName] = useState('')
  const [unitId, setUnitId] = useState<UnitId>(scopeUnit ?? 'boy')
  const [leaderId, setLeaderId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setBusy(false)
    setName(existing?.name ?? '')
    setUnitId(existing?.unitId ?? scopeUnit ?? 'boy')
    setLeaderId(existing?.leaderMemberId ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id, scopeUnit])

  const unitMembers = useMemo(
    () => data.members.filter((m) => m.unitId === unitId && m.status === 'Active'),
    [data.members, unitId],
  )
  const label = unitById(unitId)?.groupingLabel ?? 'Patrol'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Grouping name is required.')
    const clash = data.groupings.some(
      (g) => g.unitId === unitId && g.id !== existing?.id && g.name.toLowerCase() === name.trim().toLowerCase(),
    )
    if (clash) return setError(`A ${label} named “${name.trim()}” already exists in this unit.`)
    setBusy(true)
    try {
      await saveGrouping(
        {
          id: existing?.id ?? uid(),
          unitId,
          name: name.trim(),
          leaderMemberId: leaderId || null,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        },
        !existing,
      )
      onClose()
    } catch {
      /* toasted */
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? `Edit ${existing.name}` : 'Create grouping'}
      subtitle="Naming adapts between Parwaaz and Patrol."
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <span className="spinner" /> : existing ? 'Save changes' : `Create ${label.toLowerCase()}`}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {error && <div className="form-error">{error}</div>}
        <label>
          Grouping name
          <input required value={name} placeholder="e.g. Falcons" onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Unit
          <select
            value={unitId}
            disabled={Boolean(scopeUnit) || Boolean(existing)}
            onChange={(e) => {
              setUnitId(e.target.value as UnitId)
              setLeaderId('')
            }}
          >
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="span2">
          {label} leader
          <select value={leaderId} onChange={(e) => setLeaderId(e.target.value)}>
            <option value="">Not assigned yet</option>
            {unitMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} · {m.grId}
              </option>
            ))}
          </select>
        </label>
      </div>
    </Modal>
  )
}

/* ------------------------------- Duty modal ------------------------------- */

export function DutyModal({
  open,
  onClose,
  existing,
}: {
  open: boolean
  onClose: () => void
  existing?: DutySession | null
}) {
  const { data, scopeUnit, saveSession, addCustomDutyType, toast } = useApp()
  const [dutyType, setDutyType] = useState<string>('Weekly Meeting')
  const [unitId, setUnitId] = useState<UnitId>(scopeUnit ?? 'boy')
  const [date, setDate] = useState(todayIso())
  const [time, setTime] = useState('17:30')
  const [busy, setBusy] = useState(false)
  const [addingType, setAddingType] = useState(false)
  const [newType, setNewType] = useState('')

  const allDutyTypes = useMemo(() => {
    const custom = data.customDutyTypes.map((t) => t.name)
    return [...DUTY_TYPES, ...custom.filter((c) => !DUTY_TYPES.includes(c as any))]
  }, [data.customDutyTypes])

  const saveNewType = async () => {
    const name = newType.trim()
    if (!name) return
    if (allDutyTypes.some((t) => t.toLowerCase() === name.toLowerCase())) {
      toast('That duty type already exists.', true)
      return
    }
    try {
      await addCustomDutyType(name)
      setDutyType(name) // usable immediately in this session
      setAddingType(false)
      setNewType('')
    } catch {
      /* toasted */
    }
  }

  useEffect(() => {
    if (!open) return
    setBusy(false)
    setDutyType(existing?.dutyType ?? 'Weekly Meeting')
    setUnitId(existing?.unitId ?? scopeUnit ?? 'boy')
    setDate(existing?.date ?? todayIso())
    setTime(existing?.time ?? '17:30')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id, scopeUnit])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await saveSession(
        {
          id: existing?.id ?? uid(),
          unitId,
          dutyType,
          date,
          time,
          status: existing?.status ?? (date > todayIso() ? 'Upcoming' : 'Draft'),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        },
        !existing,
      )
      onClose()
    } catch {
      /* toasted */
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit duty session' : 'Create duty session'}
      subtitle="Attendance will be scoped to the selected unit."
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <span className="spinner" /> : existing ? 'Save changes' : 'Create session'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <label>
          Duty type
          <select
            value={addingType ? '__add__' : dutyType}
            onChange={(e) => {
              if (e.target.value === '__add__') setAddingType(true)
              else { setAddingType(false); setDutyType(e.target.value) }
            }}
          >
            {allDutyTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
            <option value="__add__">＋ Add new duty type…</option>
          </select>
        </label>
        {addingType && (
          <label className="span2">
            New duty type name
            <div style={{ display: 'flex', gap: 7 }}>
              <input
                autoFocus
                value={newType}
                placeholder="e.g. Flag Ceremony"
                onChange={(e) => setNewType(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void saveNewType() } }}
              />
              <button type="button" className="button gold" style={{ marginTop: 5, whiteSpace: 'nowrap' }} onClick={() => void saveNewType()}>
                Add
              </button>
            </div>
          </label>
        )}
        <label>
          Unit
          <select value={unitId} disabled={Boolean(scopeUnit)} onChange={(e) => setUnitId(e.target.value as UnitId)}>
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Time
          <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
    </Modal>
  )
}

/* --------------------- Leader / user registration modal --------------------- */

export function UserModal({
  open,
  onClose,
  existing,
  approveMode,
}: {
  open: boolean
  onClose: () => void
  existing?: UserProfile | null
  approveMode?: boolean
}) {
  const { data, saveUser } = useApp()
  const isEdit = Boolean(existing)

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [fatherName, setFatherName] = useState('')
  const [cnic, setCnic] = useState('')
  const [dob, setDob] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [joinedDate, setJoinedDate] = useState(todayIso())
  const [role, setRole] = useState<Role>('boy_leader')
  const [status, setStatus] = useState<UserProfile['status']>('active')
  const [document, setDocument] = useState<MemberDocument | undefined>(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setBusy(false)
    setEmail(existing?.email ?? '')
    setFullName(existing?.fullName ?? '')
    setFatherName(existing?.fatherName ?? '')
    setCnic(existing?.cnic ?? '')
    setDob(existing?.dob ?? '')
    setPhone(existing?.phone ?? '')
    setAddress(existing?.address ?? '')
    setJoinedDate(existing?.joinedDate || todayIso())
    setRole(existing && existing.role !== 'pending' ? existing.role : 'boy_leader')
    setStatus(approveMode ? 'active' : existing?.status ?? 'active')
    setDocument(existing?.document)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id, approveMode])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !/.+@.+\..+/.test(email.trim())) return setError('A valid email address is required.')
    if (!fullName.trim()) return setError('Full name is required.')
    if (!fatherName.trim()) return setError("Father's name is required.")
    if (!cnic.trim()) return setError('CNIC number is required.')
    if (!phone.trim()) return setError('Phone number is required.')
    if (!address.trim()) return setError('Address is required.')
    if (!joinedDate) return setError('Joining date is required.')
    const emailClash = data.users.some(
      (u) => u.id !== existing?.id && u.email.toLowerCase() === email.trim().toLowerCase(),
    )
    if (emailClash) return setError('A portal account with this email already exists.')

    setBusy(true)
    try {
      await saveUser(
        {
          id: existing?.id ?? uid(),
          email: email.trim(),
          fullName: fullName.trim(),
          fatherName: fatherName.trim(),
          cnic: cnic.trim(),
          dob,
          phone: phone.trim(),
          address: address.trim(),
          role,
          unitId: roleUnit(role),
          status,
          joinedDate,
          authProvider: existing?.authProvider ?? 'password',
          isPrimary: existing?.isPrimary,
          document,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        },
        !isEdit,
        approveMode ? `Pending account approved as ${roleLabel(role)}` : undefined,
      )
      onClose()
    } catch {
      /* toasted */
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={approveMode ? `Approve ${existing?.email}` : isEdit ? `Manage ${existing?.fullName || existing?.email}` : 'Invite a leader'}
      subtitle={
        approveMode
          ? 'Assign a role and unit in one step — access applies on their next sign-in.'
          : 'Full leader registration — role is assigned before the invitation is sent.'
      }
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <span className="spinner" /> : approveMode ? 'Approve & assign role' : isEdit ? 'Save changes' : 'Send invitation'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {error && <div className="form-error">{error}</div>}
        <div className="form-section">Account</div>
        <label>
          Email address *
          <input
            type="email"
            required
            value={email}
            disabled={Boolean(existing?.authProvider === 'google')}
            placeholder="leader@alyabad.org"
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Role *
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_META[r].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Account status
          <select value={status} onChange={(e) => setStatus(e.target.value as UserProfile['status'])}>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>
        <label>
          Joined organization on *
          <input type="date" required value={joinedDate} max={todayIso()} onChange={(e) => setJoinedDate(e.target.value)} />
        </label>

        <div className="form-section">Personal details</div>
        <label>
          Full name *
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
        <label>
          Father's name *
          <input required value={fatherName} onChange={(e) => setFatherName(e.target.value)} />
        </label>
        <label>
          CNIC number *
          <input required value={cnic} placeholder="e.g. 71501-1234567-1" onChange={(e) => setCnic(e.target.value)} />
        </label>
        <label>
          Date of birth
          <input type="date" value={dob} max={todayIso()} onChange={(e) => setDob(e.target.value)} />
        </label>
        <label>
          Phone *
          <input required value={phone} placeholder="03XX-XXXXXXX" onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label>
          Address *
          <input required value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
        <label className="span2">
          CNIC / supporting identity document
          <DocumentDrop value={document} onChange={setDocument} onError={(m) => setError(m)} />
        </label>
      </div>
    </Modal>
  )
}
