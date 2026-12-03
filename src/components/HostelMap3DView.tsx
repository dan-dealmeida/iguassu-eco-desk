import { useMemo, useRef, useState } from 'react'
import {
  Check,
  Compass,
  Eye,
  Home,
  Layers,
  LogIn,
  LogOut,
  RotateCcw,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  CASINHA_DA_VOVO_GROUP,
  SCENARIO_META,
  hasCheckinScenario,
  hasCheckoutScenario,
  type DailyStatusPatch,
  type RoomWithStatus,
} from '../types/hostel'
import {
  computeOccupancySummary,
  getOccupancyMeta,
  getRoomOccupancyInfo,
  type OccupancyState,
} from '../types/occupancy'

interface HostelMap3DViewProps {
  roomsWithStatus: RoomWithStatus[]
  savingRoomIds: Set<number>
  onPatchChange: (roomId: number, patch: DailyStatusPatch, immediate?: boolean) => void
  onGoToChecklist: () => void
  onGoToRooms: () => void
}

interface RoomLayoutBlock {
  roomId: number
  label: string
  zone: string
  x: number
  y: number
  w: number
  h: number
  baseHeight: number
  kind?: 'standard' | 'casinha' | 'container' | 'chale' | 'loft'
}

interface CommonAreaBlock {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  height: number
  topColor: string
  frontColor: string
  sideColor: string
  borderColor: string
  textColor: string
  kind?: 'ground' | 'pool' | 'reception' | 'building' | 'banner' | 'corridor'
}

const WORLD_WIDTH = 900
const WORLD_HEIGHT = 768

