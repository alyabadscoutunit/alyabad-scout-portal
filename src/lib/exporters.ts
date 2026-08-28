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
/* Digital member card PDF — matches the on-screen card: forest         */
/* gradient panel, gold divider, rounded photo, father's name, QR.      */
/* No decorative circles (they rendered as artifacts in print).         */
/* ------------------------------------------------------------------ */

/** Draw an image into a rounded-rect canvas and return a PNG data URL. */
async function roundedImage(dataUrl: string, px: number, radius: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = px
      c.height = px
      const ctx = c.getContext('2d')!
      const r = radius
      ctx.beginPath()
      ctx.moveTo(r, 0)
      ctx.arcTo(px, 0, px, px, r)
      ctx.arcTo(px, px, 0, px, r)
      ctx.arcTo(0, px, 0, 0, r)
      ctx.arcTo(0, 0, px, 0, r)
      ctx.closePath()
      ctx.clip()
      // cover-crop to square
      const side = Math.min(img.width, img.height)
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, px, px)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Could not read member photo'))
    img.src = dataUrl
  })
}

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

    // card body — subtle two-tone gradient like the web card (no circles)
    doc.setFillColor(...FOREST)
    doc.roundedRect(x, y, CW, CH, 4, 4, 'F')
    doc.setFillColor(41, 92, 68)
    // diagonal accent band, clipped to the card silhouette
    doc.roundedRect(x + CW * 0.55, y, CW * 0.45, CH, 4, 4, 'F')
    doc.setFillColor(...FOREST)
    doc.rect(x + CW * 0.55, y, 6, CH, 'F')

    // header
    doc.setTextColor(255, 253, 245)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.4)
    doc.text('ISMAILI ALYABAD SCOUT GROUP', x + 6, y + 7.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.4)
    doc.text('MEMBER CARD', x + CW - 6, y + 7.5, { align: 'right' })
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(0.5)
    doc.line(x + 6, y + 9.6, x + CW - 6, y + 9.6)

    // photo box — rounded, same crop/placement as the web preview
    const px = x + 6
    const py = y + 13.5
    const PHOTO = 17
    if (member.photoDataUrl) {
      try {
        const rounded = await roundedImage(member.photoDataUrl, 256, 60)
        doc.addImage(rounded, 'PNG', px, py, PHOTO, PHOTO)
      } catch {
        doc.setFillColor(...GOLD)
        doc.roundedRect(px, py, PHOTO, PHOTO, 3, 3, 'F')
      }
    } else {
      doc.setFillColor(...GOLD)
      doc.roundedRect(px, py, PHOTO, PHOTO, 3, 3, 'F')
      doc.setTextColor(...FOREST)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      const initials = member.fullName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')
      doc.text(initials, px + PHOTO / 2, py + PHOTO / 2 + 1.6, { align: 'center' })
    }

    // identity — includes father's name (spec §13)
    const tx = px + PHOTO + 4
    doc.setTextColor(255, 253, 245)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.text(member.fullName, tx, py + 4)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.2)
    doc.setTextColor(244, 231, 195)
    doc.text(`S/O ${member.fatherName || '\u2014'}`, tx, py + 8)
    doc.setTextColor(240, 230, 200)
    doc.text(`${member.grId}  \u00b7  ${rank}`, tx, py + 11.8)
    doc.setTextColor(212, 218, 208)
    doc.text(`${unitLabel} \u00b7 ${groupingLabel}`, tx, py + 15.4)

    // QR — white plate, bottom-right
    const qr = await memberQrDataUrl(member.grId, 220)
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(x + CW - 21, y + CH - 21, 16, 16, 1.5, 1.5, 'F')
    doc.addImage(qr, 'PNG', x + CW - 20.2, y + CH - 20.2, 14.4, 14.4)

    // footer
    doc.setTextColor(250, 233, 186)
    doc.setFontSize(5.4)
    doc.text('Verified scout identity', x + 6, y + CH - 5)
    doc.setTextColor(212, 218, 208)
    doc.text(`Member since ${fmtDate(member.memberSince)}`, x + 6, y + CH - 8.6)
  }

  doc.save(members.length === 1 ? `card-${members[0]!.member.grId}.pdf` : 'alyabad-member-cards.pdf')
}

