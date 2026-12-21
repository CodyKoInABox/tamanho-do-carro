import { diffCm } from './dimensions'

/** Format millimeters as Brazilian centimeters (e.g. `407,5 cm`). */
export function formatCmLabel(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  return `${cm.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(cm) ? 0 : 1,
    maximumFractionDigits: 1,
  })} cm`
}

/** Bold delta badge text (e.g. `+34,4 cm`). */
export function formatDeltaBadge(aMm: number, bMm: number): string {
  const cm = diffCm(aMm, bMm)
  const formatted = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${formatted} cm`
  if (cm < 0) return `−${formatted} cm`
  return `0,0 cm`
}