// Planta fiel ao PDF do Iguassu Eco Hostel
const ROOM_BLOCKS: RoomLayoutBlock[] = [
  // Casinha da Vovó (unidade consolidada 15–17)
  {
    roomId: 15,
    label: '15–17',
    zone: 'Casinha da Vovó',
    x: 320,
    y: 170,
    w: 176,
    h: 64,
    baseHeight: 34,
    kind: 'casinha',
  },

  // Casa Principal — linha superior (PDF tinha "Quarto 4 | Quarto 3 | Quarto 4"; direita corresponde ao Quarto 02)
  { roomId: 4, label: '04', zone: 'Casa Principal', x: 392, y: 284, w: 68, h: 42, baseHeight: 36 },
  { roomId: 3, label: '03', zone: 'Casa Principal', x: 460, y: 284, w: 68, h: 42, baseHeight: 36 },
  { roomId: 2, label: '02', zone: 'Casa Principal', x: 528, y: 284, w: 68, h: 42, baseHeight: 36 },

  // Casa Principal — linha inferior
  { roomId: 5, label: '05', zone: 'Casa Principal', x: 392, y: 334, w: 102, h: 36, baseHeight: 34 },
  { roomId: 1, label: '01', zone: 'Casa Principal', x: 494, y: 334, w: 102, h: 36, baseHeight: 34 },
  { roomId: 18, label: '18', zone: 'Casa Principal', x: 632, y: 334, w: 104, h: 36, baseHeight: 34 },

  // Quartos Meio — Bloco Esquerdo
  {
    roomId: 12,
    label: '12',
    zone: 'Quartos Meio · Frente',
    x: 286,
    y: 524,
    w: 104,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 13,
    label: '13',
    zone: 'Quartos Meio · Frente',
    x: 390,
    y: 524,
    w: 76,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 11,
    label: '11',
    zone: 'Quartos Meio · Fundo',
    x: 286,
    y: 562,
    w: 104,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 14,
    label: '14',
    zone: 'Quartos Meio · Fundo',
    x: 390,
    y: 562,
    w: 76,
    h: 38,
    baseHeight: 34,
  },

  // Quartos Meio — Bloco Direito
  {
    roomId: 7,
    label: '07',
    zone: 'Quartos Meio · Frente',
    x: 496,
    y: 524,
    w: 92,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 6,
    label: '06',
    zone: 'Quartos Meio · Frente',
    x: 588,
    y: 524,
    w: 84,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 8,
    label: '08',
    zone: 'Quartos Meio · Fundo',
    x: 496,
    y: 562,
    w: 92,
    h: 38,
    baseHeight: 34,
  },
  {
    roomId: 9,
    label: '09',
    zone: 'Quartos Meio · Fundo',
    x: 588,
    y: 562,
    w: 84,
    h: 38,
    baseHeight: 34,
  },

  // Loft 10
  {
    roomId: 10,
    label: 'LOFT 10',
    zone: 'Loft',
    x: 734,
    y: 522,
    w: 106,
    h: 76,
    baseHeight: 42,
    kind: 'loft',
  },

  // Chalé 27 (posição de referência acima da fileira de chalés)
  {
    roomId: 27,
    label: 'CHALÉ 27',
    zone: 'Chalés',
    x: 184,
    y: 628,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },

  // Containers
  {
    roomId: 20,
    label: 'CONT. 20',
    zone: 'Containers',
    x: 496,
    y: 632,
    w: 170,
    h: 40,
    baseHeight: 30,
    kind: 'container',
  },
  {
    roomId: 19,
    label: 'CONT. 19',
    zone: 'Containers',
    x: 672,
    y: 632,
    w: 168,
    h: 40,
    baseHeight: 30,
    kind: 'container',
  },

  // Chalés 26 a 21 (todos no mesmo tamanho do Chalé 27, alinhados na linha inferior)
  {
    roomId: 26,
    label: 'CHALÉ 26',
    zone: 'Chalés',
    x: 184,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
  {
    roomId: 25,
    label: 'CHALÉ 25',
    zone: 'Chalés',
    x: 298,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
  {
    roomId: 24,
    label: 'CHALÉ 24',
    zone: 'Chalés',
    x: 412,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
  {
    roomId: 23,
    label: 'CHALÉ 23',
    zone: 'Chalés',
    x: 526,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
  {
    roomId: 22,
    label: 'CHALÉ 22',
    zone: 'Chalés',
    x: 640,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
  {
    roomId: 21,
    label: 'CHALÉ 21',
    zone: 'Chalés',
    x: 754,
    y: 694,
    w: 92,
    h: 46,
    baseHeight: 38,
    kind: 'chale',
  },
]

const MAPPED_ROOM_IDS = new Set(ROOM_BLOCKS.map((b) => b.roomId))

const COMMON_AREAS: CommonAreaBlock[] = [
  {
    id: 'motorhome',
    label: 'ÁREA DE MOTORHOME',
    x: 24,
    y: 22,
    w: 432,
    h: 116,
    height: 6,
    topColor: '#e7e5e4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#a8a29e',
    textColor: '#57534e',
    kind: 'ground',
  },
  {
    id: 'deposito',
    label: 'DEPÓSITO',
    x: 252,
    y: 170,
    w: 68,
    h: 64,
    height: 24,
    topColor: '#e7e5e4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#a8a29e',
    textColor: '#44403c',
    kind: 'building',
  },
  {
    id: 'casinha-banner',
    label: 'CASINHA DA VOVÓ',
    x: 320,
    y: 152,
    w: 176,
    h: 18,
    height: 12,
    topColor: '#fde047',
    frontColor: '#eab308',
    sideColor: '#ca8a04',
    borderColor: '#ca8a04',
    textColor: '#422006',
    kind: 'banner',
  },
  {
    id: 'lavanderia',
    label: 'LAVANDERIA',
    x: 105,
    y: 180,
    w: 88,
    h: 64,
    height: 26,
    topColor: '#e7e5e4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#a8a29e',
    textColor: '#44403c',
    kind: 'building',
  },
  {
    id: 'burger',
    label: 'BURGER',
    x: 24,
    y: 294,
    w: 56,
    h: 40,
    height: 24,
    topColor: '#fed7aa',
    frontColor: '#fdba74',
    sideColor: '#fb923c',
    borderColor: '#ea580c',
    textColor: '#7c2d12',
    kind: 'building',
  },
  {
    id: 'cafe',
    label: 'CAFÉ',
    x: 105,
    y: 274,
    w: 88,
    h: 60,
    height: 28,
    topColor: '#fef3c7',
    frontColor: '#fde68a',
    sideColor: '#f59e0b',
    borderColor: '#d97706',
    textColor: '#78350f',
    kind: 'building',
  },
  {
    id: 'piscina',
    label: 'PISCINA',
    x: 24,
    y: 344,
    w: 169,
    h: 46,
    height: 6,
    topColor: '#38bdf8',
    frontColor: '#0284c7',
    sideColor: '#0369a1',
    borderColor: '#0284c7',
    textColor: '#ffffff',
    kind: 'pool',
  },
  {
    id: 'casa-principal-banner',
    label: 'CASA PRINCIPAL',
    x: 392,
    y: 266,
    w: 344,
    h: 18,
    height: 12,
    topColor: '#fde047',
    frontColor: '#eab308',
    sideColor: '#ca8a04',
    borderColor: '#ca8a04',
    textColor: '#422006',
    kind: 'banner',
  },
  {
    id: 'recepcao',
    label: 'RECEPÇÃO',
    x: 596,
    y: 284,
    w: 140,
    h: 42,
    height: 36,
    topColor: '#d1fae5',
    frontColor: '#6ee7b7',
    sideColor: '#10b981',
    borderColor: '#059669',
    textColor: '#064e3b',
    kind: 'reception',
  },
  {
    id: 'dmc',
    label: 'DMC',
    x: 632,
    y: 386,
    w: 76,
    h: 34,
    height: 22,
    topColor: '#e7e5e4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#a8a29e',
    textColor: '#44403c',
    kind: 'building',
  },
  {
    id: 'cozinha-hosp',
    label: 'COZINHA HOSP.',
    x: 596,
    y: 438,
    w: 112,
    h: 56,
    height: 28,
    topColor: '#fef3c7',
    frontColor: '#fde68a',
    sideColor: '#d97706',
    borderColor: '#d97706',
    textColor: '#78350f',
    kind: 'building',
  },
  {
    id: 'meio-frente-banner',
    label: 'QUARTOS MEIO - FRENTE',
    x: 286,
    y: 508,
    w: 386,
    h: 16,
    height: 10,
    topColor: '#fde047',
    frontColor: '#eab308',
    sideColor: '#ca8a04',
    borderColor: '#ca8a04',
    textColor: '#422006',
    kind: 'banner',
  },
  {
    id: 'meio-corredor',
    label: 'MEIO',
    x: 466,
    y: 524,
    w: 30,
    h: 76,
    height: 8,
    topColor: '#f5f5f4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#d6d3d1',
    textColor: '#57534e',
    kind: 'corridor',
  },
  {
    id: 'meio-fundo-banner',
    label: 'QUARTOS MEIO - FUNDO',
    x: 286,
    y: 600,
    w: 386,
    h: 16,
    height: 10,
    topColor: '#fde047',
    frontColor: '#eab308',
    sideColor: '#ca8a04',
    borderColor: '#ca8a04',
    textColor: '#422006',
    kind: 'banner',
  },
]

const LEGEND_STATES: OccupancyState[] = [
  'occupied_stayover',
  'occupied_checked_in',
  'occupied_checkout_pending',
  'awaiting_checkin',
  'vacant_after_checkout',
  'vacant',
  'blocked',
]

interface Box3DProps {
  x: number
  y: number
  w: number
  h: number
  height: number
  topColor: string
  frontColor: string
  sideColor: string
  borderColor: string
  shadow?: string
  lift?: number
  dimmed?: boolean
  interactive?: boolean
  selected?: boolean
  onClick?: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
  ariaLabel?: string
  children: React.ReactNode
}

function Box3D({
  x,
  y,
  w,
  h,
  height,
  topColor,
  frontColor,
  sideColor,
  borderColor,
  shadow,
  lift = 0,
  dimmed = false,
  interactive = false,
  selected = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
  ariaLabel,
  children,
}: Box3DProps) {
  const z = Math.max(4, height)

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation()
              onClick?.()
            }
          : undefined
      }
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick?.()
              }
            }
          : undefined
      }
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={interactive ? 'cursor-pointer focus:outline-none' : 'pointer-events-none'}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        transformStyle: 'preserve-3d',
        transform: `translateZ(${lift}px)`,
        opacity: dimmed ? 0.35 : 1,
        transition: 'transform 220ms ease, opacity 220ms ease',
      }}
    >
      {/* Sombra projetada no terreno */}
      <div
        style={{
          position: 'absolute',
          inset: -2,
          borderRadius: 4,
          background: 'rgba(15, 23, 42, 0.2)',
          filter: 'blur(4px)',
          transform: `translate3d(4px, 6px, ${-lift}px)`,
          pointerEvents: 'none',
        }}
      />

      {/* Parede Frontal (+Y) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: h,
          width: w,
          height: z,
          backgroundColor: frontColor,
          borderBottom: `1px solid ${borderColor}`,
          transformOrigin: '0 0',
          transform: 'rotateX(90deg)',
          transition: 'background-color 250ms ease, height 250ms ease',
        }}
      />

      {/* Parede Traseira (-Y) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w,
          height: z,
          backgroundColor: frontColor,
          transformOrigin: '0 0',
          transform: 'rotateX(90deg)',
          transition: 'background-color 250ms ease, height 250ms ease',
        }}
      />

      {/* Parede Direita (+X) */}
      <div
        style={{
          position: 'absolute',
          left: w,
          top: 0,
          width: z,
          height: h,
          backgroundColor: sideColor,
          transformOrigin: '0 0',
          transform: 'rotateY(-90deg)',
          transition: 'background-color 250ms ease, width 250ms ease',
        }}
      />

      {/* Parede Esquerda (-X) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: z,
          height: h,
          backgroundColor: sideColor,
          transformOrigin: '0 0',
          transform: 'rotateY(-90deg)',
          transition: 'background-color 250ms ease, width 250ms ease',
        }}
      />

      {/* Teto / Face Superior */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: topColor,
          border: selected ? '2.5px solid #0f172a' : `1.5px solid ${borderColor}`,
          boxShadow: selected
            ? '0 0 0 3px rgba(255,255,255,0.9), 0 0 18px rgba(15,23,42,0.45)'
            : shadow,
          transform: `translateZ(${z}px)`,
          transition: 'background-color 250ms ease, transform 250ms ease, box-shadow 250ms ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  )
}

