import jsPDF from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import {
  CASINHA_DA_VOVO_GROUP,
  computeDailySummary,
  mapPdfCheckinForecast,
  mapPdfNotes,
  mapPdfStatus,
  type RoomScenario,
  type RoomWithStatus,
} from '../types/hostel'
import { formatBrDate, formatBrDateWithWeekday } from './date'

type RgbColor = [number, number, number]

export type PdfCategoryKey = 'cleaning' | 'inspection' | 'stayover' | 'blocked'

export interface PdfCategoryGroup {
  key: PdfCategoryKey
  title: string
  bannerFill: RgbColor
  bannerText: RgbColor
  accentBar: RgbColor
  items: RoomWithStatus[]
}

interface PdfRowMeta {
  isCategoryBanner: boolean
  isCasinha: boolean
  categoryKey: PdfCategoryKey
  scenario?: RoomScenario
  accentColor: RgbColor
  rowIndexInGroup?: number
}

function getCategoryForScenario(scenario: RoomScenario): PdfCategoryKey {
  switch (scenario) {
    case 'checkout':
    case 'turnover':
      return 'cleaning'
    case 'checkin':
    case 'vacant':
      return 'inspection'
    case 'stayover':
      return 'stayover'
    case 'blocked':
      return 'blocked'
  }
}

/**
 * Separa os quartos por categoria na ordem de prioridade operacional da governança:
 * 1. Limpeza (checkout e rotatividade)
 * 2. Vistoria (check-in em quarto vago e vago/livre)
 * 3. Hóspedes na casa (stayover)
 * 4. Bloqueados (blocked)
 */
export function groupRoomsForPdf(roomsWithStatus: RoomWithStatus[]): PdfCategoryGroup[] {
  const sorted = [...roomsWithStatus].sort((a, b) => a.room.sort_order - b.room.sort_order)

  const buckets: Record<PdfCategoryKey, RoomWithStatus[]> = {
    cleaning: [],
    inspection: [],
    stayover: [],
    blocked: [],
  }

  for (const item of sorted) {
    buckets[getCategoryForScenario(item.status.scenario)].push(item)
  }

  const cleaningTowels = buckets.cleaning.reduce(
    (sum, item) => sum + Math.max(0, item.status.towels),
    0,
  )
  const inspectionCheckins = buckets.inspection.filter(
    (item) => item.status.scenario === 'checkin',
  ).length

  const definitions: PdfCategoryGroup[] = [
    {
      key: 'cleaning',
      title: `1. LIMPEZA  •  ${buckets.cleaning.length} ${
        buckets.cleaning.length === 1 ? 'quarto' : 'quartos'
      } (${cleaningTowels} ${cleaningTowels === 1 ? 'toalha' : 'toalhas'})`,
      bannerFill: [194, 65, 12], // orange-700
      bannerText: [255, 255, 255],
      accentBar: [154, 52, 18],
      items: buckets.cleaning,
    },
    {
      key: 'inspection',
      title: `2. VISTORIA  •  ${buckets.inspection.length} ${
        buckets.inspection.length === 1 ? 'quarto' : 'quartos'
      }${
        inspectionCheckins > 0
          ? ` (${inspectionCheckins} com chegada hoje)`
          : ''
      }`,
      bannerFill: [5, 150, 105], // emerald-600
      bannerText: [255, 255, 255],
      accentBar: [4, 120, 87],
      items: buckets.inspection,
    },
    {
      key: 'stayover',
      title: `3. HÓSPEDES NA CASA  •  ${buckets.stayover.length} ${
        buckets.stayover.length === 1 ? 'quarto' : 'quartos'
      }`,
      bannerFill: [2, 132, 199], // sky-600
      bannerText: [255, 255, 255],
      accentBar: [3, 105, 161],
      items: buckets.stayover,
    },
    {
      key: 'blocked',
      title: `4. BLOQUEADOS  •  ${buckets.blocked.length} ${
        buckets.blocked.length === 1 ? 'quarto' : 'quartos'
      }`,
      bannerFill: [82, 82, 91], // zinc-600
      bannerText: [255, 255, 255],
      accentBar: [63, 63, 70],
      items: buckets.blocked,
    },
  ]

  return definitions.filter((group) => group.items.length > 0)
}

