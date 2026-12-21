import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  measureScaleRuler,
  type ScaleRulerMeasurement,
  type ScaleRulerPoint,
} from '../lib/scaleRuler'

export interface ScaleRulerOverlayProps {
  /** Active measure mode — when false the overlay ignores pointers. */
  active: boolean
  /** Pixels per real-world centimeter for the current canvas scale. */
  pxPerCm: number
  /** Kept measurement (persists until cleared / view change / toggle off). */
  measurement: ScaleRulerMeasurement | null
  onMeasurementChange: (next: ScaleRulerMeasurement | null) => void
  className?: string
}

/**
 * Pointer-driven technical dimension overlay for ComparisonCanvas.
 * Draws end ticks, a dimension line, and a high-contrast live readout pill.
 */
export function ScaleRulerOverlay({
  active,
  pxPerCm,
  measurement,
  onMeasurementChange,
  className,
}: ScaleRulerOverlayProps) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<ScaleRulerMeasurement | null>(null)
  const [dragging, setDragging] = useState(false)
  const originRef = useRef<ScaleRulerPoint | null>(null)

  // Drop in-progress drag state when the parent turns Régua off.
  if (!active && (draft !== null || dragging)) {
    setDraft(null)
    setDragging(false)
  }

  function clientToLocal(clientX: number, clientY: number): ScaleRulerPoint | null {
    const node = surfaceRef.current
    if (!node) return null
    const rect = node.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    }
  }

  function buildMeasurement(
    start: ScaleRulerPoint,
    end: ScaleRulerPoint,
    shiftKey: boolean,
  ): ScaleRulerMeasurement {
    return measureScaleRuler(start, end, pxPerCm, { shiftKey })
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!active || event.button !== 0) return
    const point = clientToLocal(event.clientX, event.clientY)
    if (!point) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    originRef.current = point
    setDragging(true)
    const next = buildMeasurement(point, point, event.shiftKey)
    setDraft(next)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging || !originRef.current) return
    const point = clientToLocal(event.clientX, event.clientY)
    if (!point) return
    setDraft(buildMeasurement(originRef.current, point, event.shiftKey))
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging || !originRef.current) return
    const point = clientToLocal(event.clientX, event.clientY)
    if (point) {
      const next = buildMeasurement(originRef.current, point, event.shiftKey)
      onMeasurementChange(next)
      setDraft(null)
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    originRef.current = null
    setDragging(false)
  }

  const visible = draft ?? measurement
  const showOverlay = active && visible !== null && visible.distanceCm >= 0

  return (
    <div
      ref={surfaceRef}
      className={
        active
          ? `absolute inset-0 z-20 touch-none select-none cursor-crosshair ${className ?? ''}`
          : `pointer-events-none absolute inset-0 z-20 ${className ?? ''}`
      }
      data-testid="scale-ruler-overlay"
      data-active={active ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      aria-hidden={!active}
    >
      {showOverlay && visible ? (
        <ScaleRulerGraphic measurement={visible} live={Boolean(draft)} />
      ) : null}
      {active ? (
        <span className="sr-only" aria-live="polite">
          {visible
            ? `Medição ${visible.label}${visible.deltaLabel ? `, ${visible.deltaLabel}` : ''}`
            : 'Régua ativa. Arraste entre dois pontos para medir.'}
        </span>
      ) : null}
    </div>
  )
}

function ScaleRulerGraphic({
  measurement,
  live,
}: {
  measurement: ScaleRulerMeasurement
  live: boolean
}) {
  const { start, end, midpoint, label, deltaLabel } = measurement
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  const tick = 8

  // Unit normal for end ticks (perpendicular to the dimension line).
  const nx = length > 0 ? -dy / length : 0
  const ny = length > 0 ? dx / length : 1

  const tickStart = {
    x1: start.x + nx * tick,
    y1: start.y + ny * tick,
    x2: start.x - nx * tick,
    y2: start.y - ny * tick,
  }
  const tickEnd = {
    x1: end.x + nx * tick,
    y1: end.y + ny * tick,
    x2: end.x - nx * tick,
    y2: end.y - ny * tick,
  }

  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      data-testid="scale-ruler-graphic"
      data-live={live ? 'true' : 'false'}
      aria-hidden="true"
    >
      {/* Soft halo so the line stays readable on light/dark silhouettes */}
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="var(--color-surface)"
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.85}
      />
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="var(--color-ink)"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <line
        {...tickStart}
        stroke="var(--color-ink)"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <line
        {...tickEnd}
        stroke="var(--color-ink)"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <circle cx={start.x} cy={start.y} r={3.25} fill="var(--color-ink)" />
      <circle cx={end.x} cy={end.y} r={3.25} fill="var(--color-ink)" />

      <foreignObject
        x={midpoint.x - 88}
        y={midpoint.y - 28}
        width={176}
        height={56}
        style={{ overflow: 'visible' }}
      >
        <div className="flex h-full w-full items-center justify-center">
          <div
            className="max-w-[11rem] rounded-full border border-[var(--color-ink)] bg-[var(--color-ink)] px-3 py-1 text-center shadow-md"
            data-testid="scale-ruler-readout"
          >
            <div className="text-xs font-bold tabular-nums text-[var(--color-surface)]">
              {label}
            </div>
            {deltaLabel ? (
              <div className="text-[10px] font-medium tabular-nums text-[var(--color-surface)] opacity-85">
                {deltaLabel}
              </div>
            ) : null}
          </div>
        </div>
      </foreignObject>
    </svg>
  )
}
