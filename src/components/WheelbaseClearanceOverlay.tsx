import { axleLayout } from '../lib/axleLayout'
import { formatCmLabel } from '../lib/format'
import { BR_SPEED_BUMP_HEIGHT_MM } from '../lib/scaleReferences'
import type { CarModel } from '../types/car'

export interface WheelbaseClearanceOverlayProps {
  car: CarModel
  color: string
  scale: number
  className?: string
  /** When false, skip the shared lombada gauge (avoid double labels in overlay). */
  showSpeedBump?: boolean
  /** Shifts clearance callouts so stacked overlay cars stay readable. */
  lane?: 0 | 1
}

/**
 * Lateral-view callouts for wheelbase and ground clearance, including a
 * typical Brazilian speed-bump (lombada) height reference at 100 mm.
 */
export function WheelbaseClearanceOverlay({
  car,
  color,
  scale,
  className,
  showSpeedBump = true,
  lane = 0,
}: WheelbaseClearanceOverlayProps) {
  const lengthMm = car.dimensions.lengthMm
  const heightMm = car.dimensions.heightMm
  const wheelbaseMm = car.dimensions.wheelbaseMm
  const clearanceMm = car.dimensions.groundClearanceMm
  const { frontX, rearX } = axleLayout(car)

  const widthPx = lengthMm * scale
  const heightPx = heightMm * scale
  if (widthPx <= 0 || heightPx <= 0) return null

  const midX = (frontX + rearX) / 2
  const wheelbaseY =
    heightMm - Math.min(heightMm * 0.08, 90) - lane * Math.min(heightMm * 0.06, 70)
  const tick = Math.max(heightMm * 0.018, 18)
  const stroke = Math.max(heightMm * 0.004, 8)
  const fontSize = Math.max(heightMm * 0.045, 55)

  // Place clearance bracket near the front third, clear of wheel arches.
  const clearanceBase = Math.min(
    Math.max(frontX * 0.45, lengthMm * 0.08),
    frontX - 40,
  )
  const clearanceX = clearanceBase + lane * Math.max(lengthMm * 0.06, 120)
  const bumpHeight = BR_SPEED_BUMP_HEIGHT_MM
  const bumpWidth = Math.max(lengthMm * 0.08, 180)
  const bumpX = clearanceX + 50

  return (
    <svg
      className={className}
      width={widthPx}
      height={heightPx}
      viewBox={`0 0 ${lengthMm} ${heightMm}`}
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      aria-hidden="true"
      data-testid="wheelbase-clearance-overlay"
      data-car-id={car.id}
      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
    >
      {/* Wheelbase dimension */}
      <g data-testid="wheelbase-callout">
        <line
          x1={frontX}
          y1={wheelbaseY - tick}
          x2={frontX}
          y2={wheelbaseY + tick}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <line
          x1={rearX}
          y1={wheelbaseY - tick}
          x2={rearX}
          y2={wheelbaseY + tick}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <line
          x1={frontX}
          y1={wheelbaseY}
          x2={rearX}
          y2={wheelbaseY}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          opacity={0.9}
        />
        <rect
          x={midX - lengthMm * 0.11}
          y={wheelbaseY - fontSize * 1.35}
          width={lengthMm * 0.22}
          height={fontSize * 1.15}
          rx={fontSize * 0.2}
          fill="var(--color-surface)"
          opacity={0.88}
        />
        <text
          x={midX}
          y={wheelbaseY - fontSize * 0.4}
          textAnchor="middle"
          fontFamily="var(--font-body), system-ui, sans-serif"
          fontSize={fontSize}
          fontWeight={700}
          fill={color}
        >
          {formatCmLabel(wheelbaseMm)}
        </text>
      </g>

      {clearanceMm !== undefined ? (
        <g data-testid="ground-clearance-callout">
          {showSpeedBump ? (
            <>
              <rect
                x={bumpX}
                y={heightMm - bumpHeight}
                width={bumpWidth}
                height={bumpHeight}
                rx={Math.min(bumpHeight * 0.35, 28)}
                fill="var(--color-border)"
                opacity={0.55}
                data-testid="speed-bump-reference"
              />
              <text
                x={bumpX + bumpWidth / 2}
                y={heightMm - bumpHeight - fontSize * 0.35}
                textAnchor="middle"
                fontFamily="var(--font-body), system-ui, sans-serif"
                fontSize={fontSize * 0.72}
                fontWeight={600}
                fill="var(--color-muted)"
              >
                lombada 10 cm
              </text>
            </>
          ) : null}

          {/* Clearance bracket */}
          <line
            x1={clearanceX}
            y1={heightMm}
            x2={clearanceX}
            y2={heightMm - clearanceMm}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          <line
            x1={clearanceX - tick * 0.7}
            y1={heightMm}
            x2={clearanceX + tick * 0.7}
            y2={heightMm}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          <line
            x1={clearanceX - tick * 0.7}
            y1={heightMm - clearanceMm}
            x2={clearanceX + tick * 0.7}
            y2={heightMm - clearanceMm}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          <text
            x={clearanceX - fontSize * 0.35}
            y={heightMm - clearanceMm / 2}
            textAnchor="end"
            dominantBaseline="middle"
            fontFamily="var(--font-body), system-ui, sans-serif"
            fontSize={fontSize * 0.85}
            fontWeight={700}
            fill={color}
          >
            {formatCmLabel(clearanceMm)}
          </text>
        </g>
      ) : null}
    </svg>
  )
}
