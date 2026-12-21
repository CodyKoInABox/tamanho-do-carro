import { useState } from 'react'
import {
  graphicSizeMm,
  imageUrlForView,
  type CarView,
} from '../lib/carGraphic'
import type { BodyType, CarModel } from '../types/car'

export type { CarView }

export interface CarGraphicProps {
  car: CarModel
  view: CarView
  /** Shared pixels-per-millimeter scale from `pixelsPerMm`. */
  scale: number
  /** Override silhouette fill; defaults to `car.visual.defaultColor`. */
  color?: string
  opacity?: number
  className?: string
  /** Accessible label override. */
  label?: string
}

function shade(hex: string, amount: number): string {
  const normalized = hex.replace('#', '')
  if (normalized.length !== 6) return hex
  const num = Number.parseInt(normalized, 16)
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount))
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount))
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

function defaultTireDiameter(car: CarModel): number {
  return car.dimensions.tireDiameterMm ?? Math.round(car.dimensions.heightMm * 0.42)
}

function defaultGroundClearance(car: CarModel): number {
  return car.dimensions.groundClearanceMm ?? Math.round(car.dimensions.heightMm * 0.1)
}

function axleLayout(car: CarModel): { frontX: number; rearX: number; tireR: number } {
  const length = car.dimensions.lengthMm
  const wheelbase = car.dimensions.wheelbaseMm
  const tireR = defaultTireDiameter(car) / 2
  const overhang = Math.max(length - wheelbase, tireR * 2)
  const { hoodRatio, trunkRatio } = car.visual
  const ratioSum = hoodRatio + trunkRatio || 1
  const frontOverhang = overhang * (hoodRatio / ratioSum)
  const frontX = Math.min(Math.max(frontOverhang, tireR * 1.15), length - wheelbase - tireR)
  const rearX = frontX + wheelbase
  return { frontX, rearX, tireR }
}

function SideWheel({
  cx,
  groundY,
  tireR,
  rockerY,
  heightMm,
  tire,
  rim,
  dark,
}: {
  cx: number
  groundY: number
  tireR: number
  rockerY: number
  heightMm: number
  tire: string
  rim: string
  dark: string
}) {
  const cy = groundY - tireR
  const archR = tireR * 1.18
  return (
    <g>
      <path
        d={`M ${cx - archR} ${rockerY} A ${archR} ${archR} 0 0 1 ${cx + archR} ${rockerY}`}
        fill="none"
        stroke={dark}
        strokeWidth={heightMm * 0.012}
      />
      <circle cx={cx} cy={cy} r={tireR} fill={tire} />
      <circle
        cx={cx}
        cy={cy}
        r={tireR * 0.62}
        fill={rim}
        stroke={dark}
        strokeWidth={heightMm * 0.01}
      />
      <circle cx={cx} cy={cy} r={tireR * 0.22} fill={dark} />
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const rad = (deg * Math.PI) / 180
        const x2 = cx + Math.cos(rad) * tireR * 0.5
        const y2 = cy + Math.sin(rad) * tireR * 0.5
        return (
          <line
            key={deg}
            x1={cx}
            y1={cy}
            x2={x2}
            y2={y2}
            stroke={dark}
            strokeWidth={heightMm * 0.008}
            strokeLinecap="round"
          />
        )
      })}
    </g>
  )
}

function OrthoWheel({
  cx,
  groundY,
  tireR,
  heightMm,
  tire,
  rim,
  dark,
}: {
  cx: number
  groundY: number
  tireR: number
  heightMm: number
  tire: string
  rim: string
  dark: string
}) {
  const cy = groundY - tireR
  return (
    <g>
      <circle cx={cx} cy={cy} r={tireR} fill={tire} />
      <circle
        cx={cx}
        cy={cy}
        r={tireR * 0.58}
        fill={rim}
        stroke={dark}
        strokeWidth={heightMm * 0.01}
      />
      <circle cx={cx} cy={cy} r={tireR * 0.2} fill={dark} />
    </g>
  )
}

