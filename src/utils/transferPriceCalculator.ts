export type TransferPricingType = 'faixa' | 'faixa_total'

export interface TransferCalculatorService {
  id: string
  nome: string
  obs: string
  tipo: TransferPricingType
  limite: number
  valorAteLimite: number
  valorPorPaxAcima?: number
  valorAcimaTotal?: number
  taxaPorPax?: number
  avisoCotacao?: boolean
  temDirecao?: boolean
  temIdaVolta?: boolean
  maxPax: number
}

export interface TransferServiceSelection {
  active: boolean
  pax: number
  roundTrip: boolean
}

export interface CalculatedServicePrice {
  valor: number
  avisoCotacao: boolean
}

export const TRANSFER_CALCULATOR_SERVICES: TransferCalculatorService[] = [
  {
    id: 'cataratas_arg',
    nome: 'Transporte ida e volta Cataratas Argentina',
    obs: '+ R$ 20,00 de taxa de turismo por pessoa, sempre.',
    tipo: 'faixa',
    limite: 4,
    valorAteLimite: 600,
    valorPorPaxAcima: 150,
    taxaPorPax: 20,
    maxPax: 20,
  },
  {
    id: 'aeroporto',
    nome: 'Transporte do Aeroporto IGU/FOZ — "ida" ou "volta"',
    obs: 'O horário de retorno (out) precisa ser marcado com antecedência, sempre na meia hora (01h30, 02h30, 03h30...).',
    tipo: 'faixa',
    limite: 2,
    valorAteLimite: 50,
    valorPorPaxAcima: 20,
    temDirecao: true,
    maxPax: 20,
  },
  {
    id: 'transfer_aero_igr',
    nome: 'Transfer Aeroporto Iguazú (IGR/Argentina) — Somente Ida',
    obs: 'Para grupos a partir de 5 pessoas o serviço é feito de van — valor sujeito a cotação à parte.',
    tipo: 'faixa_total',
    limite: 4,
    valorAteLimite: 350,
    valorAcimaTotal: 550,
    avisoCotacao: true,
    maxPax: 20,
  },
  {
    id: 'transfer_hoteis_pi',
    nome: 'Transfer Hotéis e Centro de Puerto Iguazú - ARGENTINA',
    obs: 'Somente transfer de ida (não inclui passeio noturno).',
    tipo: 'faixa',
    limite: 4,
    valorAteLimite: 300,
    valorPorPaxAcima: 100,
    maxPax: 20,
  },
  {
    id: 'transfer_rodoviaria_foz',
    nome: 'Transfer Rodoviária de Foz',
    obs: 'Somente transfer de saída (out).',
    tipo: 'faixa',
    limite: 4,
    valorAteLimite: 150,
    valorPorPaxAcima: 50,
    maxPax: 20,
  },
  {
    id: 'transfer_centro_foz',
    nome: 'Transfer Centro de Foz',
    obs: 'Mesmo valor se precisar do retorno (marque a opção abaixo).',
    tipo: 'faixa',
    limite: 4,
    valorAteLimite: 120,
    valorPorPaxAcima: 30,
    temIdaVolta: true,
    maxPax: 20,
  },
]

export function formatCalculatorReal(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  return (
    'R$ ' +
    safe.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}

export function calculateTransferServicePrice(
  service: TransferCalculatorService,
  pax: number,
  roundTrip = false,
): CalculatedServicePrice {
  const clampedPax = Math.max(1, Math.min(service.maxPax, Math.floor(pax)))
  let valor = 0
  let avisoCotacao = false

  if (clampedPax <= service.limite) {
    valor = service.valorAteLimite
  } else if (service.tipo === 'faixa') {
    valor = clampedPax * (service.valorPorPaxAcima ?? 0)
  } else if (service.tipo === 'faixa_total') {
    valor = service.valorAcimaTotal ?? 0
    avisoCotacao = Boolean(service.avisoCotacao)
  }

  if (service.taxaPorPax) {
    valor += clampedPax * service.taxaPorPax
  }

  if (service.temIdaVolta && roundTrip) {
    valor = valor * 2
  }

  return { valor, avisoCotacao }
}

export function createInitialCalculatorSelections(): Record<string, TransferServiceSelection> {
  const state: Record<string, TransferServiceSelection> = {}
  for (const service of TRANSFER_CALCULATOR_SERVICES) {
    state[service.id] = { active: false, pax: 1, roundTrip: false }
  }
  return state
}

export function calculateTransferSelectionTotal(
  selections: Record<string, TransferServiceSelection>,
): { total: number; temCotacao: boolean; activeCount: number } {
  let total = 0
  let temCotacao = false
  let activeCount = 0

  for (const service of TRANSFER_CALCULATOR_SERVICES) {
    const sel = selections[service.id]
    if (!sel?.active) continue
    activeCount += 1
    const { valor, avisoCotacao } = calculateTransferServicePrice(
      service,
      sel.pax,
      sel.roundTrip,
    )
    total += valor
    if (avisoCotacao) temCotacao = true
  }

  return { total, temCotacao, activeCount }
}