export function HostelMap3DView({
  roomsWithStatus,
  savingRoomIds,
  onPatchChange,
  onGoToChecklist,
  onGoToRooms,
}: HostelMap3DViewProps) {
  const [tilt, setTilt] = useState(50)
  const [yaw, setYaw] = useState(-22)
  const [zoom, setZoom] = useState(0.86)
  const [highlightOccupiedOnly, setHighlightOccupiedOnly] = useState(false)
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null)
  const [hoveredRoomId, setHoveredRoomId] = useState<number | null>(null)

  const dragRef = useRef<{
    active: boolean
    startX: number
    startY: number
    startYaw: number
    startTilt: number
  }>({ active: false, startX: 0, startY: 0, startYaw: -22, startTilt: 50 })

  const roomMap = useMemo(() => {
    const map = new Map<number, RoomWithStatus>()
    for (const item of roomsWithStatus) {
      map.set(item.room.id, item)
    }
    return map
  }, [roomsWithStatus])

  const summary = useMemo(
    () => computeOccupancySummary(roomsWithStatus),
    [roomsWithStatus],
  )

  const unmappedRooms = useMemo(
    () => roomsWithStatus.filter(({ room }) => !MAPPED_ROOM_IDS.has(room.id)),
    [roomsWithStatus],
  )

  const selectedItem = selectedRoomId ? roomMap.get(selectedRoomId) ?? null : null
  const selectedBlock = selectedRoomId
    ? ROOM_BLOCKS.find((b) => b.roomId === selectedRoomId) ?? null
    : null

  const occupancyPct =
    summary.totalRooms > 0
      ? Math.round((summary.occupiedNow / summary.totalRooms) * 100)
      : 0

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[role="button"]')) return
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: yaw,
      startTilt: tilt,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setYaw(dragRef.current.startYaw - dx * 0.35)
    setTilt(Math.max(0, Math.min(70, dragRef.current.startTilt - dy * 0.3)))
  }

  const handlePointerUp = () => {
    dragRef.current.active = false
  }

  const applyCameraPreset = (preset: 'iso' | 'top' | 'front') => {
    if (preset === 'iso') {
      setTilt(50)
      setYaw(-22)
      setZoom(0.86)
    } else if (preset === 'top') {
      setTilt(0)
      setYaw(0)
      setZoom(0.82)
    } else {
      setTilt(62)
      setYaw(0)
      setZoom(0.88)
    }
  }

  return (
    <div className="space-y-3.5">
      {/* KPIs de ocupação em tempo real */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl border border-sky-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-800">
            Com pessoas agora
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-stone-900">
              {summary.occupiedNow}
            </span>
            <span className="text-xs font-semibold text-stone-500">
              / {summary.totalRooms} ({occupancyPct}%)
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            {summary.stayoverCount} stay-over · {summary.checkedInCount} check-in ·{' '}
            {summary.checkoutPendingCount} saindo
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            Aguardando saída
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-amber-700">
              {summary.checkoutPendingCount}
            </span>
            <span className="text-xs text-stone-500">ainda no quarto</span>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Checkout ainda não marcado
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Aguardando chegada
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-700">
              {summary.awaitingCheckinCount}
            </span>
            <span className="text-xs text-stone-500">vazios por enquanto</span>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Check-in previsto hoje
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
            Livres / Bloqueados
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-stone-800">
              {summary.vacantNowCount}
            </span>
            <span className="text-xs text-stone-500">
              livres · {summary.blockedCount} bloq.
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Inclui saídas já concluídas
          </p>
        </div>
      </section>

      {/* Barra de controles 3D + Destaque */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyCameraPreset('iso')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tilt >= 35 && yaw !== 0
                ? 'bg-emerald-700 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            3D Isométrico
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('front')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tilt >= 35 && yaw === 0
                ? 'bg-emerald-700 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Frontal 3D
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('top')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tilt === 0
                ? 'bg-emerald-700 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Planta 2D
          </button>

          <div className="h-5 w-px bg-stone-200 mx-1 hidden sm:block" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
            title="Diminuir zoom"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="text-[11px] font-semibold text-stone-500 min-w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
            title="Aumentar zoom"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('iso')}
            title="Resetar câmera"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHighlightOccupiedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              highlightOccupiedOnly
                ? 'bg-sky-600 border-sky-600 text-white shadow-2xs'
                : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {highlightOccupiedOnly ? 'Mostrando foco: Com pessoas' : 'Destacar com pessoas'}
          </button>
          <span className="text-[11px] text-stone-500 hidden md:inline">
            Arraste para girar o mapa 3D · Clique em um quarto para detalhes
          </span>
        </div>
      </div>

      {/* Área principal: Palco 3D + Painel lateral de detalhes */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-3.5 items-start">
        <div className="rounded-2xl border border-stone-200 bg-gradient-to-b from-emerald-50/70 via-stone-100 to-emerald-100/50 shadow-xs overflow-hidden">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={() => setSelectedRoomId(null)}
            className="relative w-full h-[540px] sm:h-[640px] flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing touch-none"
            style={{ perspective: '1500px' }}
          >
            {/* Plano 3D do terreno do Iguassu Eco Hostel */}
            <div
              style={{
                width: WORLD_WIDTH,
                height: WORLD_HEIGHT,
                position: 'relative',
                transformStyle: 'preserve-3d',
                transform: `scale(${zoom}) rotateX(${tilt}deg) rotateZ(${yaw}deg)`,
                transition: dragRef.current.active ? 'none' : 'transform 260ms ease-out',
                borderRadius: 20,
                background:
                  'linear-gradient(145deg, #dcfce7 0%, #d9f99d 32%, #ecfccb 68%, #d1fae5 100%)',
                border: '3px solid #86efac',
                boxShadow: '0 32px 60px rgba(15, 23, 42, 0.22)',
              }}
            >
              {/* Base espessa da maquete */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: WORLD_HEIGHT,
                  width: WORLD_WIDTH,
                  height: 16,
                  background: '#166534',
                  transformOrigin: '0 0',
                  transform: 'rotateX(90deg) translateY(-16px)',
                  pointerEvents: 'none',
                }}
              />

              {/* Caminhos internos sutis da propriedade */}
              <div
                style={{
                  position: 'absolute',
                  left: 208,
                  top: 154,
                  width: 32,
                  height: 518,
                  background: 'rgba(255,255,255,0.45)',
                  borderRadius: 12,
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: 208,
                  top: 416,
                  width: 376,
                  height: 26,
                  background: 'rgba(255,255,255,0.45)',
                  borderRadius: 12,
                  pointerEvents: 'none',
                }}
              />

              {/* Áreas comuns e faixas da planta */}
              {COMMON_AREAS.map((area) => (
                <Box3D
                  key={area.id}
                  x={area.x}
                  y={area.y}
                  w={area.w}
                  h={area.h}
                  height={area.height}
                  topColor={area.topColor}
                  frontColor={area.frontColor}
                  sideColor={area.sideColor}
                  borderColor={area.borderColor}
                  dimmed={highlightOccupiedOnly && area.kind !== 'banner'}
                >
                  {area.kind === 'pool' ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-sky-300 via-cyan-400 to-sky-500">
                      <span className="text-[11px] font-extrabold tracking-widest text-white drop-shadow-xs">
                        {area.label}
                      </span>
                    </div>
                  ) : area.kind === 'corridor' ? (
                    <span
                      className="text-[10px] font-extrabold tracking-[0.3em]"
                      style={{ color: area.textColor, writingMode: 'vertical-rl' }}
                    >
                      {area.label}
                    </span>
                  ) : (
                    <span
                      className={`text-center font-extrabold leading-tight px-1 ${
                        area.kind === 'banner' ? 'text-[10px] tracking-wider' : 'text-[11px]'
                      }`}
                      style={{ color: area.textColor }}
                    >
                      {area.label}
                    </span>
                  )}
                </Box3D>
              ))}

              {/* Blocos 3D dos quartos com cor dinâmica por ocupação */}
              {ROOM_BLOCKS.map((block) => {
                const item = roomMap.get(block.roomId)
                if (!item) return null
                const occ = getRoomOccupancyInfo(item.status)
                const isSelected = selectedRoomId === block.roomId
                const isHovered = hoveredRoomId === block.roomId
                const isDimmed = highlightOccupiedOnly && !occ.hasPeopleNow
                const dynamicHeight = block.baseHeight + (occ.hasPeopleNow ? 10 : 0)
                const lift = isSelected ? 10 : isHovered ? 6 : 0

                return (
                  <Box3D
                    key={block.roomId}
                    x={block.x}
                    y={block.y}
                    w={block.w}
                    h={block.h}
                    height={dynamicHeight}
                    topColor={occ.topColor}
                    frontColor={occ.frontColor}
                    sideColor={occ.sideColor}
                    borderColor={occ.borderColor}
                    shadow={
                      occ.glowColor !== 'transparent'
                        ? `0 0 14px ${occ.glowColor}`
                        : undefined
                    }
                    lift={lift}
                    dimmed={isDimmed}
                    interactive
                    selected={isSelected}
                    ariaLabel={`Quarto ${item.room.room_number} — ${occ.label}`}
                    onClick={() => setSelectedRoomId(block.roomId)}
                    onMouseEnter={() => setHoveredRoomId(block.roomId)}
                    onMouseLeave={() =>
                      setHoveredRoomId((prev) => (prev === block.roomId ? null : prev))
                    }
                  >
                    <div
                      className="w-full h-full flex flex-col items-center justify-center px-1 relative"
                      style={{ color: occ.textColor }}
                    >
                      {/* Linhas sutis internas na Casinha da Vovó (15, 16, 17, BAN, COZ) */}
                      {block.kind === 'casinha' && (
                        <div className="absolute inset-0 pointer-events-none opacity-25 grid grid-cols-4 border-collapse">
                          <div className="border-r border-current" />
                          <div className="border-r border-current" />
                          <div className="border-r border-current" />
                          <div />
                        </div>
                      )}

                      {/* Estrias sutis nos Containers */}
                      {block.kind === 'container' && (
                        <div
                          className="absolute inset-0 pointer-events-none opacity-15"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 10px)',
                          }}
                        />
                      )}

                      <div className="flex items-center gap-1 relative z-10">
                        {occ.hasPeopleNow && (
                          <span className="inline-block h-2 w-2 rounded-full bg-white shadow-xs animate-pulse shrink-0" />
                        )}
                        <span className="text-[11px] font-black tracking-tight leading-none">
                          {block.label}
                        </span>
                      </div>

                      <span className="text-[9px] font-bold opacity-90 leading-tight mt-0.5 truncate max-w-full relative z-10">
                        {occ.hasPeopleNow
                          ? item.status.guests_count > 0
                            ? `${item.status.guests_count} pax`
                            : occ.shortLabel
                          : occ.state === 'awaiting_checkin' && item.status.guests_count > 0
                            ? `Chega ${item.status.guests_count}p`
                            : occ.shortLabel}
                      </span>
                    </div>
                  </Box3D>
                )
              })}
            </div>
          </div>

          {/* Legenda de cores */}
          <div className="border-t border-stone-200 bg-white/95 px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {LEGEND_STATES.map((state) => {
              const meta = getOccupancyMeta(state)
              return (
                <div key={state} className="inline-flex items-center gap-1.5 text-[11px] text-stone-700">
                  <span
                    className="h-3 w-3 rounded-xs border shrink-0"
                    style={{
                      backgroundColor: meta.topColor,
                      borderColor: meta.borderColor,
                    }}
                  />
                  <span className="font-semibold">{meta.shortLabel}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Painel lateral: Detalhes do quarto selecionado + unidades fora da planta */}
        <aside className="space-y-3">
          {selectedItem ? (
            (() => {
              const { room, status } = selectedItem
              const occ = getRoomOccupancyInfo(status)
              const scenarioMeta = SCENARIO_META[status.scenario]
              const isCasinha = room.group_name === CASINHA_DA_VOVO_GROUP
              const isSaving = savingRoomIds.has(room.id)
              const canToggleCheckout = hasCheckoutScenario(status.scenario)
              const canToggleCheckin = hasCheckinScenario(status.scenario)

              return (
                <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center h-7 min-w-8 px-2 rounded-lg bg-stone-900 text-white text-xs font-extrabold">
                          {room.room_number}
                        </span>
                        <h3 className="text-sm font-bold text-stone-900">
                          {isCasinha ? 'Casinha da Vovó' : `Quarto ${room.room_number}`}
                        </h3>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-1">
                        {selectedBlock ? selectedBlock.zone : 'Unidade adicional'}
                      </p>
                    </div>
                    {isSaving && (
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-500 animate-pulse mt-1" />
                    )}
                  </div>

                  {/* Status atual de ocupação */}
                  <div
                    className="rounded-xl p-3 border"
                    style={{
                      backgroundColor: `${occ.topColor}18`,
                      borderColor: occ.borderColor,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${occ.badgeBg} ${occ.badgeText}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${occ.dotColor}`} />
                        {occ.hasPeopleNow ? 'Com pessoas agora' : 'Sem pessoas agora'}
                      </span>
                      {status.guests_count > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-700">
                          <Users className="h-3.5 w-3.5 text-emerald-700" />
                          {status.guests_count} pax
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-stone-900 mt-2">{occ.label}</p>
                    <p className="text-[11px] text-stone-600 mt-0.5">{occ.description}</p>
                  </div>

                  {/* Cenário no mapa de limpeza */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500">Mapa da limpeza:</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${scenarioMeta.badgeBg} ${scenarioMeta.badgeText}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${scenarioMeta.dotColor}`} />
                        {scenarioMeta.shortLabel}
                      </span>
                    </div>
                    {status.blocked_reason.trim() && (
                      <p className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[11px] text-zinc-800">
                        <strong>Motivo bloqueio:</strong> {status.blocked_reason.trim()}
                      </p>
                    )}
                    {status.notes.trim() && (
                      <p className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5 text-[11px] text-stone-700">
                        <strong>Obs. governança:</strong> {status.notes.trim()}
                      </p>
                    )}
                    {status.checkout_notes.trim() && (
                      <p className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-950">
                        <strong>Nota checkout:</strong> {status.checkout_notes.trim()}
                      </p>
                    )}
                    {status.checkin_notes.trim() && (
                      <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-950">
                        <strong>Nota check-in:</strong> {status.checkin_notes.trim()}
                      </p>
                    )}
                  </div>

                  {/* Ações rápidas de Checkout / Check-in direto no mapa */}
                  {(canToggleCheckout || canToggleCheckin) && (
                    <div className="pt-2 border-t border-stone-100 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                        Atualização rápida
                      </p>
                      {canToggleCheckout && (
                        <button
                          type="button"
                          onClick={() =>
                            onPatchChange(
                              room.id,
                              { checkout_done: !status.checkout_done },
                              true,
                            )
                          }
                          className={`w-full inline-flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                            status.checkout_done
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <LogOut className="h-3.5 w-3.5" />
                            {status.checkout_done ? 'Checkout concluído' : 'Marcar checkout feito'}
                          </span>
                          {status.checkout_done && <Check className="h-4 w-4" />}
                        </button>
                      )}
                      {canToggleCheckin && (
                        <button
                          type="button"
                          onClick={() =>
                            onPatchChange(
                              room.id,
                              { checkin_done: !status.checkin_done },
                              true,
                            )
                          }
                          className={`w-full inline-flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                            status.checkin_done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <LogIn className="h-3.5 w-3.5" />
                            {status.checkin_done ? 'Check-in concluído' : 'Marcar check-in feito'}
                          </span>
                          {status.checkin_done && <Check className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-stone-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onGoToRooms}
                      className="flex-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 cursor-pointer"
                    >
                      Editar em Quartos
                    </button>
                    <button
                      type="button"
                      onClick={onGoToChecklist}
                      className="flex-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 cursor-pointer"
                    >
                      Ver Checklist
                    </button>
                  </div>
                </div>
              )
            })()
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-2 text-stone-900">
                <Home className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-bold">Como funciona o Mapa 3D</h3>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                As cores combinam o <strong>Mapa de Quartos</strong> com as marcações do{' '}
                <strong>Checklist (Saídas & Chegadas)</strong> para mostrar quem está no hostel
                agora:
              </p>
              <ul className="space-y-1.5 text-[11px] text-stone-600">
                <li>
                  <strong className="text-sky-700">Azul:</strong> Stay-over (hóspede na casa).
                </li>
                <li>
                  <strong className="text-emerald-700">Verde escuro:</strong> Check-in já marcado
                  como chegou.
                </li>
                <li>
                  <strong className="text-amber-700">Laranja:</strong> Checkout previsto, mas ainda
                  não saiu.
                </li>
                <li>
                  <strong className="text-teal-700">Verde claro:</strong> Vazio agora, aguardando
                  chegada hoje.
                </li>
                <li>
                  <strong className="text-stone-700">Cinza / Amarelo claro:</strong> Livre ou saída
                  já concluída.
                </li>
              </ul>
              <p className="text-[11px] text-stone-500 pt-1">
                Clique em qualquer quarto no mapa 3D para inspecionar notas ou marcar saída/chegada
                direto daqui.
              </p>
            </div>
          )}

          {/* Unidades que existem no sistema mas não constam na planta do PDF (25, 26, 27) */}
          {unmappedRooms.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Outras unidades (fora da planta)
                </h4>
                <span className="text-[11px] font-semibold text-stone-400">
                  {unmappedRooms.length}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {unmappedRooms.map(({ room, status }) => {
                  const occ = getRoomOccupancyInfo(status)
                  const isSelected = selectedRoomId === room.id
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`rounded-xl p-2 text-center border transition-all cursor-pointer ${
                        isSelected ? 'ring-2 ring-stone-900 ring-offset-1' : ''
                      }`}
                      style={{
                        backgroundColor: occ.topColor,
                        borderColor: occ.borderColor,
                        color: occ.textColor,
                      }}
                    >
                      <div className="text-xs font-black">{room.room_number}</div>
                      <div className="text-[9px] font-bold truncate">{occ.shortLabel}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