/* ------------------------------------------------------------------ */
/* E-Certificate PDF (spec §11) — A4 landscape, one full page per       */
/* member, institutional design with double border and gold accents.    */
/* ------------------------------------------------------------------ */
export interface CertificateInput {
  memberName: string
  fatherName: string
  eventName: string
  eventDate: string // pre-formatted display date
  unitLabel: string
  grId: string
}

export function exportCertificates(items: CertificateInput[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = 297
  const H = 210

  items.forEach((item, i) => {
    if (i > 0) doc.addPage('a4', 'landscape')

    // parchment background
    doc.setFillColor(252, 250, 243)
    doc.rect(0, 0, W, H, 'F')

    // double border
    doc.setDrawColor(...FOREST)
    doc.setLineWidth(1.6)
    doc.rect(10, 10, W - 20, H - 20)
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(0.5)
    doc.rect(13.5, 13.5, W - 27, H - 27)

    // corner accents
    doc.setFillColor(...GOLD)
    for (const [cx, cy] of [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]] as const) {
      doc.circle(cx, cy, 2.2, 'F')
    }

    // crest block
    doc.setFillColor(...FOREST)
    doc.roundedRect(W / 2 - 9, 22, 18, 18, 4, 4, 'F')
    doc.setTextColor(...GOLD)
    doc.setFont('times', 'bold')
    doc.setFontSize(20)
    doc.text('A', W / 2, 34.5, { align: 'center' })

    // branding
    doc.setTextColor(...FOREST)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.text('ISMAILI ALYABAD SCOUT GROUP', W / 2, 50, { align: 'center' })
    doc.setTextColor(150, 122, 60)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text('C E R T I F I C A T E   O F   P A R T I C I P A T I O N', W / 2, 58, { align: 'center' })

    // rule
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(0.7)
    doc.line(W / 2 - 40, 63, W / 2 + 40, 63)

    // main text
    doc.setTextColor(90, 96, 90)
    doc.setFontSize(11)
    doc.text('This certificate is awarded to', W / 2, 78, { align: 'center' })

    doc.setTextColor(23, 35, 29)
    doc.setFont('times', 'bolditalic')
    doc.setFontSize(34)
    doc.text(item.memberName, W / 2, 94, { align: 'center' })

    doc.setDrawColor(...GOLD)
    doc.setLineWidth(0.4)
    const nameWidth = Math.min(doc.getTextWidth(item.memberName) + 20, 200)
    doc.line(W / 2 - nameWidth / 2, 99, W / 2 + nameWidth / 2, 99)

    doc.setTextColor(120, 126, 120)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(`S/O ${item.fatherName || '\u2014'}  \u00b7  ${item.grId}  \u00b7  ${item.unitLabel}`, W / 2, 106, { align: 'center' })

    doc.setTextColor(90, 96, 90)
    doc.setFontSize(11.5)
    doc.text('for participating in', W / 2, 122, { align: 'center' })
    doc.setTextColor(...FOREST)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(17)
    doc.text(item.eventName, W / 2, 131, { align: 'center' })
    doc.setTextColor(90, 96, 90)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11.5)
    doc.text(`on ${item.eventDate}`, W / 2, 140, { align: 'center' })

    // signature lines
    doc.setDrawColor(120, 126, 120)
    doc.setLineWidth(0.3)
    doc.line(48, 176, 108, 176)
    doc.line(W - 108, 176, W - 48, 176)
    doc.setTextColor(120, 126, 120)
    doc.setFontSize(8)
    doc.text('Group Leader', 78, 182, { align: 'center' })
    doc.text('Super Admin / Cabinet', W - 78, 182, { align: 'center' })

    doc.setTextColor(170, 175, 170)
    doc.setFontSize(6.5)
    doc.text('Generated by the Alyabad Scout Group Leadership Portal', W / 2, H - 15, { align: 'center' })
  })

  doc.save(items.length === 1
    ? `certificate-${slug(items[0]!.memberName)}.pdf`
    : `certificates-${slug(items[0]!.eventName)}.pdf`)
}
