import React, { useEffect, useMemo, useState } from 'react'
import { BLOOD_GROUPS, RANKS, UNITS } from '../lib/constants'
import type { Member, MemberDocument, MemberStatus, UnitId } from '../lib/types'
import { todayIso, uid } from '../lib/util'
import { useApp } from '../state/AppContext'
import { DocumentDrop, Modal, PhotoPicker } from './ui'

const MEMBER_STATUSES: MemberStatus[] = ['Active', 'Inactive', 'Left', 'Transferred']

interface Draft {
  fullName: string
  fatherName: string
  cnic: string
  email: string
  dob: string
  gender: 'Male' | 'Female'
  bloodGroup: string
  phone: string
  guardianPhone: string
  address: string
  school: string
  unitId: UnitId
  groupingId: string
  status: MemberStatus
  memberSince: string
  initialRank: string
  photoDataUrl?: string
  document?: MemberDocument
}

export function MemberModal({
  open,
  onClose,
  existing,
}: {
  open: boolean
  onClose: () => void
  existing?: Member | null
}) {
  const { data, scopeUnit, createMember, updateMember, toast } = useApp()
  const isEdit = Boolean(existing)

  const blank = (): Draft => ({
    fullName: '',
    fatherName: '',
    cnic: '',
    email: '',
    dob: '',
    gender: 'Male',
    bloodGroup: 'Unknown',
    phone: '',
    guardianPhone: '',
    address: '',
    school: '',
    unitId: scopeUnit ?? 'boy',
    groupingId: '',
    status: 'Active',
    memberSince: todayIso(),
    initialRank: RANKS[scopeUnit ?? 'boy'][0]!,
  })

  const [d, setD] = useState<Draft>(blank())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setBusy(false)
    if (existing) {
      setD({
        fullName: existing.fullName,
        fatherName: existing.fatherName,
        cnic: existing.cnic,
        email: existing.email,
        dob: existing.dob,
        gender: existing.gender,
        bloodGroup: existing.bloodGroup,
        phone: existing.phone,
        guardianPhone: existing.guardianPhone,
        address: existing.address,
        school: existing.school ?? '',
        unitId: existing.unitId,
        groupingId: existing.groupingId ?? '',
        status: existing.status,
        memberSince: existing.memberSince,
        initialRank: '',
        photoDataUrl: existing.photoDataUrl,
        document: existing.document,
      })
    } else {
      setD(blank())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id])

  const groupings = useMemo(
    () => data.groupings.filter((g) => g.unitId === d.unitId),
    [data.groupings, d.unitId],
  )

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!d.fullName.trim()) return setError('Full name is required.')
    if (!d.fatherName.trim()) return setError("Father's name is required.")
    if (!d.dob) return setError('Date of birth is required.')
    if (!d.cnic.trim()) return setError('CNIC / B-Form number is required.')
    if (!d.phone.trim()) return setError('Contact phone is required.')
    if (!d.guardianPhone.trim()) return setError('Guardian phone is required.')
    if (!d.address.trim()) return setError('Address is required.')
    if (!d.email.trim() || !/.+@.+\..+/.test(d.email.trim()))
      return setError('A valid email address is required.')
    if (!d.document) return setError('The CNIC / B-Form document upload is mandatory.')
    if (!d.memberSince) return setError('The date they started as a member is required.')
    if (d.dob > todayIso()) return setError('Date of birth cannot be in the future.')
    if (d.memberSince < d.dob) return setError('Member-since date cannot be before the date of birth.')
    const cnicClash = data.members.some(
      (m) => m.id !== existing?.id && m.cnic.trim() !== '' &&
        m.cnic.replace(/\D/g, '') === d.cnic.replace(/\D/g, ''),
    )
    if (cnicClash) return setError('Another member is already registered with this CNIC / B-Form number.')

    setBusy(true)
    try {
      if (isEdit && existing) {
        await updateMember({
          ...existing,
          fullName: d.fullName.trim(),
          fatherName: d.fatherName.trim(),
          cnic: d.cnic.trim(),
          email: d.email.trim(),
          dob: d.dob,
          gender: d.gender,
          bloodGroup: d.bloodGroup,
          phone: d.phone.trim(),
          guardianPhone: d.guardianPhone.trim(),
          address: d.address.trim(),
          school: d.school.trim(),
          unitId: d.unitId,
          groupingId: d.groupingId || null,
          status: d.status,
          memberSince: d.memberSince,
          photoDataUrl: d.photoDataUrl,
          document: d.document,
        })
      } else {
        const member: Member = {
          id: uid(),
          grId: '', // assigned by backend
          fullName: d.fullName.trim(),
          fatherName: d.fatherName.trim(),
          cnic: d.cnic.trim(),
          email: d.email.trim(),
          dob: d.dob,
          gender: d.gender,
          bloodGroup: d.bloodGroup,
          phone: d.phone.trim(),
          guardianPhone: d.guardianPhone.trim(),
          address: d.address.trim(),
          school: d.school.trim(),
          unitId: d.unitId,
          groupingId: d.groupingId || null,
          status: d.status,
          memberSince: d.memberSince,
          photoDataUrl: d.photoDataUrl,
          document: d.document,
          groupingHistory: [],
          transferHistory: [],
          rankHistory: d.initialRank
            ? [{ id: uid(), rank: d.initialRank, date: d.memberSince, unitId: d.unitId }]
            : [],
          badges: [],
          createdAt: new Date().toISOString(),
        }
        await createMember(member)
      }
      onClose()
    } catch {
      /* toast already shown by context */
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={isEdit ? `Edit ${existing?.fullName}` : 'Register scout member'}
      subtitle={
        isEdit
          ? `${existing?.grId} — full registration record`
          : 'A unique GR ID will be generated automatically on save.'
      }
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <span className="spinner" /> : isEdit ? 'Save changes' : 'Register member'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {error && <div className="form-error">{error}</div>}

        <div className="form-section">Personal information</div>
        <label>
          Full name *
          <input
            required
            value={d.fullName}
            placeholder="e.g. Maryam Fatima"
            onChange={(e) => set('fullName', e.target.value)}
          />
        </label>
        <label>
          Father's name *
          <input
            required
            value={d.fatherName}
            placeholder="e.g. Faisal Ahmed"
            onChange={(e) => set('fatherName', e.target.value)}
          />
        </label>
        <label>
          CNIC / B-Form number *
          <input
            required
            value={d.cnic}
            placeholder="e.g. 71501-1234567-1"
            onChange={(e) => set('cnic', e.target.value)}
          />
        </label>
        <label>
          Date of birth *
          <input
            type="date"
            required
            max={todayIso()}
            value={d.dob}
            onChange={(e) => set('dob', e.target.value)}
          />
        </label>
        <label>
          Gender *
          <select required value={d.gender} onChange={(e) => set('gender', e.target.value as 'Male' | 'Female')}>
            <option>Male</option>
            <option>Female</option>
          </select>
        </label>
        <label>
          Blood group
          <select value={d.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>
            {BLOOD_GROUPS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label>
          Contact phone *
          <input required value={d.phone} placeholder="03XX-XXXXXXX" onChange={(e) => set('phone', e.target.value)} />
        </label>
        <label>
          Guardian phone *
          <input
            required
            value={d.guardianPhone}
            placeholder="03XX-XXXXXXX"
            onChange={(e) => set('guardianPhone', e.target.value)}
          />
        </label>
        <label>
          Email address *
          <input
            type="email"
            required
            value={d.email}
            placeholder="member@example.com"
            onChange={(e) => set('email', e.target.value)}
          />
        </label>
        <label>
          Address *
          <input required value={d.address} placeholder="e.g. Alyabad, Hunza" onChange={(e) => set('address', e.target.value)} />
        </label>
        <label>
          School / institution
          <input value={d.school} onChange={(e) => set('school', e.target.value)} />
        </label>
        <label className="span2">
          Member photo (PNG / JPEG)
          <PhotoPicker
            name={d.fullName}
            value={d.photoDataUrl}
            onChange={(v) => set('photoDataUrl', v)}
            onError={(m) => toast(m, true)}
          />
        </label>
        <label className="span2">
          CNIC / B-Form document * (mandatory)
          <DocumentDrop
            value={d.document}
            onChange={(v) => set('document', v)}
            onError={(m) => toast(m, true)}
          />
        </label>

        <div className="form-section">Scout information</div>
        <label>
          Unit *
          <select
            value={d.unitId}
            disabled={Boolean(scopeUnit)}
            onChange={(e) => {
              const unitId = e.target.value as UnitId
              setD((p) => ({
                ...p,
                unitId,
                groupingId: '',
                initialRank: isEdit ? p.initialRank : RANKS[unitId][0]!,
              }))
            }}
          >
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Grouping
          <select value={d.groupingId} onChange={(e) => set('groupingId', e.target.value)}>
            <option value="">Unassigned</option>
            {groupings.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} {UNITS.find((u) => u.id === g.unitId)?.groupingLabel}
              </option>
            ))}
          </select>
        </label>
        {!isEdit && (
          <label>
            Starting rank *
            <select required value={d.initialRank} onChange={(e) => set('initialRank', e.target.value)}>
              {RANKS[d.unitId].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Status *
          <select required value={d.status} onChange={(e) => set('status', e.target.value as MemberStatus)}>
            {MEMBER_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Started as a member on *
          <input
            type="date"
            required
            max={todayIso()}
            value={d.memberSince}
            onChange={(e) => set('memberSince', e.target.value)}
          />
        </label>
      </div>
    </Modal>
  )
}
