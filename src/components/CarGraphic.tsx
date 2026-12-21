import { useState } from 'react'
import {
  buildSideBodyPaths,
  buildTopBodyPaths,
  orthoProfileGeometry,
  shadeHex,
  sideProfileFeatures,
  sideProfileGeometry,
  topProfileGeometry,
} from '../lib/carProfiles'
import {
  graphicSizeMm,
  imageUrlForView,
  type CarView,
} from '../lib/carGraphic'
import type { CarModel } from '../types/car'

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
  /**
   * When true, always render the proportional SVG silhouette even if a
   * cutout photo URL is configured (used by the Auto / Silhueta toggle).
   */
  preferSilhouette?: boolean
  /**
   * Dashed body stroke for accessibility palettes (Okabe-Ito / blueprint).
   * Only affects SVG silhouettes, not photo cutouts.
   */
  dashedStroke?: boolean
  /**
   * Light body fill so the stroke reads as a technical outline
   * (blueprint palette Car B).
   */
  outlineFill?: boolean
}

/** Shared body-path stroke/fill tweaks for accessibility overlay palettes. */
function silhouetteBodyPaint(
  color: string,
  dark: string,
  strokeWidth: number,
  dashedStroke: boolean,
  outlineFill: boolean,
) {
  const dash = Math.max(strokeWidth * 4, 18)
  return {
    fill: color,
    stroke: dark,
    strokeWidth: outlineFill ? strokeWidth * 1.35 : strokeWidth,
    strokeLinejoin: 'round' as const,
    fillOpacity: outlineFill ? 0.18 : undefined,
    strokeDasharray: dashedStroke ? `${dash} ${dash * 0.7}` : undefined,
  }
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
  squared,
}: {
  cx: number
  groundY: number
  tireR: number
  rockerY: number
  heightMm: number
  tire: string
  rim: string
  dark: string
  squared?: boolean
}) {
  const cy = groundY - tireR
  const archR = tireR * (squared ? 1.08 : 1.18)
  const archPath = squared
    ? `M ${cx - archR} ${rockerY} L ${cx - archR} ${cy - tireR * 0.15} Q ${cx - archR} ${cy - archR * 0.85} ${cx} ${cy - archR * 0.85} Q ${cx + archR} ${cy - archR * 0.85} ${cx + archR} ${cy - tireR * 0.15} L ${cx + archR} ${rockerY}`
    : `M ${cx - archR} ${rockerY} A ${archR} ${archR} 0 0 1 ${cx + archR} ${rockerY}`

  return (
    <g data-testid="side-wheel">
      <path
        d={archPath}
        fill="none"
        stroke={dark}
        strokeWidth={heightMm * 0.012}
        data-arch={squared ? 'squared' : 'round'}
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
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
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
            strokeWidth={heightMm * 0.007}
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
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const rad = (deg * Math.PI) / 180
        return (
          <line
            key={deg}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(rad) * tireR * 0.48}
            y2={cy + Math.sin(rad) * tireR * 0.48}
            stroke={dark}
            strokeWidth={heightMm * 0.007}
            strokeLinecap="round"
          />
        )
      })}
    </g>
  )
}