function getScenarioColors(
  scenario: RoomScenario,
  isEvenRow: boolean,
): { rowFill: RgbColor; accent: RgbColor; statusText: RgbColor; checkinText: RgbColor } {
  switch (scenario) {
    case 'turnover':
      return {
        rowFill: [255, 228, 230], // rose-100
        accent: [225, 29, 72], // rose-600
        statusText: [159, 18, 57], // rose-800
        checkinText: [6, 95, 70], // emerald-800
      }
    case 'checkout':
      return {
        rowFill: [254, 243, 199], // amber-100
        accent: [217, 119, 6], // amber-600
        statusText: [146, 64, 14], // amber-800
        checkinText: [100, 116, 139], // slate-500
      }
    case 'checkin':
      return {
        rowFill: [209, 250, 229], // emerald-100
        accent: [5, 150, 105], // emerald-600
        statusText: [6, 95, 70], // emerald-800
        checkinText: [6, 95, 70], // emerald-800
      }
    case 'vacant':
      return {
        rowFill: isEvenRow ? [240, 253, 250] : [226, 249, 244], // teal-50 / soft mint
        accent: [13, 148, 136], // teal-600
        statusText: [15, 118, 110], // teal-700
        checkinText: [100, 116, 139],
      }
    case 'stayover':
      return {
        rowFill: isEvenRow ? [224, 242, 254] : [240, 249, 255], // sky-100 / sky-50
        accent: [2, 132, 199], // sky-600
        statusText: [3, 105, 161], // sky-700
        checkinText: [7, 89, 133], // sky-800
      }
    case 'blocked':
      return {
        rowFill: isEvenRow ? [228, 228, 231] : [244, 244, 245], // zinc-200 / zinc-100
        accent: [82, 82, 91], // zinc-600
        statusText: [63, 63, 70], // zinc-700
        checkinText: [63, 63, 70],
      }
  }
}

