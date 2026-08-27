import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { memberQrDataUrl } from './qr'
import type { Member } from './types'
import { fmtDate } from './util'

export type ExportFormat = 'csv' | 'excel' | 'pdf'

export interface ReportTable {
  title: string
  subtitle: string
  columns: string[]
  rows: (string | number)[][]
}

const FOREST: [number, number, number] = [31, 77, 58]
const GOLD: [number, number, number] = [217, 164, 65]

function download(blob: Blob, filename: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function exportCsv(report: ReportTable): void {
  const esc = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [report.columns.map(esc).join(','), ...report.rows.map((r) => r.map(esc).join(','))]
  download(
    new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    `${slug(report.title)}.csv`,
  )
}

export function exportExcel(report: ReportTable): void {
  const ws = XLSX.utils.aoa_to_sheet([
    [report.title],
    [report.subtitle],
    [],
    report.columns,
    ...report.rows,
  ])
  ws['!cols'] = report.columns.map((c, i) => ({
    wch: Math.max(c.length + 4, ...report.rows.map((r) => String(r[i] ?? '').length + 2), 10),
  }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Report')
  XLSX.writeFile(wb, `${slug(report.title)}.xlsx`)
}

export function exportPdf(report: ReportTable): void {
  const doc = new jsPDF({ orientation: report.columns.length > 6 ? 'landscape' : 'portrait' })
  const w = doc.internal.pageSize.getWidth()

  doc.setFillColor(...FOREST)
  doc.rect(0, 0, w, 26, 'F')
  doc.setFillColor(...GOLD)
  doc.rect(0, 26, w, 1.4, 'F')
  doc.setTextColor(255, 253, 245)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('ALYABAD SCOUT GROUP', 14, 11)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(report.title, 14, 18)
  doc.setFontSize(7.5)
  doc.text(report.subtitle, 14, 23)

  autoTable(doc, {
    head: [report.columns],
    body: report.rows.map((r) => r.map(String)),
    startY: 33,
    styles: { fontSize: 7.5, cellPadding: 2.4, textColor: [23, 35, 29] },
    headStyles: { fillColor: FOREST, textColor: [255, 253, 245], fontSize: 7.5, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 245, 237] },
    margin: { left: 14, right: 14 },
    didDrawPage: () => {
      const h = doc.internal.pageSize.getHeight()
      doc.setFontSize(7)
      doc.setTextColor(120)
      doc.text(
        `Generated ${new Date().toLocaleString()} · Alyabad Scout Group Leadership Portal`,
        14,
        h - 7,
      )
    },
  })
  doc.save(`${slug(report.title)}.pdf`)
}

export function exportReport(format: ExportFormat, report: ReportTable): void {
  if (format === 'csv') exportCsv(report)
  else if (format === 'excel') exportExcel(report)
  else exportPdf(report)
}

/* ------------------------------------------------------------------ */
/* Digital member card PDF (FR-Q2): photo, name, GR ID, unit,          */
/* grouping and QR code — credit-card sized, two per page allowed.     */
/* ------------------------------------------------------------------ */
export async function exportMemberCards(
  members: { member: Member; unitLabel: string; groupingLabel: string; rank: string }[],
): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const CW = 85.6
  const CH = 54
  const perRow = 2
  const gapX = 12
  const gapY = 14
  const startX = (210 - (CW * perRow + gapX)) / 2
  const startY = 20

  for (let i = 0; i < members.length; i++) {
    const slot = i % 8
    if (i > 0 && slot === 0) doc.addPage()
    const col = slot % perRow
    const row = Math.floor(slot / perRow)
    const x = startX + col * (CW + gapX)
    const y = startY + row * (CH + gapY)
    const { member, unitLabel, groupingLabel, rank } = members[i]!

    // card body
    doc.setFillColor(...FOREST)
    doc.roundedRect(x, y, CW, CH, 4, 4, 'F')
    doc.setFillColor(50, 105, 79)
    doc.circle(x + CW - 6, y + CH - 4, 16, 'F')
    doc.setFillColor(...FOREST)
    doc.circle(x + CW - 6, y + CH - 4, 12, 'F')

    // header
    doc.setTextColor(255, 253, 245)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.4)
    doc.text('ALYABAD SCOUT GROUP', x + 6, y + 7.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.4)
    doc.text('MEMBER CARD', x + CW - 6, y + 7.5, { align: 'right' })
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(0.5)
    doc.line(x + 6, y + 9.6, x + CW - 6, y + 9.6)

    // photo box
    const px = x + 6
    const py = y + 14
    doc.setFillColor(...GOLD)
    doc.roundedRect(px, py, 16, 16, 2.5, 2.5, 'F')
    if (member.photoDataUrl) {
      try {
        const fmt = member.photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG'
        doc.addImage(member.photoDataUrl, fmt, px + 0.6, py + 0.6, 14.8, 14.8)
      } catch {
        /* fall back to initials */
      }
    }
    if (!member.photoDataUrl) {
      doc.setTextColor(...FOREST)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      const initials = member.fullName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')
      doc.text(initials, px + 8, py + 10, { align: 'center' })
    }

    // identity
    doc.setTextColor(255, 253, 245)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.text(member.fullName, px + 20, py + 4.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.2)
    doc.setTextColor(240, 230, 200)
    doc.text(`${member.grId}  ·  ${rank}`, px + 20, py + 9)
    doc.setTextColor(210, 215, 205)
    doc.text(`${unitLabel} · ${groupingLabel}`, px + 20, py + 13)
    doc.text(`S/O ${member.fatherName || '—'}`, px + 20, py + 16.6)

    // QR
    const qr = await memberQrDataUrl(member.grId, 220)
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(x + CW - 21, y + CH - 21, 16, 16, 1.5, 1.5, 'F')
    doc.addImage(qr, 'PNG', x + CW - 20.2, y + CH - 20.2, 14.4, 14.4)

    // footer
    doc.setTextColor(250, 233, 186)
    doc.setFontSize(5.4)
    doc.text('Verified scout identity', x + 6, y + CH - 5)
    doc.setTextColor(210, 215, 205)
    doc.text(`Member since ${fmtDate(member.memberSince)}`, x + 6, y + CH - 8.6)
  }

  doc.save(members.length === 1 ? `card-${members[0]!.member.grId}.pdf` : 'alyabad-member-cards.pdf')
}
