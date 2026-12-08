import jsPDF from 'jspdf'
import {
  formatBrlFromCents,
  type CashClosingMeta,
  type CashClosingSummary,
} from '../types/cashClosing'
import { formatBrDate } from './date'

export interface CashClosingPdfRow {
  label: string
  value: string
  bold?: boolean
  shaded?: 'light' | 'strong'
}

/**
 * Monta as linhas da ficha de fechamento de caixa para impressão,
 * inspirada na ficha física do Iguassu Eco Hostel / Eco Suítes.
 */
export function buildCashClosingPdfRows(
  summary: CashClosingSummary,
  meta: CashClosingMeta,
): CashClosingPdfRow[] {
  const formatDeduction = (cents: number) =>
    cents > 0 ? `- ${formatBrlFromCents(cents)}` : formatBrlFromCents(0)

  return [
    {
      label: 'Dinheiro (R$)',
      value: formatBrlFromCents(summary.fields.cash.totalCents),
    },
    {
      label: 'Cartão Crédito',
      value: formatBrlFromCents(summary.fields.credit.totalCents),
    },
    {
      label: 'Cartão Débito',
      value: formatBrlFromCents(summary.fields.debit.totalCents),
    },
    {
      label: 'PIX/Outro',
      value: formatBrlFromCents(summary.fields.pix.totalCents),
    },
    {
      label: 'Total Vendas (Entradas)',
      value: formatBrlFromCents(summary.totalPaymentsCents),
      bold: true,
      shaded: 'light',
    },
    {
      label: 'Valor de Fundo de Caixa',
      value: formatDeduction(summary.fields.cashFloat.totalCents),
    },
    {
      label: 'Conta Hóspede',
      value: formatDeduction(summary.fields.guestAccount.totalCents),
    },
    {
      label: 'Conta de Funcionário',
      value: formatDeduction(summary.fields.staffAccount.totalCents),
    },
    {
      label: 'Sobra/Falta',
      value: meta.varianceNote.trim(),
    },
    {
      label: 'Total Geral',
      value: formatBrlFromCents(summary.finalTotalCents),
      bold: true,
      shaded: 'strong',
    },
    {
      label: 'Responsável',
      value: meta.responsibleName.trim(),
    },
  ]
}

/**
 * Desenha um discreto ornamento vetorial estilizado remetendo às Cataratas
 * abaixo do título "IGUASSU ECO HOSTEL", mantendo o visual limpo em P&B para impressão.
 */
function drawFallsEmblem(doc: jsPDF, centerX: number, topY: number): void {
  doc.setDrawColor(55, 65, 81)
  doc.setLineWidth(0.35)

  // Linhas horizontais de enquadramento
  doc.line(centerX - 24, topY + 2.5, centerX - 11, topY + 2.5)
  doc.line(centerX + 11, topY + 2.5, centerX + 24, topY + 2.5)

  // Quedas estilizadas centrais
  doc.setLineWidth(0.4)
  const drops = [-7, -4.2, -1.4, 1.4, 4.2, 7]
  for (let i = 0; i < drops.length; i += 1) {
    const x = centerX + drops[i]
    const h = i % 2 === 0 ? 5.2 : 4.0
    doc.line(x, topY, x, topY + h)
  }

  // Topo curvo suave da queda d'água
  doc.setLineWidth(0.45)
  doc.line(centerX - 8.5, topY, centerX + 8.5, topY)

  // Espuma / base ondulada discreta
  doc.setLineWidth(0.28)
  doc.line(centerX - 9.5, topY + 6.0, centerX + 9.5, topY + 6.0)
}

/**
 * Gera e baixa a ficha de Fechamento de Caixa em PDF (A5 retrato) pronta para impressão.
 */
