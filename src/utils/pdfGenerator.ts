import jsPDF from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import {
  CASINHA_DA_VOVO_GROUP,
  computeDailySummary,
  mapPdfCheckinForecast,
  mapPdfNotes,
  mapPdfStatus,
  type RoomWithStatus,
} from '../types/hostel'
import { formatBrDate, formatBrDateWithWeekday } from './date'

interface PdfRowMeta {
  isGroupBanner: boolean
  isCasinha: boolean
  scenario?: RoomWithStatus['status']['scenario']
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
  const marginX = 10
  const usableWidth = pageWidth - marginX * 2
  const summary = computeDailySummary(roomsWithStatus)

  // ---- Cabeçalho ----
  doc.setFillColor(6, 78, 59) // emerald-900
  doc.rect(marginX, 8, 3.2, 11.5, 'F')

  doc.setTextColor(17, 24, 39)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('Planilha de Limpeza — Iguassu Eco Hostel', marginX + 5.5, 13.2)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(75, 85, 99)
  doc.text(
    'Governança & Arrumação • 27 Quartos (Quartos 15–17: Casinha da Vovó)',
    marginX + 5.5,
    18.3,
  )

  // Data selecionada à direita
  const formattedDate = formatBrDate(dateIso)
  const formattedDateFull = formatBrDateWithWeekday(dateIso)
  const nowTime = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(6, 78, 59)
  doc.text(formattedDate, pageWidth - marginX, 13, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(75, 85, 99)
  doc.text(`${formattedDateFull.replace(`${formattedDate} `, '')} • Emitido às ${nowTime}`, pageWidth - marginX, 18.2, {
    align: 'right',
  })

  // ---- Barra de Resumo no Topo ----
  const summaryY = 22.5
  const summaryH = 13
  const boxGap = 2.5
  const boxW = (usableWidth - boxGap * 3) / 4

  const summaryItems = [
    {
      label: 'LIMPEZA',
      value: `${summary.cleaningRooms} ${summary.cleaningRooms === 1 ? 'quarto' : 'quartos'}`,
      accent: [180, 83, 9] as [number, number, number],
      fill: [254, 243, 199] as [number, number, number],
    },
    {
      label: 'TOALHAS NECESSÁRIAS',
      value: `${summary.totalTowels} ${summary.totalTowels === 1 ? 'toalha' : 'toalhas'}`,
      accent: [15, 118, 110] as [number, number, number],
      fill: [204, 251, 241] as [number, number, number],
    },
    {
      label: 'REVISÃO',
      value: `${summary.revisionRooms} ${summary.revisionRooms === 1 ? 'quarto' : 'quartos'}`,
      accent: [51, 65, 85] as [number, number, number],
      fill: [241, 245, 249] as [number, number, number],
    },
    {
      label: 'CHEGADAS',
      value: `${summary.arrivalRooms} qtos (${summary.arrivalGuests} pax)`,
      accent: [6, 95, 70] as [number, number, number],
      fill: [209, 250, 229] as [number, number, number],
    },
  ]

  summaryItems.forEach((item, idx) => {
    const x = marginX + idx * (boxW + boxGap)
    doc.setFillColor(...item.fill)
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.25)
    doc.roundedRect(x, summaryY, boxW, summaryH, 1.5, 1.5, 'FD')

    // Barra lateral de destaque
    doc.setFillColor(...item.accent)
    doc.rect(x, summaryY, 1.8, summaryH, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.8)
    doc.setTextColor(71, 85, 105)
    doc.text(item.label, x + 3.8, summaryY + 4.4)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(15, 23, 42)
    doc.text(item.value, x + 3.8, summaryY + 10.2)
  })

  // Linha auxiliar discreta (Hóspedes na casa e Bloqueados)
  const auxY = summaryY + summaryH + 3.8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(71, 85, 105)
  doc.text(
    `Hóspedes na casa: ${summary.stayoverRooms}   •   Bloqueados: ${summary.blockedRooms}   •   Total: ${roomsWithStatus.length} quartos`,
    marginX,
    auxY,
  )

  // ---- Montagem das linhas da tabela com agrupamento da Casinha da Vovó (15–17) ----
  const sorted = [...roomsWithStatus].sort((a, b) => a.room.sort_order - b.room.sort_order)
  const bodyRows: RowInput[] = []
  const rowMetas: PdfRowMeta[] = []
  let insertedCasinhaBanner = false

