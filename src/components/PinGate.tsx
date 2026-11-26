import { useState, type FormEvent } from 'react'
import { Leaf, Lock, ShieldCheck, AlertCircle } from 'lucide-react'

const STORAGE_KEY = 'iguassu_eco_hostel_pin_unlocked'
const DEFAULT_DEV_PIN = '2026'

export function getConfiguredPin(): { pin: string; isFallback: boolean } {
  const envPin = (import.meta.env.VITE_APP_PIN as string | undefined)?.trim()
  if (envPin) {
    return { pin: envPin, isFallback: false }
  }
  return { pin: DEFAULT_DEV_PIN, isFallback: true }
}

export function isPinUnlocked(): boolean {
  try {
    return (
      sessionStorage.getItem(STORAGE_KEY) === '1' ||
      localStorage.getItem(STORAGE_KEY) === '1'
    )
  } catch {
    return false
  }
}

export function clearPinUnlock(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage error
  }
}

interface PinGateProps {
  onUnlock: () => void
}

export function PinGate({ onUnlock }: PinGateProps) {
  const [inputPin, setInputPin] = useState('')
  const [rememberDevice, setRememberDevice] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { pin: expectedPin, isFallback } = getConfiguredPin()

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (inputPin.trim() === expectedPin) {
      try {
        if (rememberDevice) {
          localStorage.setItem(STORAGE_KEY, '1')
        } else {
          sessionStorage.setItem(STORAGE_KEY, '1')
        }
      } catch {
        // Ignore storage error
      }
      setErrorMessage(null)
      onUnlock()
      return
    }

    setErrorMessage('PIN incorreto. Verifique com a equipe da recepção.')
    setInputPin('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl border border-emerald-950/10 overflow-hidden">
        <div className="bg-emerald-900 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Leaf className="h-6 w-6 text-emerald-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight leading-tight">
                Iguassu Eco Hostel
              </h1>
              <p className="text-xs text-emerald-200 mt-0.5">
                Painel de Recepção & Governança
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="reception-pin"
              className="flex items-center gap-1.5 text-sm font-semibold text-stone-700 mb-2"
            >
              <Lock className="h-4 w-4 text-emerald-700" />
              PIN de Acesso da Recepção
            </label>
            <input
              id="reception-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={inputPin}
              onChange={(e) => {
                setInputPin(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder="Digite o PIN compartilhado"
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 text-center text-lg font-semibold tracking-[0.3em] text-stone-900 placeholder:tracking-normal placeholder:text-sm placeholder:font-normal focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs text-stone-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
            />
            Manter este computador da recepção conectado
          </label>

          <button
            type="submit"
            disabled={!inputPin.trim()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 text-sm transition-colors shadow-sm cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            Entrar no Painel
          </button>

          {isFallback && (
            <p className="text-[11px] text-center text-stone-400 leading-relaxed">
              Ambiente sem <code className="font-mono text-stone-500">VITE_APP_PIN</code> configurado.
              PIN padrão temporário: <strong className="text-stone-600">{DEFAULT_DEV_PIN}</strong>.
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