function SideSilhouette({
  car,
  color,
}: {
  car: CarModel
  color: string
}) {
  const L = car.dimensions.lengthMm
  const H = car.dimensions.heightMm
  const { hoodRatio, cabinRatio, trunkRatio, roofSlope } = car.visual
  const bodyType = car.bodyType
  const clearance = defaultGroundClearance(car)
  const { frontX, rearX, tireR } = axleLayout(car)
  const rockerY = H - clearance
  const dark = shade(color, -28)
  const light = shade(color, 36)
  const glass = '#9ec4d6'
  const glassDark = '#6f96a8'
  const chrome = '#d7e0e6'
  const tire = '#1a1f24'
  const rim = '#c5ced6'

  const hoodEnd = L * hoodRatio
  const cabinEnd = hoodEnd + L * cabinRatio
  const trunkStart = cabinEnd
  // Normalize in case ratios don't sum to 1.
  void trunkRatio

  const roofDrop = roofSlope * H * 0.18
  const cabinRoofY = H * (bodyType === 'suv' || bodyType === 'minivan' || bodyType === 'pickup' ? 0.08 : 0.12)
  const hoodY = rockerY - H * (bodyType === 'coupe' ? 0.38 : 0.42)
  const trunkY =
    bodyType === 'pickup'
      ? rockerY - H * 0.28
      : rockerY - H * (bodyType === 'hatch' || bodyType === 'wagon' ? 0.48 : 0.4)

  const windshieldX = hoodEnd * 0.92
  const rearGlassX = bodyType === 'pickup' ? trunkStart : cabinEnd - L * 0.04

  const aPillarTopX = windshieldX + L * 0.04
  const cPillarTopX = rearGlassX - L * 0.02

  // Body outer path (facing left: x=0 is front bumper).
  const bodyPath = (() => {
    const noseY = rockerY - H * 0.22
    const bumperLip = rockerY - H * 0.08
    const rearBumper = rockerY - H * 0.1

    if (bodyType === 'pickup') {
      const cabinRear = trunkStart
      const bedFloor = rockerY - H * 0.22
      const bedRail = rockerY - H * 0.34
      return [
        `M 0 ${bumperLip}`,
        `L 0 ${noseY}`,
        `Q ${L * 0.04} ${hoodY} ${windshieldX * 0.85} ${hoodY}`,
        `L ${aPillarTopX} ${cabinRoofY}`,
        `L ${cabinRear - L * 0.02} ${cabinRoofY + roofDrop * 0.3}`,
        `L ${cabinRear} ${bedRail}`,
        `L ${L - L * 0.02} ${bedRail}`,
        `L ${L} ${bedFloor}`,
        `L ${L} ${rearBumper}`,
        `L ${L * 0.98} ${rockerY}`,
        `L ${L * 0.02} ${rockerY}`,
        'Z',
      ].join(' ')
    }

    if (bodyType === 'coupe') {
      return [
        `M 0 ${bumperLip}`,
        `L 0 ${noseY}`,
        `Q ${L * 0.06} ${hoodY + H * 0.02} ${windshieldX} ${hoodY}`,
        `Q ${aPillarTopX} ${cabinRoofY + roofDrop * 0.4} ${(hoodEnd + cabinEnd) / 2} ${cabinRoofY}`,
        `Q ${cPillarTopX} ${cabinRoofY + roofDrop} ${trunkStart + L * 0.04} ${trunkY}`,
        `Q ${L * 0.92} ${trunkY + H * 0.04} ${L} ${rearBumper}`,
        `L ${L * 0.98} ${rockerY}`,
        `L ${L * 0.02} ${rockerY}`,
        'Z',
      ].join(' ')
    }

    if (bodyType === 'suv' || bodyType === 'minivan' || bodyType === 'wagon') {
      const rearRoof = cabinRoofY + roofDrop * (bodyType === 'wagon' ? 0.2 : 0.35)
      return [
        `M 0 ${bumperLip}`,
        `L 0 ${noseY}`,
        `Q ${L * 0.05} ${hoodY} ${windshieldX} ${hoodY}`,
        `L ${aPillarTopX} ${cabinRoofY}`,
        `L ${cPillarTopX} ${rearRoof}`,
        `L ${cabinEnd + L * 0.02} ${trunkY}`,
        `L ${L} ${rearBumper}`,
        `L ${L * 0.98} ${rockerY}`,
        `L ${L * 0.02} ${rockerY}`,
        'Z',
      ].join(' ')
    }

    // hatch / sedan default
    const bootY = bodyType === 'sedan' ? trunkY : cabinRoofY + H * 0.22 + roofDrop
    return [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.05} ${hoodY} ${windshieldX} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `L ${cPillarTopX} ${cabinRoofY + roofDrop * 0.5}`,
      bodyType === 'sedan'
        ? `L ${trunkStart + L * 0.02} ${bootY} L ${L * 0.96} ${bootY} L ${L} ${rearBumper}`
        : `L ${L * 0.94} ${bootY} L ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  })()

  const windowPath = (() => {
    const top = cabinRoofY + H * 0.04
    const bottom = hoodY + H * 0.02
    if (bodyType === 'pickup') {
      return [
        `M ${aPillarTopX + L * 0.01} ${top}`,
        `L ${trunkStart - L * 0.04} ${top + roofDrop * 0.2}`,
        `L ${trunkStart - L * 0.02} ${bottom}`,
        `L ${windshieldX + L * 0.02} ${bottom}`,
        'Z',
      ].join(' ')
    }
    return [
      `M ${aPillarTopX + L * 0.01} ${top}`,
      `L ${cPillarTopX - L * 0.01} ${top + roofDrop * 0.45}`,
      `L ${rearGlassX - L * 0.01} ${bottom + H * 0.02}`,
      `L ${windshieldX + L * 0.02} ${bottom}`,
      'Z',
    ].join(' ')
  })()

  const groundY = H

  return (
    <g>
      <path d={bodyPath} fill={color} stroke={dark} strokeWidth={H * 0.01} strokeLinejoin="round" />
      <path d={windowPath} fill={glass} stroke={glassDark} strokeWidth={H * 0.006} opacity={0.92} />
      {/* Door crease */}
      <path
        d={`M ${(hoodEnd + cabinEnd) / 2} ${cabinRoofY + H * 0.08} L ${(hoodEnd + cabinEnd) / 2} ${rockerY - H * 0.04}`}
        stroke={dark}
        strokeWidth={H * 0.006}
        opacity={0.35}
      />
      {/* Belt line highlight */}
      <path
        d={`M ${L * 0.08} ${hoodY + H * 0.04} L ${L * 0.9} ${hoodY + H * 0.06}`}
        stroke={light}
        strokeWidth={H * 0.008}
        opacity={0.35}
        strokeLinecap="round"
      />
      {/* Headlight */}
      <ellipse
        cx={L * 0.04}
        cy={hoodY + H * 0.08}
        rx={L * 0.035}
        ry={H * 0.045}
        fill={chrome}
        stroke={dark}
        strokeWidth={H * 0.005}
      />
      {/* Taillight */}
      <rect
        x={L * 0.955}
        y={trunkY + H * 0.02}
        width={L * 0.03}
        height={H * 0.07}
        rx={H * 0.01}
        fill="#c23b3b"
        stroke={dark}
        strokeWidth={H * 0.004}
      />
      {/* Side mirror */}
      <ellipse
        cx={windshieldX + L * 0.01}
        cy={hoodY + H * 0.01}
        rx={L * 0.022}
        ry={H * 0.028}
        fill={dark}
      />
      {bodyType === 'pickup' && (
        <g>
          <path
            d={`M ${trunkStart + L * 0.01} ${rockerY - H * 0.22} L ${L - L * 0.03} ${rockerY - H * 0.22}`}
            stroke={dark}
            strokeWidth={H * 0.01}
            opacity={0.45}
          />
          <rect
            x={trunkStart + L * 0.03}
            y={rockerY - H * 0.33}
            width={L * trunkRatio * 0.72}
            height={H * 0.1}
            rx={H * 0.015}
            fill={dark}
            opacity={0.25}
          />
        </g>
      )}
      <SideWheel
        cx={frontX}
        groundY={groundY}
        tireR={tireR}
        rockerY={rockerY}
        heightMm={H}
        tire={tire}
        rim={rim}
        dark={dark}
      />
      <SideWheel
        cx={rearX}
        groundY={groundY}
        tireR={tireR}
        rockerY={rockerY}
        heightMm={H}
        tire={tire}
        rim={rim}
        dark={dark}
      />
    </g>
  )
}

function OrthoSilhouette({
  car,
  view,
  color,
}: {
  car: CarModel
  view: 'front' | 'rear'
  color: string
}) {
  const W = car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
  const bodyW = car.dimensions.widthMm
  const H = car.dimensions.heightMm
  const clearance = defaultGroundClearance(car)
  const tireR = defaultTireDiameter(car) / 2
  const dark = shade(color, -28)
  const light = shade(color, 36)
  const glass = '#9ec4d6'
  const tire = '#1a1f24'
  const rim = '#c5ced6'
  const bodyType: BodyType = car.bodyType

  const bodyLeft = (W - bodyW) / 2
  const bodyRight = bodyLeft + bodyW
  const mirrorSpan = (W - bodyW) / 2
  const rockerY = H - clearance
  const roofY = H * (bodyType === 'suv' || bodyType === 'minivan' || bodyType === 'pickup' ? 0.06 : 0.1)
  const shoulderY = H * 0.38
  const groundY = H

  const track = bodyW * 0.78
  const wheelLeft = W / 2 - track / 2
  const wheelRight = W / 2 + track / 2

  const bodyPath = [
    `M ${bodyLeft + bodyW * 0.08} ${rockerY}`,
    `L ${bodyLeft} ${shoulderY + H * 0.08}`,
    `Q ${bodyLeft} ${shoulderY} ${bodyLeft + bodyW * 0.08} ${shoulderY - H * 0.04}`,
    `L ${bodyLeft + bodyW * 0.18} ${roofY + H * 0.08}`,
    `Q ${W / 2} ${roofY} ${bodyRight - bodyW * 0.18} ${roofY + H * 0.08}`,
    `L ${bodyRight - bodyW * 0.08} ${shoulderY - H * 0.04}`,
    `Q ${bodyRight} ${shoulderY} ${bodyRight} ${shoulderY + H * 0.08}`,
    `L ${bodyRight - bodyW * 0.08} ${rockerY}`,
    'Z',
  ].join(' ')

  const glassPath = [
    `M ${bodyLeft + bodyW * 0.2} ${shoulderY - H * 0.02}`,
    `L ${bodyLeft + bodyW * 0.28} ${roofY + H * 0.12}`,
    `Q ${W / 2} ${roofY + H * 0.08} ${bodyRight - bodyW * 0.28} ${roofY + H * 0.12}`,
    `L ${bodyRight - bodyW * 0.2} ${shoulderY - H * 0.02}`,
    'Z',
  ].join(' ')

  const lightY = shoulderY + H * 0.06
  const lightFill = view === 'front' ? '#e8f0f4' : '#c23b3b'

  return (
    <g>
      {/* Mirrors */}
      {mirrorSpan > 0 && (
        <g>
          <rect
            x={0}
            y={shoulderY - H * 0.02}
            width={mirrorSpan * 0.85}
            height={H * 0.06}
            rx={H * 0.012}
            fill={dark}
          />
          <rect
            x={W - mirrorSpan * 0.85}
            y={shoulderY - H * 0.02}
            width={mirrorSpan * 0.85}
            height={H * 0.06}
            rx={H * 0.012}
            fill={dark}
          />
        </g>
      )}
      <path d={bodyPath} fill={color} stroke={dark} strokeWidth={H * 0.01} strokeLinejoin="round" />
      <path d={glassPath} fill={glass} opacity={0.9} />
      {/* Bumper / grille or rear panel */}
      <rect
        x={bodyLeft + bodyW * 0.18}
        y={rockerY - H * 0.14}
        width={bodyW * 0.64}
        height={H * 0.08}
        rx={H * 0.015}
        fill={view === 'front' ? dark : shade(color, -12)}
        opacity={0.85}
      />
      {view === 'front' && (
        <rect
          x={bodyLeft + bodyW * 0.3}
          y={rockerY - H * 0.12}
          width={bodyW * 0.4}
          height={H * 0.035}
          rx={H * 0.008}
          fill={light}
          opacity={0.5}
        />
      )}
      {/* Lights */}
      <ellipse
        cx={bodyLeft + bodyW * 0.18}
        cy={lightY}
        rx={bodyW * 0.08}
        ry={H * 0.035}
        fill={lightFill}
        stroke={dark}
        strokeWidth={H * 0.005}
      />
      <ellipse
        cx={bodyRight - bodyW * 0.18}
        cy={lightY}
        rx={bodyW * 0.08}
        ry={H * 0.035}
        fill={lightFill}
        stroke={dark}
        strokeWidth={H * 0.005}
      />
      <OrthoWheel
        cx={wheelLeft}
        groundY={groundY}
        tireR={tireR}
        heightMm={H}
        tire={tire}
        rim={rim}
        dark={dark}
      />
      <OrthoWheel
        cx={wheelRight}
        groundY={groundY}
        tireR={tireR}
        heightMm={H}
        tire={tire}
        rim={rim}
        dark={dark}
      />
    </g>
  )
}

function SilhouetteSvg({
  car,
  view,
  fill,
  widthMm,
  heightMm,
  widthPx,
  heightPx,
  opacity,
  className,
  aria,
}: {
  car: CarModel
  view: CarView
  fill: string
  widthMm: number
  heightMm: number
  widthPx: number
  heightPx: number
  opacity: number
  className?: string
  aria: string
}) {
  return (
    <svg
      className={className}
      width={widthPx}
      height={heightPx}
      viewBox={`0 0 ${widthMm} ${heightMm}`}
      role="img"
      aria-label={aria}
      data-car-id={car.id}
      data-view={view}
      data-width-px={widthPx}
      data-height-px={heightPx}
      data-body-type={car.bodyType}
      data-render-mode="silhouette"
      style={{ display: 'block', opacity, overflow: 'visible' }}
      xmlns="http://www.w3.org/2000/svg"
    >
      {view === 'side' ? (
        <SideSilhouette car={car} color={fill} />
      ) : (
        <OrthoSilhouette car={car} view={view} color={fill} />
      )}
    </svg>
  )
}

/**
 * True-to-scale car graphic: transparent cutout photo aligned to the
 * millimeter bounding box when available, otherwise a detailed proportional
 * SVG silhouette. Broken/offline images fall back to the silhouette.
 */
export function CarGraphic({
  car,
  view,
  scale,
  color,
  opacity = 1,
  className,
  label,
}: CarGraphicProps) {
  const fill = color ?? car.visual.defaultColor
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  const widthPx = widthMm * scale
  const heightPx = heightMm * scale
  const photo = imageUrlForView(car, view)
  const aria = label ?? `${car.brand} ${car.model} — vista ${view}`
  // Track the concrete URL that failed so a new/repair URL retries cleanly
  // without resetting state inside an effect.
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null)
  const photoFailed = photo != null && failedPhotoUrl === photo

  if (widthPx <= 0 || heightPx <= 0) {
    return null
  }

  if (photo && !photoFailed) {
    const flip =
      view === 'side' && Boolean(car.visual.flipSideHorizontal)
    return (
      <img
        src={photo}
        alt={aria}
        className={className}
        data-car-id={car.id}
        data-view={view}
        data-width-px={widthPx}
        data-height-px={heightPx}
        data-render-mode="photo"
        data-flip={flip ? 'true' : 'false'}
        onError={() => setFailedPhotoUrl(photo)}
        style={{
          width: widthPx,
          height: heightPx,
          opacity,
          objectFit: 'fill',
          objectPosition: 'center bottom',
          display: 'block',
          transform: flip ? 'scaleX(-1)' : undefined,
        }}
      />
    )
  }

  return (
    <SilhouetteSvg
      car={car}
      view={view}
      fill={fill}
      widthMm={widthMm}
      heightMm={heightMm}
      widthPx={widthPx}
      heightPx={heightPx}
      opacity={opacity}
      className={className}
      aria={aria}
    />
  )
}