export function buildHousekeepingPdf(
  dateIso: string,
  roomsWithStatus: RoomWithStatus[],
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 8
  const usableWidth = pageWidth - marginX * 2
  const summary = computeDailySummary(roomsWithStatus)

  // ---- Cabeçalho colorido em faixa esmeralda ----
  const headerY = 6
  const headerH = 13.5
  doc.setFillColor(6, 95, 70) // emerald-800
  doc.roundedRect(marginX, headerY, usableWidth, headerH, 2, 2, 'F')

  // Detalhe lateral dourado/âmbar
  doc.setFillColor(245, 158, 11) // amber-500
  doc.rect(marginX, headerY, 2.8, headerH, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15.5)
  doc.text('Planilha de Limpeza — Iguassu Eco Hostel', marginX + 6, headerY + 6.4)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(209, 250, 229) // emerald-100
  doc.text(
    'Governança & Arrumação • 27 Quartos (Destaque dourado: Casinha da Vovó 15–17)',
    marginX + 6,
    headerY + 11.2,
  )

  // Data selecionada à direita
  const formattedDate = formatBrDate(dateIso)
  const formattedDateFull = formatBrDateWithWeekday(dateIso)
  const nowTime = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(254, 243, 199) // amber-100
  doc.text(formattedDate, pageWidth - marginX - 3.5, headerY + 6.2, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.3)
  doc.setTextColor(209, 250, 229)
  doc.text(
    `${formattedDateFull.replace(`${formattedDate} `, '')} • ${nowTime}`,
    pageWidth - marginX - 3.5,
    headerY + 11.1,
    { align: 'right' },
  )

  // ---- Barra de Resumo Colorida no Topo ----
  const summaryY = headerY + headerH + 2.5
  const summaryH = 13.5
  const boxGap = 2.4
  const boxW = (usableWidth - boxGap * 3) / 4

  const summaryItems = [
    {
      label: 'LIMPEZA',
      value: `${summary.cleaningRooms} ${summary.cleaningRooms === 1 ? 'quarto' : 'quartos'}`,
      accent: [194, 65, 12] as RgbColor,
      border: [234, 88, 12] as RgbColor,
      fill: [255, 237, 213] as RgbColor, // orange-100
      labelColor: [154, 52, 18] as RgbColor,
    },
    {
      label: 'TOALHAS',
      value: `${summary.totalTowels} ${summary.totalTowels === 1 ? 'toalha' : 'toalhas'}`,
      accent: [14, 116, 144] as RgbColor,
      border: [6, 182, 212] as RgbColor,
      fill: [207, 250, 254] as RgbColor, // cyan-100
      labelColor: [21, 94, 117] as RgbColor,
    },
    {
      label: 'VISTORIA',
      value: `${summary.revisionRooms} ${summary.revisionRooms === 1 ? 'quarto' : 'quartos'}`,
      accent: [5, 150, 105] as RgbColor,
      border: [16, 185, 129] as RgbColor,
      fill: [209, 250, 229] as RgbColor, // emerald-100
      labelColor: [6, 95, 70] as RgbColor,
    },
    {
      label: 'CHEGADAS',
      value: `${summary.arrivalRooms} qtos (${summary.arrivalGuests} pax)`,
      accent: [79, 70, 229] as RgbColor,
      border: [99, 102, 241] as RgbColor,
      fill: [224, 231, 255] as RgbColor, // indigo-100
      labelColor: [55, 48, 163] as RgbColor,
    },
  ]

  summaryItems.forEach((item, idx) => {
    const x = marginX + idx * (boxW + boxGap)
    doc.setFillColor(...item.fill)
    doc.setDrawColor(...item.border)
    doc.setLineWidth(0.35)
    doc.roundedRect(x, summaryY, boxW, summaryH, 1.6, 1.6, 'FD')

    // Barra lateral de destaque
    doc.setFillColor(...item.accent)
    doc.rect(x, summaryY, 2.2, summaryH, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...item.labelColor)
    doc.text(item.label, x + 4.2, summaryY + 4.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11.8)
    doc.setTextColor(15, 23, 42)
    doc.text(item.value, x + 4.2, summaryY + 10.7)
  })

  // Linha auxiliar com legenda de cores
  const auxY = summaryY + summaryH + 3.9
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(51, 65, 85)
  doc.text(
    `Hóspedes na casa: ${summary.stayoverRooms}   •   Bloqueados: ${summary.blockedRooms}   •   Total: ${roomsWithStatus.length} quartos`,
    marginX,
    auxY,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text(
    'Cores: Rosa = Rotatividade  •  Laranja = Checkout  •  Verde = Vistoria/Chegada  •  Azul = Hóspede',
    pageWidth - marginX,
    auxY,
    { align: 'right' },
  )

  // ---- Montagem das linhas agrupadas por categoria ----
  const groups = groupRoomsForPdf(roomsWithStatus)
  const bodyRows: RowInput[] = []
  const rowMetas: PdfRowMeta[] = []

  for (const group of groups) {
    bodyRows.push([
      {
        content: group.title,
        colSpan: 5,
        styles: {
          fillColor: group.bannerFill,
          textColor: group.bannerText,
          fontStyle: 'bold',
          fontSize: 9.2,
          halign: 'left',
          cellPadding: { top: 1.35, bottom: 1.35, left: 3.2, right: 2 },
        },
      },
    ])
    rowMetas.push({
      isCategoryBanner: true,
      isCasinha: false,
      categoryKey: group.key,
      accentColor: group.accentBar,
    })

    group.items.forEach((item, indexInGroup) => {
      const isCasinha = item.room.group_name === CASINHA_DA_VOVO_GROUP
      const roomLabel = isCasinha ? `${item.room.room_number} (Vovó)` : item.room.room_number
      const statusText = mapPdfStatus(item.status)
      const checkinText = mapPdfCheckinForecast(item.status)
      const notesText = mapPdfNotes(item.status)
      const colors = getScenarioColors(item.status.scenario, indexInGroup % 2 === 0)

      bodyRows.push([roomLabel, statusText, checkinText, notesText, ''])
      rowMetas.push({
        isCategoryBanner: false,
        isCasinha,
        categoryKey: group.key,
        scenario: item.status.scenario,
        accentColor: colors.accent,
        rowIndexInGroup: indexInGroup,
      })
    })
  }

  const colWidths = {
    room: 26,
    status: 46,
    checkin: 43,
    check: 19,
  }
  const notesWidth =
    usableWidth - colWidths.room - colWidths.status - colWidths.checkin - colWidths.check

  autoTable(doc, {
    startY: auxY + 1.9,
    margin: { left: marginX, right: marginX, bottom: 11 },
    head: [['Quarto', 'Status', 'Previsão de Check-in', 'Observações', 'Check']],
    body: bodyRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 10,
      textColor: [17, 24, 39],
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      cellPadding: { top: 1.3, bottom: 1.3, left: 2.2, right: 2.2 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.8,
      cellPadding: { top: 1.8, bottom: 1.8, left: 2.2, right: 2.2 },
    },
    columnStyles: {
      0: { cellWidth: colWidths.room, halign: 'center', fontStyle: 'bold', fontSize: 10.5 },
      1: { cellWidth: colWidths.status },
      2: { cellWidth: colWidths.checkin },
      3: { cellWidth: notesWidth, fontSize: 9.5 },
      4: { cellWidth: colWidths.check, halign: 'center' },
    },
    didParseCell(data) {
      if (data.section !== 'body') return
      const meta = rowMetas[data.row.index]
      if (!meta || meta.isCategoryBanner || !meta.scenario) return

      const colors = getScenarioColors(meta.scenario, (meta.rowIndexInGroup ?? 0) % 2 === 0)
      data.cell.styles.fillColor = colors.rowFill

      // Destaque dourado na célula do quarto para a Casinha da Vovó (15, 16 e 17)
      if (meta.isCasinha && data.column.index === 0) {
        data.cell.styles.fillColor = [253, 230, 138] // amber-200
        data.cell.styles.textColor = [120, 53, 15] // amber-900
      }

      if (data.column.index === 1) {
        data.cell.styles.textColor = colors.statusText
        if (
          meta.scenario === 'checkout' ||
          meta.scenario === 'turnover' ||
          meta.scenario === 'blocked' ||
          meta.scenario === 'checkin'
        ) {
          data.cell.styles.fontStyle = 'bold'
        }
      }

      if (data.column.index === 2) {
        data.cell.styles.textColor = colors.checkinText
        if (
          meta.scenario === 'checkin' ||
          meta.scenario === 'turnover' ||
          meta.scenario === 'blocked'
        ) {
          data.cell.styles.fontStyle = 'bold'
        }
      }
    },
    didDrawCell(data) {
      if (data.section !== 'body') return
      const meta = rowMetas[data.row.index]
      if (!meta) return

      // Faixa lateral colorida de identificação rápida na coluna 0
      if (!meta.isCategoryBanner && data.column.index === 0) {
        doc.setFillColor(...meta.accentColor)
        doc.rect(data.cell.x, data.cell.y, 1.8, data.cell.height, 'F')
      }

      // Checkbox vetorial nítido na coluna "Check"
      if (!meta.isCategoryBanner && data.column.index === 4) {
        const boxSize = 4.2
        const boxX = data.cell.x + (data.cell.width - boxSize) / 2
        const boxY = data.cell.y + (data.cell.height - boxSize) / 2
        doc.setFillColor(255, 255, 255)
        doc.setDrawColor(30, 41, 59)
        doc.setLineWidth(0.4)
        doc.rect(boxX, boxY, boxSize, boxSize, 'FD')
      }
    },
    didDrawPage(data) {
      // Rodapé de assinatura da governança
      const footerY = pageHeight - 5.5
      doc.setDrawColor(16, 185, 129)
      doc.setLineWidth(0.35)
      doc.line(marginX, footerY - 4.2, pageWidth - marginX, footerY - 4.2)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.8)
      doc.setTextColor(51, 65, 85)
      doc.text(
        'Responsável pela Governança: _______________________________     Término: _____:_____',
        marginX,
        footerY,
      )
      doc.text(
        `Iguassu Eco Hostel • Página ${data.pageNumber}`,
        pageWidth - marginX,
        footerY,
        { align: 'right' },
      )
    },
  })

  return doc
}

export function generateHousekeepingPdf(
  dateIso: string,
  roomsWithStatus: RoomWithStatus[],
): void {
  const doc = buildHousekeepingPdf(dateIso, roomsWithStatus)
  doc.save(`planilha-limpeza-iguassu-eco-hostel-${dateIso}.pdf`)
}
