import type { CSSProperties } from 'react'
import {
  formatHumanHeightLabel,
  HUMAN_LABEL_RESERVE_PX,
  HUMAN_SILHOUETTE_PATH,
  HUMAN_SILHOUETTE_VIEWBOX,
  humanSizePx,
} from '../lib/scaleReferences'

export interface HumanScaleReferenceProps {
  heightMm: number
  /** Shared pixels-per-millimeter scale from the comparison stage. */
  scale: number
  className?: string
  style?: CSSProperties
}

/**
 * True-to-scale human silhouette standing on the comparison ground baseline.
 */
export function HumanScaleReference({
  heightMm,
  scale,
  className,
  style,
}: HumanScaleReferenceProps) {
  const { widthPx, heightPx } = humanSizePx(heightMm, scale)
  const label = formatHumanHeightLabel(heightMm)

  if (widthPx <= 0 || heightPx <= 0) return null

  return (
    <div
      className={className}
      style={{
        width: widthPx,
        height: heightPx + HUMAN_LABEL_RESERVE_PX,
        ...style,
      }}
      data-testid="human-scale-reference"
      data-height-mm={heightMm}
      aria-hidden="true"
    >
      <div
        className="flex h-full flex-col items-center justify-end"
        style={{ color: 'var(--color-muted)' }}
      >
        <span
          className="mb-0.5 text-[10px] font-semibold tabular-nums tracking-wide text-[var(--color-muted)]"
          data-testid="human-height-label"
        >
          {label}
        </span>
        <svg
          width={widthPx}
          height={heightPx}
          viewBox={`0 0 ${HUMAN_SILHOUETTE_VIEWBOX.width} ${HUMAN_SILHOUETTE_VIEWBOX.height}`}
          xmlns="http://www.w3.org/2000/svg"
          focusable="false"
          style={{ display: 'block', overflow: 'visible' }}
        >
          <path
            d={HUMAN_SILHOUETTE_PATH}
            fill="currentColor"
            opacity={0.72}
          />
        </svg>
      </div>
    </div>
  )
}
