import type { CSSProperties } from 'react'
import type { CarView } from '../lib/carGraphic'
import {
  getScaleReference,
  getScaleReferencePath,
  SCALE_REFERENCE_LABEL_RESERVE_PX,
  scaleReferenceSizePx,
  type ScaleReferenceId,
} from '../lib/scaleReferences'

export interface ScaleReferenceGraphicProps {
  /** Active reference; `none` renders nothing. */
  referenceId: ScaleReferenceId
  view: CarView
  /** Shared pixels-per-millimeter scale from the comparison stage. */
  scale: number
  className?: string
  style?: CSSProperties
}

/**
 * True-to-scale person / moto / bicycle silhouette on the comparison ground line.
 */
export function ScaleReferenceGraphic({
  referenceId,
  view,
  scale,
  className,
  style,
}: ScaleReferenceGraphicProps) {
  if (referenceId === 'none') return null

  const reference = getScaleReference(referenceId)
  const path = getScaleReferencePath(reference, view)
  const { widthPx, heightPx } = scaleReferenceSizePx(reference, view, scale)

  if (!path || widthPx <= 0 || heightPx <= 0) return null

  const showHeightGuide = view !== 'top'

  return (
    <div
      className={className}
      style={{
        width: widthPx,
        height: heightPx + SCALE_REFERENCE_LABEL_RESERVE_PX,
        ...style,
      }}
      data-testid="scale-reference-graphic"
      data-reference-id={referenceId}
      data-view={view}
      aria-hidden="true"
    >
      <div
        className="relative flex h-full flex-col items-center justify-end"
        style={{ color: 'var(--color-muted)' }}
      >
        {reference.metricLabel ? (
          <span
            className="mb-0.5 text-[10px] font-semibold tabular-nums tracking-wide text-[var(--color-muted)]"
            data-testid="scale-reference-label"
          >
            {reference.metricLabel}
          </span>
        ) : null}
        <div className="relative" style={{ width: widthPx, height: heightPx }}>
          {showHeightGuide ? (
            <div
              className="pointer-events-none absolute top-0 bottom-0 left-0 border-l border-dashed border-[var(--color-muted)] opacity-40"
              aria-hidden="true"
              data-testid="scale-reference-height-guide"
            />
          ) : null}
          <svg
            width={widthPx}
            height={heightPx}
            viewBox={`0 0 ${path.viewBox.width} ${path.viewBox.height}`}
            xmlns="http://www.w3.org/2000/svg"
            focusable="false"
            style={{ display: 'block', overflow: 'visible' }}
          >
            {(typeof path.d === 'string' ? [path.d] : path.d).map(
              (segment, index) => (
                <path
                  key={index}
                  d={segment}
                  fill="currentColor"
                  fillRule="evenodd"
                  opacity={0.55}
                />
              ),
            )}
          </svg>
        </div>
      </div>
    </div>
  )
}
