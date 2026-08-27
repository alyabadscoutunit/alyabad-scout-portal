import React, { useEffect, useRef, useState } from 'react'
import { initials, readFileAsDataUrl, validateCnicDoc } from '../lib/util'
import type { MemberDocument } from '../lib/types'

/* --------------------------------- Modal --------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  wide,
  footer,
  onSubmit,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  wide?: boolean
  footer?: React.ReactNode
  onSubmit?: (e: React.FormEvent) => void
  children: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const body = (
    <>
      <header>
        <div>
          <h2>{title}</h2>
          {subtitle && <small style={{ color: 'var(--muted)' }}>{subtitle}</small>}
        </div>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>
      {children}
      {footer && <footer>{footer}</footer>}
    </>
  )
  return (
    <div
      className="modal-backdrop open"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {onSubmit ? (
        <form className={`modal${wide ? ' wide' : ''}`} onSubmit={onSubmit}>
          {body}
        </form>
      ) : (
        <div className={`modal${wide ? ' wide' : ''}`}>{body}</div>
      )}
    </div>
  )
}

/* ----------------------------- Confirm dialog ----------------------------- */

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Delete',
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  body: React.ReactNode
  confirmLabel?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setBusy(false)
  }, [open])
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="confirm-body">{body}</p>
      <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 21 }}>
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="button danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onConfirm()
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? <span className="spinner" /> : confirmLabel}
        </button>
      </footer>
    </Modal>
  )
}

/* ------------------------------- Mini avatar ------------------------------- */

export function MiniAvatar({ name, photo, size }: { name: string; photo?: string; size?: number }) {
  const style = size ? { width: size, height: size, flex: `0 0 ${size}px` } : undefined
  return (
    <i className="mini-avatar" style={style}>
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </i>
  )
}

/* ------------------- CNIC / B-Form document upload control ------------------- */

export function DocumentDrop({
  value,
  onChange,
  onError,
}: {
  value: MemberDocument | undefined
  onChange: (doc: MemberDocument | undefined) => void
  onError: (msg: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)

  const accept = async (file: File | undefined | null) => {
    if (!file) return
    const err = validateCnicDoc(file)
    if (err) {
      onError(err)
      return
    }
    const dataUrl = await readFileAsDataUrl(file)
    onChange({ name: file.name, type: file.type, dataUrl })
  }

  return (
    <>
      <div
        className={`file-drop${drag ? ' drag' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          void accept(e.dataTransfer.files?.[0])
        }}
      >
        <span className="f-icon">⇪</span>
        <span>
          <b>Upload CNIC / B-Form</b>
          PDF, PNG or JPEG · up to 4 MB — click or drag &amp; drop
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={(e) => {
            void accept(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {value && (
        <div className="file-chip">
          <span>{value.type === 'application/pdf' ? '⎘' : '▣'}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {value.name}
          </span>
          <button type="button" aria-label="Remove document" onClick={() => onChange(undefined)}>
            ×
          </button>
        </div>
      )}
    </>
  )
}

/* ------------------------------ Photo picker ------------------------------ */

export function PhotoPicker({
  name,
  value,
  onChange,
  onError,
}: {
  name: string
  value: string | undefined
  onChange: (dataUrl: string | undefined) => void
  onError: (msg: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="photo-picker">
      <span className="preview-photo">
        {value ? <img src={value} alt="" /> : initials(name || '?')}
      </span>
      <div style={{ display: 'grid', gap: 5 }}>
        <button type="button" className="button secondary" onClick={() => inputRef.current?.click()}>
          {value ? 'Change photo' : 'Upload photo'}
        </button>
        {value && (
          <button type="button" className="link-btn" onClick={() => onChange(undefined)}>
            Remove photo
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        style={{ display: 'none' }}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (!['image/png', 'image/jpeg'].includes(f.type)) {
            onError('Photo must be a PNG or JPEG image.')
            return
          }
          if (f.size > 2 * 1024 * 1024) {
            onError('Photo is too large — maximum size is 2 MB.')
            return
          }
          onChange(await readFileAsDataUrl(f))
        }}
      />
    </div>
  )
}