function SideSilhouette({
  car,
  color,
  dashedStroke = false,
  outlineFill = false,
}: {
  car: CarModel
  color: string
  dashedStroke?: boolean
  outlineFill?: boolean
}) {
  const geometry = sideProfileGeometry(car)
  const features = sideProfileFeatures(car)
  const paths = buildSideBodyPaths(car, geometry, features)
  const {
    lengthMm: L,
    heightMm: H,
    groundY,
    rockerY,
    frontX,
    rearX,
    tireR,
    clearanceMm,
  } = geometry
  const {
    style,
    squaredWheelArches,
    roofRails,
    rearSpareTire,
    pickupBed,
    bodyType,
  } = features
  const { bodyPath, windowPath, beltLinePath, bodyCreasePath, cabinRoofY, hoodY, trunkY, windshieldX } =
    paths

  const dark = shadeHex(color, -28)
  const light = shadeHex(color, 36)
  const glass = '#7fa8bc'
  const glassDark = '#4f7386'
  const chrome = '#d7e0e6'
  const tire = '#1a1f24'
  const rim = '#c5ced6'
  const pillar = shadeHex(color, -40)

  // A / B / C pillar hints over the greenhouse
  const pillarStroke = H * 0.01
  const aPillarX = windshieldX + L * 0.035
  const bPillarX = (geometry.hoodEnd + geometry.cabinEnd) / 2
  const cPillarX = paths.rearGlassX - L * 0.03

  return (
    <g
      data-testid="side-silhouette"
      data-profile-style={style ?? 'default'}
      data-clearance-mm={clearanceMm}
      data-rocker-y={rockerY}
      data-front-axle={frontX}
      data-rear-axle={rearX}
      data-wheelbase-mm={rearX - frontX}
      data-spare-tire={rearSpareTire ? 'true' : 'false'}
      data-roof-rails={roofRails ? 'true' : 'false'}
    >
      <path
        d={bodyPath}
        data-testid="side-body"
        {...silhouetteBodyPaint(
          color,
          dark,
          H * 0.01,
          dashedStroke,
          outlineFill,
        )}
      />
      <path
        d={windowPath}
        fill={glass}
        stroke={glassDark}
        strokeWidth={H * 0.006}
        opacity={outlineFill ? 0.35 : 0.9}
        data-testid="greenhouse"
      />
      {/* Pillars */}
      <line
        x1={aPillarX}
        y1={cabinRoofY + H * 0.05}
        x2={windshieldX + L * 0.02}
        y2={hoodY + H * 0.02}
        stroke={pillar}
        strokeWidth={pillarStroke}
        opacity={0.55}
        data-testid="pillar-a"
      />
      <line
        x1={bPillarX}
        y1={cabinRoofY + H * 0.05}
        x2={bPillarX}
        y2={hoodY + H * 0.02}
        stroke={pillar}
        strokeWidth={pillarStroke * 0.9}
        opacity={0.45}
        data-testid="pillar-b"
      />
      {!pickupBed && (
        <line
          x1={cPillarX}
          y1={cabinRoofY + H * 0.06}
          x2={cPillarX + L * 0.02}
          y2={hoodY + H * 0.04}
          stroke={pillar}
          strokeWidth={pillarStroke}
          opacity={0.5}
          data-testid="pillar-c"
        />
      )}
      <path
        d={bodyCreasePath}
        stroke={dark}
        strokeWidth={H * 0.006}
        opacity={0.35}
        data-testid="body-crease"
      />
      <path
        d={beltLinePath}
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
        data-testid="side-headlight"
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
        data-testid="side-taillight"
      />
      {/* Side mirror */}
      <ellipse
        cx={windshieldX + L * 0.01}
        cy={hoodY + H * 0.01}
        rx={L * 0.022}
        ry={H * 0.028}
        fill={dark}
        data-testid="side-mirror"
      />
      {roofRails && (
        <g data-testid="roof-rails">
          <line
            x1={geometry.hoodEnd + L * 0.04}
            y1={cabinRoofY + H * 0.015}
            x2={geometry.cabinEnd - L * 0.04}
            y2={cabinRoofY + H * 0.015}
            stroke={dark}
            strokeWidth={H * 0.012}
            strokeLinecap="round"
            opacity={0.7}
          />
          <line
            x1={geometry.hoodEnd + L * 0.06}
            y1={cabinRoofY - H * 0.005}
            x2={geometry.hoodEnd + L * 0.06}
            y2={cabinRoofY + H * 0.02}
            stroke={dark}
            strokeWidth={H * 0.008}
          />
          <line
            x1={geometry.cabinEnd - L * 0.06}
            y1={cabinRoofY - H * 0.005}
            x2={geometry.cabinEnd - L * 0.06}
            y2={cabinRoofY + H * 0.02}
            stroke={dark}
            strokeWidth={H * 0.008}
          />
        </g>
      )}
      {pickupBed && (
        <g data-testid="pickup-bed">
          <path
            d={`M ${geometry.trunkStart + L * 0.01} ${rockerY - H * 0.22} L ${L - L * 0.03} ${rockerY - H * 0.22}`}
            stroke={dark}
            strokeWidth={H * 0.01}
            opacity={0.45}
          />
          <rect
            x={geometry.trunkStart + L * 0.03}
            y={rockerY - H * (features.ruggedPickup ? 0.36 : 0.33)}
            width={L * car.visual.trunkRatio * 0.72}
            height={H * 0.1}
            rx={H * 0.015}
            fill={dark}
            opacity={0.25}
          />
        </g>
      )}
      {rearSpareTire && (
        <g data-testid="rear-spare-tire">
          <circle
            cx={L - tireR * 0.55}
            cy={rockerY - H * 0.28}
            r={tireR * 0.72}
            fill={tire}
            stroke={dark}
            strokeWidth={H * 0.008}
          />
          <circle
            cx={L - tireR * 0.55}
            cy={rockerY - H * 0.28}
            r={tireR * 0.38}
            fill={rim}
            stroke={dark}
            strokeWidth={H * 0.006}
          />
          <circle
            cx={L - tireR * 0.55}
            cy={rockerY - H * 0.28}
            r={tireR * 0.12}
            fill={dark}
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
        squared={squaredWheelArches}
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
        squared={squaredWheelArches}
      />
      {/* Ground-clearance hint band (very subtle, helps overlay readability) */}
      <rect
        x={L * 0.02}
        y={rockerY}
        width={L * 0.96}
        height={Math.max(clearanceMm * 0.15, H * 0.008)}
        fill={dark}
        opacity={0.12}
        data-testid="clearance-band"
      />
      <title>{`${car.brand} ${car.model} · ${bodyType}${style ? ` / ${style}` : ''}`}</title>
    </g>
  )
}

function OrthoSilhouette({
  car,
  view,
  color,
  dashedStroke = false,
  outlineFill = false,
}: {
  car: CarModel
  view: 'front' | 'rear'
  color: string
  dashedStroke?: boolean
  outlineFill?: boolean
}) {
  const ortho = orthoProfileGeometry(car)
  const {
    spanMm: W,
    bodyWidthMm: bodyW,
    heightMm: H,
    groundY,
    rockerY,
    bodyLeft,
    bodyRight,
    mirrorSpan,
    tireR,
    wheelLeft,
    wheelRight,
    tallStance,
    closedGrille,
    clearanceMm,
  } = ortho
  const features = sideProfileFeatures(car)
  const dark = shadeHex(color, -28)
  const light = shadeHex(color, 36)
  const glass = '#7fa8bc'
  const tire = '#1a1f24'
  const rim = '#c5ced6'

  const roofY = H * (tallStance ? 0.05 : 0.1)
  const shoulderY = H * (tallStance ? 0.36 : 0.38)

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
  const skidPlate = tallStance && (car.bodyType === 'suv' || car.bodyType === 'pickup')

  return (
    <g
      data-testid="ortho-silhouette"
      data-profile-style={features.style ?? 'default'}
      data-grille={closedGrille ? 'ev' : 'combustion'}
      data-clearance-mm={clearanceMm}
      data-span-mm={W}
      data-body-width-mm={bodyW}
      data-tall-stance={tallStance ? 'true' : 'false'}
    >
      {mirrorSpan > 0 && (
        <g data-testid="ortho-mirrors">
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
      <path
        d={bodyPath}
        data-testid="ortho-body"
        {...silhouetteBodyPaint(
          color,
          dark,
          H * 0.01,
          dashedStroke,
          outlineFill,
        )}
      />
      <path
        d={glassPath}
        fill={glass}
        opacity={outlineFill ? 0.35 : 0.9}
        data-testid="ortho-glass"
      />
      {/* Bumper / grille or rear panel */}
      <rect
        x={bodyLeft + bodyW * 0.18}
        y={rockerY - H * 0.14}
        width={bodyW * 0.64}
        height={H * 0.08}
        rx={H * 0.015}
        fill={view === 'front' ? dark : shadeHex(color, -12)}
        opacity={0.85}
        data-testid="ortho-bumper"
      />
      {view === 'front' &&
        (closedGrille ? (
          <rect
            x={bodyLeft + bodyW * 0.28}
            y={rockerY - H * 0.125}
            width={bodyW * 0.44}
            height={H * 0.04}
            rx={H * 0.012}
            fill={shadeHex(color, -8)}
            stroke={light}
            strokeWidth={H * 0.004}
            opacity={0.85}
            data-testid="ev-grille"
          />
        ) : (
          <g data-testid="combustion-grille">
            <rect
              x={bodyLeft + bodyW * 0.3}
              y={rockerY - H * 0.12}
              width={bodyW * 0.4}
              height={H * 0.035}
              rx={H * 0.008}
              fill={light}
              opacity={0.5}
            />
            {[0.34, 0.42, 0.5, 0.58].map((frac) => (
              <line
                key={frac}
                x1={bodyLeft + bodyW * frac}
                y1={rockerY - H * 0.115}
                x2={bodyLeft + bodyW * frac}
                y2={rockerY - H * 0.09}
                stroke={dark}
                strokeWidth={H * 0.004}
                opacity={0.55}
              />
            ))}
          </g>
        ))}
      {skidPlate && (
        <rect
          x={bodyLeft + bodyW * 0.28}
          y={rockerY - H * 0.04}
          width={bodyW * 0.44}
          height={H * 0.035}
          rx={H * 0.008}
          fill={shadeHex(color, -18)}
          opacity={0.7}
          data-testid="skid-plate"
        />
      )}
      <ellipse
        cx={bodyLeft + bodyW * 0.18}
        cy={lightY}
        rx={bodyW * 0.08}
        ry={H * 0.035}
        fill={lightFill}
        stroke={dark}
        strokeWidth={H * 0.005}
        data-testid="ortho-light-left"
      />
      <ellipse
        cx={bodyRight - bodyW * 0.18}
        cy={lightY}
        rx={bodyW * 0.08}
        ry={H * 0.035}
        fill={lightFill}
        stroke={dark}
        strokeWidth={H * 0.005}
        data-testid="ortho-light-right"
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

function TopSilhouette({
  car,
  color,
  dashedStroke = false,
  outlineFill = false,
}: {
  car: CarModel
  color: string
  dashedStroke?: boolean
  outlineFill?: boolean
}) {
  const geometry = topProfileGeometry(car)
  const features = sideProfileFeatures(car)
  const paths = buildTopBodyPaths(car, geometry, features)
  const {
    lengthMm: L,
    spanMm: S,
    bodyWidthMm: W,
    bodyTop,
    bodyBottom,
    midY,
    mirrorSpan,
    trunkStart,
  } = paths
  const { rearSpareTire, pickupBed, style, bodyType } = features

  const dark = shadeHex(color, -28)
  const light = shadeHex(color, 36)
  const glass = '#7fa8bc'
  const glassDark = '#4f7386'
  const chrome = '#e8f0f4'
  const tire = '#1a1f24'
  const rim = '#c5ced6'

  const mirrorY = Math.max(mirrorSpan * 0.15, S * 0.01)
  const mirrorLen = Math.max(L * 0.045, 80)
  const mirrorW = Math.max(mirrorSpan * 0.85, S * 0.02)
  const mirrorX = paths.hoodEnd * 0.95

  const spareR = Math.min(W * 0.22, L * 0.06)
  const lightRx = Math.max(L * 0.018, 35)
  const lightRy = Math.max(W * 0.06, 40)

  return (
    <g
      data-testid="top-silhouette"
      data-profile-style={style ?? 'default'}
      data-length-mm={L}
      data-span-mm={S}
      data-body-width-mm={W}
      data-body-top={bodyTop}
      data-body-bottom={bodyBottom}
      data-mirror-span={mirrorSpan}
      data-spare-tire={rearSpareTire ? 'true' : 'false'}
      data-pickup-bed={pickupBed ? 'true' : 'false'}
    >
      {/* Wing mirrors — extend from body edge out to the full mirror span */}
      {mirrorSpan > 0 && (
        <g data-testid="top-mirrors">
          <rect
            x={mirrorX}
            y={0 + mirrorY}
            width={mirrorLen}
            height={mirrorW}
            rx={mirrorW * 0.35}
            fill={dark}
          />
          <rect
            x={mirrorX}
            y={S - mirrorY - mirrorW}
            width={mirrorLen}
            height={mirrorW}
            rx={mirrorW * 0.35}
            fill={dark}
          />
        </g>
      )}
      <path
        d={paths.bodyPath}
        data-testid="top-body"
        {...silhouetteBodyPaint(
          color,
          dark,
          Math.max(S * 0.008, 12),
          dashedStroke,
          outlineFill,
        )}
      />
      <path
        d={paths.windshieldPath}
        fill={glass}
        stroke={glassDark}
        strokeWidth={Math.max(S * 0.004, 6)}
        opacity={outlineFill ? 0.3 : 0.92}
        data-testid="top-windshield"
      />
      <path
        d={paths.roofPath}
        fill={shadeHex(color, 18)}
        stroke={dark}
        strokeWidth={Math.max(S * 0.003, 5)}
        opacity={outlineFill ? 0.2 : 0.55}
        data-testid="top-roof"
      />
      <path
        d={paths.rearGlassPath}
        fill={glassDark}
        stroke={glass}
        strokeWidth={Math.max(S * 0.003, 5)}
        opacity={0.85}
        data-testid="top-rear-glass"
      />
      {pickupBed && paths.bedPath && (
        <g data-testid="top-pickup-bed">
          <path
            d={paths.bedPath}
            fill={dark}
            opacity={0.28}
            stroke={dark}
            strokeWidth={Math.max(S * 0.005, 8)}
          />
          <line
            x1={trunkStart + L * 0.04}
            y1={midY}
            x2={L - L * 0.04}
            y2={midY}
            stroke={light}
            strokeWidth={Math.max(S * 0.004, 6)}
            opacity={0.35}
            strokeDasharray={`${L * 0.04} ${L * 0.03}`}
          />
        </g>
      )}
      {/* Headlights at front corners */}
      <ellipse
        cx={L * 0.05}
        cy={bodyTop + W * 0.18}
        rx={lightRx}
        ry={lightRy}
        fill={chrome}
        stroke={dark}
        strokeWidth={Math.max(S * 0.003, 5)}
        data-testid="top-headlight-left"
      />
      <ellipse
        cx={L * 0.05}
        cy={bodyBottom - W * 0.18}
        rx={lightRx}
        ry={lightRy}
        fill={chrome}
        stroke={dark}
        strokeWidth={Math.max(S * 0.003, 5)}
        data-testid="top-headlight-right"
      />
      {/* Taillights at rear corners */}
      <rect
        x={L * 0.955}
        y={bodyTop + W * 0.12}
        width={L * 0.03}
        height={W * 0.14}
        rx={W * 0.03}
        fill="#c23b3b"
        stroke={dark}
        strokeWidth={Math.max(S * 0.002, 4)}
        data-testid="top-taillight-left"
      />
      <rect
        x={L * 0.955}
        y={bodyBottom - W * 0.26}
        width={L * 0.03}
        height={W * 0.14}
        rx={W * 0.03}
        fill="#c23b3b"
        stroke={dark}
        strokeWidth={Math.max(S * 0.002, 4)}
        data-testid="top-taillight-right"
      />
      {rearSpareTire && (
        <g data-testid="top-spare-tire">
          <circle
            cx={L - spareR * 0.9}
            cy={midY}
            r={spareR}
            fill={tire}
            stroke={dark}
            strokeWidth={Math.max(S * 0.005, 8)}
          />
          <circle
            cx={L - spareR * 0.9}
            cy={midY}
            r={spareR * 0.55}
            fill={rim}
            stroke={dark}
            strokeWidth={Math.max(S * 0.003, 5)}
          />
          <circle
            cx={L - spareR * 0.9}
            cy={midY}
            r={spareR * 0.18}
            fill={dark}
          />
        </g>
      )}
      <title>{`${car.brand} ${car.model} · vista superior · ${bodyType}${style ? ` / ${style}` : ''}`}</title>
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
  dashedStroke = false,
  outlineFill = false,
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
  dashedStroke?: boolean
  outlineFill?: boolean
}) {
  const style = sideProfileFeatures(car).style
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
      data-profile-style={style ?? 'default'}
      data-render-mode="silhouette"
      data-dashed-stroke={dashedStroke ? 'true' : 'false'}
      data-outline-fill={outlineFill ? 'true' : 'false'}
      style={{ display: 'block', opacity, overflow: 'visible' }}
      xmlns="http://www.w3.org/2000/svg"
    >
      {view === 'side' ? (
        <SideSilhouette
          car={car}
          color={fill}
          dashedStroke={dashedStroke}
          outlineFill={outlineFill}
        />
      ) : view === 'top' ? (
        <TopSilhouette
          car={car}
          color={fill}
          dashedStroke={dashedStroke}
          outlineFill={outlineFill}
        />
      ) : (
        <OrthoSilhouette
          car={car}
          view={view}
          color={fill}
          dashedStroke={dashedStroke}
          outlineFill={outlineFill}
        />
      )}
    </svg>
  )
}

/**
 * True-to-scale car graphic: transparent cutout photo aligned to the
 * millimeter bounding box when available, otherwise a detailed proportional
 * SVG silhouette. Broken/offline images fall back to the silhouette.
 * Pass `preferSilhouette` to force the vector profile (Auto / Silhueta toggle).
 */
export function CarGraphic({
  car,
  view,
  scale,
  color,
  opacity = 1,
  className,
  label,
  preferSilhouette = false,
  dashedStroke = false,
  outlineFill = false,
}: CarGraphicProps) {
  const fill = color ?? car.visual.defaultColor
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  const widthPx = widthMm * scale
  const heightPx = heightMm * scale
  const photo = preferSilhouette ? undefined : imageUrlForView(car, view)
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
          filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.22))',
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
      dashedStroke={dashedStroke}
      outlineFill={outlineFill}
    />
  )
}