export function generateCashClosingPdf(
  selectedDate: string,
  summary: CashClosingSummary,
  meta: CashClosingMeta,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5', // 148 x 210 mm — proporção fiel à ficha física e legível na impressão
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 9
  const frameX = margin
  const frameY = margin
  const frameW = pageWidth - margin * 2
  const frameH = pageHeight - margin * 2
  const centerX = pageWidth / 2

  // Moldura externa arredondada (igual à ficha impressa)
  doc.setDrawColor(45, 45, 45)
  doc.setLineWidth(0.45)
  doc.roundedRect(frameX, frameY, frameW, frameH, 2.5, 2.5, 'S')

  // Cabeçalho: IGUASSU ECO HOSTEL / ornamento / ECO SUÍTES
  doc.setTextColor(28, 25, 23)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('IGUASSU ECO HOSTEL', centerX, frameY + 9.5, { align: 'center' })

  drawFallsEmblem(doc, centerX, frameY + 11.8)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text('ECO SUÍTES', centerX, frameY + 22.8, { align: 'center' })

  // Linha Nome e Nº do caixa
  const metaRow1Y = frameY + 31.5
  const padX = 4.5
  const innerLeft = frameX + padX
  const innerRight = frameX + frameW - padX

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(35, 35, 35)
  doc.text('Nome:', innerLeft, metaRow1Y)

  const nomeLineStart = innerLeft + 12
  const caixaLabelX = frameX + frameW * 0.57
  const nomeLineEnd = caixaLabelX - 3

  doc.setDrawColor(90, 90, 90)
  doc.setLineWidth(0.25)
  doc.line(nomeLineStart, metaRow1Y + 0.8, nomeLineEnd, metaRow1Y + 0.8)

  if (meta.operatorName.trim()) {
    doc.setFont('helvetica', 'bold')
    doc.text(meta.operatorName.trim().slice(0, 26), nomeLineStart + 1.5, metaRow1Y - 0.3)
    doc.setFont('helvetica', 'normal')
  }

  doc.text('Nº do caixa:', caixaLabelX, metaRow1Y)
  const caixaLineStart = caixaLabelX + 20.5
  doc.line(caixaLineStart, metaRow1Y + 0.8, innerRight, metaRow1Y + 0.8)

  if (meta.registerNumber.trim()) {
    doc.setFont('helvetica', 'bold')
    doc.text(meta.registerNumber.trim().slice(0, 14), caixaLineStart + 1.5, metaRow1Y - 0.3)
    doc.setFont('helvetica', 'normal')
  }

  // Divisória horizontal completa abaixo de Nome / Nº do caixa
  const divider1Y = metaRow1Y + 3.2
  doc.setDrawColor(45, 45, 45)
  doc.setLineWidth(0.35)
  doc.line(frameX, divider1Y, frameX + frameW, divider1Y)

  // Linha Data: DD / MM / AAAA
  const dateRowY = divider1Y + 6.5
  const brDate = formatBrDate(selectedDate)
  const [dd = '', mm = '', yyyy = ''] = brDate.split('/')

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text('Data:', innerLeft, dateRowY)

  const d1Start = innerLeft + 11
  doc.setDrawColor(90, 90, 90)
  doc.setLineWidth(0.25)
  doc.line(d1Start, dateRowY + 0.8, d1Start + 10, dateRowY + 0.8)
  doc.text('/', d1Start + 11.2, dateRowY)
  doc.line(d1Start + 13.5, dateRowY + 0.8, d1Start + 23.5, dateRowY + 0.8)
  doc.text('/', d1Start + 24.7, dateRowY)
  doc.line(d1Start + 27, dateRowY + 0.8, d1Start + 41, dateRowY + 0.8)

  doc.setFont('helvetica', 'bold')
  doc.text(dd, d1Start + 5, dateRowY - 0.3, { align: 'center' })
  doc.text(mm, d1Start + 18.5, dateRowY - 0.3, { align: 'center' })
  doc.text(yyyy, d1Start + 34, dateRowY - 0.3, { align: 'center' })

  // Tabela principal de 2 colunas (Valores | Quantia)
  const tableTopY = dateRowY + 3.2
  const splitX = frameX + frameW * 0.54
  const headerRowH = 8.0
  const bodyRowH = 8.4
  const rows = buildCashClosingPdfRows(summary, meta)

  // Linha superior da tabela
  doc.setDrawColor(45, 45, 45)
  doc.setLineWidth(0.35)
  doc.line(frameX, tableTopY, frameX + frameW, tableTopY)

  // Cabeçalho "Valores"
  doc.setFillColor(245, 245, 244)
  doc.rect(frameX + 0.2, tableTopY + 0.2, frameW - 0.4, headerRowH - 0.4, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(35, 35, 35)
  doc.text('Valores', innerLeft, tableTopY + 5.4)
  doc.text('Quantia', innerRight, tableTopY + 5.4, { align: 'right' })

  let cursorY = tableTopY + headerRowH
  doc.line(frameX, cursorY, frameX + frameW, cursorY)

  // Linhas de valores
  for (const row of rows) {
    if (row.shaded === 'light') {
      doc.setFillColor(245, 245, 244)
      doc.rect(frameX + 0.2, cursorY + 0.2, frameW - 0.4, bodyRowH - 0.4, 'F')
    } else if (row.shaded === 'strong') {
      doc.setFillColor(231, 229, 228)
      doc.rect(frameX + 0.2, cursorY + 0.2, frameW - 0.4, bodyRowH - 0.4, 'F')
    }

    doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
    doc.setFontSize(row.bold ? 9.8 : 9.2)
    doc.setTextColor(28, 25, 23)
    doc.text(row.label, innerLeft, cursorY + 5.6)

    if (row.value) {
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
      doc.text(row.value, innerRight, cursorY + 5.6, { align: 'right' })
    }

    cursorY += bodyRowH
    doc.setDrawColor(65, 65, 65)
    doc.setLineWidth(0.28)
    doc.line(frameX, cursorY, frameX + frameW, cursorY)
  }

  // Divisória vertical central da tabela
  doc.setDrawColor(45, 45, 45)
  doc.setLineWidth(0.35)
  doc.line(splitX, tableTopY, splitX, cursorY)

  // Seção Observações no rodapé interno da moldura
  const obsTitleY = cursorY + 6.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(35, 35, 35)
  doc.text('Observações:', innerLeft, obsTitleY)

  const obsLineSpacing = 8.0
  const firstObsLineY = obsTitleY + 6.5
  const availableLines = Math.max(
    2,
    Math.min(4, Math.floor((frameY + frameH - 5 - firstObsLineY) / obsLineSpacing) + 1),
  )

  // Desenha linhas pautadas pontilhadas/leves para observações
  doc.setDrawColor(140, 140, 140)
  doc.setLineWidth(0.22)
  for (let i = 0; i < availableLines; i += 1) {
    const lineY = firstObsLineY + i * obsLineSpacing
    doc.line(innerLeft, lineY, innerRight, lineY)
  }

  // Escreve o texto das observações (se informado) sobre as linhas pautadas
  const trimmedObs = meta.observations.trim()
  if (trimmedObs) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    doc.setTextColor(28, 25, 23)
    const wrapped = doc.splitTextToSize(trimmedObs, innerRight - innerLeft) as string[]
    wrapped.slice(0, availableLines).forEach((line, idx) => {
      const textY = firstObsLineY + idx * obsLineSpacing - 1.1
      doc.text(line, innerLeft, textY)
    })
  }

  const safeDate = brDate.replace(/\//g, '-')
  doc.save(`fechamento-caixa-${safeDate}.pdf`)
  return doc
}