  for (const item of sorted) {
    const isCasinha = item.room.group_name === CASINHA_DA_VOVO_GROUP

    if (isCasinha && !insertedCasinhaBanner) {
      insertedCasinhaBanner = true
      bodyRows.push([
        {
          content: 'CASINHA DA VOVÓ — Unidade Compartilhada (Quartos 15, 16 e 17)',
          colSpan: 5,
          styles: {
            fillColor: [254, 243, 199],
            textColor: [120, 53, 15],
            fontStyle: 'bold',
            fontSize: 7.5,
            halign: 'left',
            cellPadding: { top: 1.4, bottom: 1.4, left: 3, right: 2 },
          },
        },
      ])
      rowMetas.push({ isGroupBanner: true, isCasinha: true })
    }

    const roomLabel = isCasinha ? `${item.room.room_number} (Vovó)` : item.room.room_number
    const statusText = mapPdfStatus(item.status)
    const checkinText = mapPdfCheckinForecast(item.status)
    const notesText = mapPdfNotes(item.status)

    bodyRows.push([roomLabel, statusText, checkinText, notesText, ''])
    rowMetas.push({
      isGroupBanner: false,
      isCasinha,
      scenario: item.status.scenario,
    })
  }

  autoTable(doc, {
    startY: auxY + 2.2,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [['Quarto', 'Status', 'Previsão de Check-in', 'Observações', 'Check (   )']],
    body: bodyRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      textColor: [17, 24, 39],
      lineColor: [148, 163, 184],
      lineWidth: 0.22,
      cellPadding: { top: 1.55, bottom: 1.55, left: 2.2, right: 2.2 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.3,
      cellPadding: { top: 2.1, bottom: 2.1, left: 2.2, right: 2.2 },
    },
    columnStyles: {
      0: { cellWidth: 23, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 40 },
      2: { cellWidth: 38 },
      3: { cellWidth: usableWidth - 23 - 40 - 38 - 20 },
      4: { cellWidth: 20, halign: 'center' },
    },
    didParseCell(data) {
      if (data.section !== 'body') return
      const meta = rowMetas[data.row.index]
      if (!meta || meta.isGroupBanner) return

      // Fundo suave para destaque da Casinha da Vovó (quartos 15, 16, 17)
      if (meta.isCasinha) {
        data.cell.styles.fillColor = [255, 251, 235]
      } else if (data.row.index % 2 === 1) {
        data.cell.styles.fillColor = [248, 250, 252]
      }

      // Alto contraste tipográfico para tarefas prioritárias na impressão P&B ou colorida
      if (data.column.index === 1) {
        if (meta.scenario === 'checkout' || meta.scenario === 'turnover') {
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = [124, 45, 18]
        } else if (meta.scenario === 'blocked') {
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = [63, 63, 70]
        } else if (meta.scenario === 'stayover') {
          data.cell.styles.textColor = [3, 105, 161]
        }
      }

      if (data.column.index === 2) {
        if (meta.scenario === 'checkin' || meta.scenario === 'turnover') {
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = [6, 95, 70]
        } else if (meta.scenario === 'blocked') {
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = [63, 63, 70]
        }
      }
    },
    didDrawCell(data) {
      // Desenha o quadrado vetorial dentro do cabeçalho "Check (   )" -> "Check (☐)"
      if (data.section === 'head' && data.column.index === 4) {
        const sq = 2.6
        const sqX = data.cell.x + data.cell.width - 5.9
        const sqY = data.cell.y + (data.cell.height - sq) / 2
        doc.setDrawColor(255, 255, 255)
        doc.setLineWidth(0.35)
        doc.rect(sqX, sqY, sq, sq, 'S')
        return
      }

      if (data.section !== 'body') return
      const meta = rowMetas[data.row.index]
      if (!meta) return

      // Barra lateral âmbar escura em todas as linhas da Casinha da Vovó (banner + 15, 16, 17)
      if (meta.isCasinha && data.column.index === 0) {
        doc.setFillColor(180, 83, 9)
        doc.rect(data.cell.x, data.cell.y, 1.5, data.cell.height, 'F')
      }

      // Checkbox vetorial nítido na coluna "Check (☐)"
      if (!meta.isGroupBanner && data.column.index === 4) {
        const boxSize = 3.8
        const boxX = data.cell.x + (data.cell.width - boxSize) / 2
        const boxY = data.cell.y + (data.cell.height - boxSize) / 2
        doc.setDrawColor(30, 41, 59)
        doc.setLineWidth(0.35)
        doc.rect(boxX, boxY, boxSize, boxSize, 'S')
      }
    },
    didDrawPage(data) {
      // Rodapé de assinatura da governança
      const footerY = pageHeight - 7
      doc.setDrawColor(203, 213, 225)
      doc.setLineWidth(0.25)
      doc.line(marginX, footerY - 4.5, pageWidth - marginX, footerY - 4.5)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(71, 85, 105)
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
