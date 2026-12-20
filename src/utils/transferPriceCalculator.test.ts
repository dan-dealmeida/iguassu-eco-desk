import { describe, expect, it } from 'vitest'
import {
  TRANSFER_CALCULATOR_SERVICES,
  calculateTransferSelectionTotal,
  calculateTransferServicePrice,
  createInitialCalculatorSelections,
  formatCalculatorReal,
} from './transferPriceCalculator'

function getService(id: string) {
  const found = TRANSFER_CALCULATOR_SERVICES.find((s) => s.id === id)
  if (!found) throw new Error(`Service not found: ${id}`)
  return found
}

describe('Calculadora de preços de transfer', () => {
  it('calcula Cataratas Argentina com taxa de R$ 20 por pessoa até o limite e acima do limite', () => {
    const service = getService('cataratas_arg')
    expect(calculateTransferServicePrice(service, 1)).toEqual({ valor: 620, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 4)).toEqual({ valor: 680, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 5)).toEqual({ valor: 850, avisoCotacao: false })
  })

  it('calcula Aeroporto IGU/FOZ até 2 pessoas e acima de 2 pessoas', () => {
    const service = getService('aeroporto')
    expect(calculateTransferServicePrice(service, 1)).toEqual({ valor: 50, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 2)).toEqual({ valor: 50, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 3)).toEqual({ valor: 60, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 6)).toEqual({ valor: 120, avisoCotacao: false })
  })

  it('calcula Aeroporto IGR com valor fixo de van e aviso de cotação a partir de 5 pessoas', () => {
    const service = getService('transfer_aero_igr')
    expect(calculateTransferServicePrice(service, 4)).toEqual({ valor: 350, avisoCotacao: false })
    expect(calculateTransferServicePrice(service, 5)).toEqual({ valor: 550, avisoCotacao: true })
    expect(calculateTransferServicePrice(service, 10)).toEqual({ valor: 550, avisoCotacao: true })
  })

  it('calcula Hotéis Puerto Iguazú e Rodoviária de Foz corretamente', () => {
    const pi = getService('transfer_hoteis_pi')
    expect(calculateTransferServicePrice(pi, 4)).toEqual({ valor: 300, avisoCotacao: false })
    expect(calculateTransferServicePrice(pi, 5)).toEqual({ valor: 500, avisoCotacao: false })

    const rodo = getService('transfer_rodoviaria_foz')
    expect(calculateTransferServicePrice(rodo, 4)).toEqual({ valor: 150, avisoCotacao: false })
    expect(calculateTransferServicePrice(rodo, 5)).toEqual({ valor: 250, avisoCotacao: false })
  })

  it('calcula Centro de Foz dobrando valor quando ida e volta está marcado', () => {
    const centro = getService('transfer_centro_foz')
    expect(calculateTransferServicePrice(centro, 3, false)).toEqual({
      valor: 120,
      avisoCotacao: false,
    })
    expect(calculateTransferServicePrice(centro, 3, true)).toEqual({
      valor: 240,
      avisoCotacao: false,
    })
    expect(calculateTransferServicePrice(centro, 5, true)).toEqual({
      valor: 300,
      avisoCotacao: false,
    })
  })

  it('soma múltiplos serviços selecionados e propaga aviso de cotação', () => {
    const selections = createInitialCalculatorSelections()
    selections.aeroporto = { active: true, pax: 2, roundTrip: false }
    selections.transfer_aero_igr = { active: true, pax: 6, roundTrip: false }
    selections.transfer_centro_foz = { active: true, pax: 4, roundTrip: true }

    expect(calculateTransferSelectionTotal(selections)).toEqual({
      total: 50 + 550 + 240,
      temCotacao: true,
      activeCount: 3,
    })
  })

  it('formata valores em reais (pt-BR)', () => {
    expect(formatCalculatorReal(680)).toBe('R$ 680,00')
  })
})
