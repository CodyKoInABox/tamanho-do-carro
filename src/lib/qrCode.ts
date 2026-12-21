/**
 * Tiny, offline QR Code generator (ISO/IEC 18004) for shareable comparison URLs.
 *
 * Pure TypeScript — no network calls, no image APIs, PWA-safe.
 * Encoding: byte mode · ECC: L/M/Q/H · versions 1–16 · quiet zone default 4.
 *
 * Algorithm adapted from Project Nayuki's QR Code generator library (MIT).
 */

export type QrEccLevel = 'L' | 'M' | 'Q' | 'H'

export interface QrGenerateOptions {
  /** Error-correction level. Default: `'M'` (good for phone cameras). */
  ecc?: QrEccLevel
  /** Quiet-zone modules on each side. Default: `4` (spec minimum). */
  quietZone?: number
  /** Force a mask 0–7; omit / `-1` to pick the lowest penalty. */
  mask?: number
}

export interface QrMatrix {
  /** Modules including quiet zone (`true` = dark). */
  modules: boolean[][]
  /** Total size including quiet zone. */
  size: number
  /** Core QR size without quiet zone (`17 + 4 * version`). */
  coreSize: number
  version: number
  mask: number
  ecc: QrEccLevel
  quietZone: number
}

export interface QrSvgOptions {
  /** Pixel size of one module. Default: `4`. */
  moduleSize?: number
  /** Dark module fill. Default: `#000000`. */
  darkColor?: string
  /** Light / quiet-zone fill. Default: `#ffffff`. */
  lightColor?: string
}

const ECC_INDEX: Record<QrEccLevel, number> = { L: 0, M: 1, Q: 2, H: 3 }

/** ECC codewords per block: [version][eccLevel]. */
const ECC_CODEWORDS_PER_BLOCK: readonly (readonly number[])[] = [
  // prettier-ignore
  [-1, -1, -1, -1],
  [7, 10, 13, 17],
  [10, 16, 22, 28],
  [15, 26, 18, 22],
  [20, 36, 26, 16],
  [26, 48, 18, 22],
  [18, 24, 24, 28],
  [20, 18, 18, 26],
  [24, 22, 22, 26],
  [30, 22, 20, 24],
  [18, 26, 24, 28],
  [20, 30, 28, 24],
  [24, 22, 26, 28],
  [26, 22, 24, 22],
  [30, 24, 20, 24],
  [22, 24, 30, 24],
  [24, 28, 24, 30],
]

/** Number of error-correction blocks: [version][eccLevel]. */
const NUM_ERROR_CORRECTION_BLOCKS: readonly (readonly number[])[] = [
  // prettier-ignore
  [-1, -1, -1, -1],
  [1, 1, 1, 1],
  [1, 1, 1, 1],
  [1, 1, 2, 2],
  [1, 2, 2, 4],
  [1, 2, 4, 4],
  [2, 4, 4, 4],
  [2, 4, 6, 5],
  [2, 4, 6, 6],
  [2, 5, 8, 8],
  [4, 5, 8, 8],
  [4, 5, 8, 11],
  [4, 8, 10, 11],
  [4, 9, 12, 16],
  [4, 9, 16, 16],
  [6, 10, 12, 18],
  [6, 10, 17, 16],
]

const ALIGNMENT_PATTERN_POSITIONS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
]

/** Format-bits ECC BCH remainder table for (ecc<<3)|mask. */
const FORMAT_BITS: readonly number[] = (() => {
  const table: number[] = []
  for (let i = 0; i < 32; i++) {
    let rem = i << 10
    for (let j = 0; j < 5; j++) {
      rem ^= (rem >>> (14 - j)) * 0x537
    }
    table.push(((i << 10) | rem) ^ 0x5412)
  }
  return table
})()

function getNumDataCodewords(version: number, ecc: QrEccLevel): number {
  const eccIdx = ECC_INDEX[ecc]
  return (
    getNumRawDataModules(version) / 8 -
    ECC_CODEWORDS_PER_BLOCK[version]![eccIdx]! *
      NUM_ERROR_CORRECTION_BLOCKS[version]![eccIdx]!
  )
}

function getNumRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2
    result -= (25 * numAlign - 10) * numAlign - 55
    if (version >= 7) result -= 36
  }
  return result
}

function reedSolomonComputeDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = reedSolomonMultiply(result[j]!, root)
      if (j + 1 < degree) result[j]! ^= result[j + 1]!
    }
    root = reedSolomonMultiply(root, 0x02)
  }
  return result
}

function reedSolomonComputeRemainder(
  data: Uint8Array,
  divisor: Uint8Array,
): Uint8Array {
  const result = new Uint8Array(divisor.length)
  for (const b of data) {
    const factor = b ^ result[0]!
    result.copyWithin(0, 1)
    result[result.length - 1] = 0
    for (let i = 0; i < result.length; i++) {
      result[i]! ^= reedSolomonMultiply(divisor[i]!, factor)
    }
  }
  return result
}

function reedSolomonMultiply(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function appendBits(val: number, len: number, bb: number[]): void {
  if (len < 0 || len > 31 || val >>> len !== 0) {
    throw new RangeError('Value out of range')
  }
  for (let i = len - 1; i >= 0; i--) {
    bb.push((val >>> i) & 1)
  }
}

function getBit(x: number, i: number): boolean {
  return ((x >>> i) & 1) !== 0
}

function maskInvertsModule(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0
    case 1:
      return y % 2 === 0
    case 2:
      return x % 3 === 0
    case 3:
      return (x + y) % 3 === 0
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
    case 7:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
    default:
      throw new RangeError('Invalid mask')
  }
}

function finderPenaltyAddHistory(
  currentRunLength: number,
  runHistory: number[],
): void {
  if (runHistory[0] === 0) {
    currentRunLength += runHistory[1] ?? 0
  }
  runHistory.pop()
  runHistory.unshift(currentRunLength)
}

function finderPenaltyCountPatterns(runHistory: number[]): number {
  const n = runHistory[1]!
  if (n === 0) return 0
  const core =
    n === runHistory[3] &&
    n === runHistory[5] &&
    runHistory[2] === n * 3 &&
    runHistory[4] === n
  let count = 0
  if (core && runHistory[0]! >= n * 4 && runHistory[6]! >= n) count++
  if (core && runHistory[6]! >= n * 4 && runHistory[0]! >= n) count++
  return count
}

function finderPenaltyTerminateAndCount(
  currentRunColor: boolean,
  currentRunLength: number,
  runHistory: number[],
): number {
  if (currentRunColor) {
    finderPenaltyAddHistory(currentRunLength, runHistory)
    currentRunLength = 0
  }
  currentRunLength += 4
  finderPenaltyAddHistory(currentRunLength, runHistory)
  return finderPenaltyCountPatterns(runHistory)
}

class QrSegment {
  readonly modeBits: number
  readonly numChars: number
  readonly bitData: readonly number[]

  static encodeBytes(data: Uint8Array): QrSegment {
    const bb: number[] = []
    for (const b of data) appendBits(b, 8, bb)
    return new QrSegment(4, data.length, bb)
  }

  private constructor(
    modeBits: number,
    numChars: number,
    bitData: readonly number[],
  ) {
    this.modeBits = modeBits
    this.numChars = numChars
    this.bitData = bitData
  }

  getData(): number[] {
    return this.bitData.slice()
  }

  static getTotalBits(segs: readonly QrSegment[], version: number): number {
    let result = 0
    for (const seg of segs) {
      const ccbits = QrSegment.numCharCountBits(version)
      if (seg.numChars >= 1 << ccbits) return Infinity
      result += 4 + ccbits + seg.bitData.length
    }
    return result
  }

  static numCharCountBits(version: number): number {
    return [8, 16, 16][Math.floor((version + 7) / 17)]!
  }
}

class QrCodeInternal {
  readonly size: number
  readonly version: number
  readonly ecc: QrEccLevel
  readonly mask: number
  private readonly modules: boolean[][]
  private readonly isFunction: boolean[][]

  static encodeText(text: string, ecc: QrEccLevel): QrCodeInternal {
    const bytes = new TextEncoder().encode(text)
    const seg = QrSegment.encodeBytes(bytes)
    return QrCodeInternal.encodeSegments([seg], ecc)
  }

  static encodeSegments(
    segs: readonly QrSegment[],
    ecc: QrEccLevel,
    minVersion = 1,
    maxVersion = 16,
    mask = -1,
    boostEcl = true,
  ): QrCodeInternal {
    if (
      !(1 <= minVersion && minVersion <= maxVersion && maxVersion <= 16) ||
      mask < -1 ||
      mask > 7
    ) {
      throw new RangeError('Invalid version / mask')
    }

    let version = minVersion
    let dataUsedBits: number
    for (; ; version++) {
      const dataCapacityBits = getNumDataCodewords(version, ecc) * 8
      dataUsedBits = QrSegment.getTotalBits(segs, version)
      if (dataUsedBits <= dataCapacityBits) break
      if (version >= maxVersion) {
        throw new RangeError(
          `Data too long for QR versions ${minVersion}–${maxVersion}`,
        )
      }
    }

    if (boostEcl) {
      for (const newEcl of ['M', 'Q', 'H'] as const) {
        if (
          ECC_INDEX[newEcl] > ECC_INDEX[ecc] &&
          dataUsedBits <= getNumDataCodewords(version, newEcl) * 8
        ) {
          ecc = newEcl
        }
      }
    }

    const bb: number[] = []
    for (const seg of segs) {
      appendBits(seg.modeBits, 4, bb)
      appendBits(seg.numChars, QrSegment.numCharCountBits(version), bb)
      for (const b of seg.getData()) bb.push(b)
    }

    const dataCapacityBits = getNumDataCodewords(version, ecc) * 8
    appendBits(0, Math.min(4, dataCapacityBits - bb.length), bb)
    appendBits(0, (8 - (bb.length % 8)) % 8, bb)

    for (let padByte = 0xec; bb.length < dataCapacityBits; padByte ^= 0xec ^ 0x11) {
      appendBits(padByte, 8, bb)
    }

    const dataCodewords = new Uint8Array(bb.length / 8)
    for (let i = 0; i < bb.length; i++) {
      dataCodewords[i >>> 3]! |= bb[i]! << (7 - (i & 7))
    }

    return new QrCodeInternal(version, ecc, dataCodewords, mask)
  }

  private constructor(
    version: number,
    ecc: QrEccLevel,
    dataCodewords: Uint8Array,
    mask: number,
  ) {
    this.version = version
    this.ecc = ecc
    this.size = version * 4 + 17
    this.modules = Array.from({ length: this.size }, () =>
      Array.from({ length: this.size }, () => false),
    )
    this.isFunction = Array.from({ length: this.size }, () =>
      Array.from({ length: this.size }, () => false),
    )

    this.drawFunctionPatterns()
    const allCodewords = this.addEccAndInterleave(dataCodewords)
    this.drawCodewords(allCodewords)

    if (mask === -1) {
      let minPenalty = Infinity
      for (let i = 0; i < 8; i++) {
        this.applyMask(i)
        this.drawFormatBits(i)
        const penalty = this.getPenaltyScore()
        if (penalty < minPenalty) {
          mask = i
          minPenalty = penalty
        }
        this.applyMask(i)
      }
    }
    this.mask = mask
    this.applyMask(mask)
    this.drawFormatBits(mask)
  }

  getModule(x: number, y: number): boolean {
    return (
      0 <= x &&
      x < this.size &&
      0 <= y &&
      y < this.size &&
      this.modules[y]![x]!
    )
  }

  private drawFunctionPatterns(): void {
    for (let i = 0; i < this.size; i++) {
      this.setFunctionModule(6, i, i % 2 === 0)
      this.setFunctionModule(i, 6, i % 2 === 0)
    }
    this.drawFinderPattern(3, 3)
    this.drawFinderPattern(this.size - 4, 3)
    this.drawFinderPattern(3, this.size - 4)

    const align = ALIGNMENT_PATTERN_POSITIONS[this.version]!
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        if (
          (i === 0 && j === 0) ||
          (i === 0 && j === align.length - 1) ||
          (i === align.length - 1 && j === 0)
        ) {
          continue
        }
        this.drawAlignmentPattern(align[i]!, align[j]!)
      }
    }

    this.drawFormatBits(0)
    this.drawVersion()
  }

  private drawFinderPattern(x: number, y: number): void {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        const xx = x + dx
        const yy = y + dy
        if (0 <= xx && xx < this.size && 0 <= yy && yy < this.size) {
          this.setFunctionModule(xx, yy, dist !== 2 && dist !== 4)
        }
      }
    }
  }

  private drawAlignmentPattern(x: number, y: number): void {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.setFunctionModule(
          x + dx,
          y + dy,
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
        )
      }
    }
  }

  private drawFormatBits(mask: number): void {
    const data = FORMAT_BITS[(ECC_INDEX[this.ecc] << 3) | mask]!
    for (let i = 0; i <= 5; i++) {
      this.setFunctionModule(8, i, getBit(data, i))
    }
    this.setFunctionModule(8, 7, getBit(data, 6))
    this.setFunctionModule(8, 8, getBit(data, 7))
    this.setFunctionModule(7, 8, getBit(data, 8))
    for (let i = 9; i < 15; i++) {
      this.setFunctionModule(14 - i, 8, getBit(data, i))
    }
    for (let i = 0; i < 8; i++) {
      this.setFunctionModule(this.size - 1 - i, 8, getBit(data, i))
    }
    for (let i = 8; i < 15; i++) {
      this.setFunctionModule(8, this.size - 15 + i, getBit(data, i))
    }
    this.setFunctionModule(8, this.size - 8, true)
  }

  private drawVersion(): void {
    if (this.version < 7) return
    let rem = this.version
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    }
    const bits = (this.version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const color = getBit(bits, i)
      const a = this.size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      this.setFunctionModule(a, b, color)
      this.setFunctionModule(b, a, color)
    }
  }

  private setFunctionModule(x: number, y: number, isDark: boolean): void {
    this.modules[y]![x] = isDark
    this.isFunction[y]![x] = true
  }

  private addEccAndInterleave(data: Uint8Array): Uint8Array {
    const eccIdx = ECC_INDEX[this.ecc]
    const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[this.version]![eccIdx]!
    const blockEccLen = ECC_CODEWORDS_PER_BLOCK[this.version]![eccIdx]!
    const rawCodewords = getNumRawDataModules(this.version) / 8
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks)
    const shortBlockLen = Math.floor(rawCodewords / numBlocks)

    const blocks: number[][] = []
    const rsDiv = reedSolomonComputeDivisor(blockEccLen)
    for (let i = 0, k = 0; i < numBlocks; i++) {
      const datLen =
        shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1)
      const dat = Array.from(data.subarray(k, k + datLen))
      k += dat.length
      const ecc = Array.from(reedSolomonComputeRemainder(new Uint8Array(dat), rsDiv))
      if (i < numShortBlocks) dat.push(0) // temporary pad skipped when interleaving
      blocks.push(dat.concat(ecc))
    }

    const result = new Uint8Array(rawCodewords)
    for (let i = 0, k = 0; i < blocks[0]!.length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        // Skip the temporary padding byte in short blocks.
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) {
          result[k++] = blocks[j]![i]!
        }
      }
    }
    return result
  }

  private drawCodewords(data: Uint8Array): void {
    let i = 0
    for (let right = this.size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5
      for (let vert = 0; vert < this.size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j
          const upward = ((right + 1) & 2) === 0
          const y = upward ? this.size - 1 - vert : vert
          if (!this.isFunction[y]![x] && i < data.length * 8) {
            this.modules[y]![x] = getBit(data[i >>> 3]!, 7 - (i & 7))
            i++
          }
        }
      }
    }
  }

  private applyMask(mask: number): void {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (this.isFunction[y]![x]) continue
        const invert = maskInvertsModule(mask, x, y)
        this.modules[y]![x] = this.modules[y]![x]! !== invert
      }
    }
  }

  private getPenaltyScore(): number {
    let result = 0
    for (let y = 0; y < this.size; y++) {
      let runColor = false
      let runX = 0
      const runHistory = [0, 0, 0, 0, 0, 0, 0]
      for (let x = 0; x < this.size; x++) {
        if (this.modules[y]![x] === runColor) {
          runX++
          if (runX === 5) result += 3
          else if (runX > 5) result++
        } else {
          finderPenaltyAddHistory(runX, runHistory)
          if (!runColor) result += finderPenaltyCountPatterns(runHistory) * 40
          runColor = this.modules[y]![x]!
          runX = 1
        }
      }
      result +=
        finderPenaltyTerminateAndCount(runColor, runX, runHistory) * 40
    }

    for (let x = 0; x < this.size; x++) {
      let runColor = false
      let runY = 0
      const runHistory = [0, 0, 0, 0, 0, 0, 0]
      for (let y = 0; y < this.size; y++) {
        if (this.modules[y]![x] === runColor) {
          runY++
          if (runY === 5) result += 3
          else if (runY > 5) result++
        } else {
          finderPenaltyAddHistory(runY, runHistory)
          if (!runColor) result += finderPenaltyCountPatterns(runHistory) * 40
          runColor = this.modules[y]![x]!
          runY = 1
        }
      }
      result +=
        finderPenaltyTerminateAndCount(runColor, runY, runHistory) * 40
    }

    for (let y = 0; y < this.size - 1; y++) {
      for (let x = 0; x < this.size - 1; x++) {
        const color = this.modules[y]![x]
        if (
          color === this.modules[y]![x + 1] &&
          color === this.modules[y + 1]![x] &&
          color === this.modules[y + 1]![x + 1]
        ) {
          result += 3
        }
      }
    }

    let dark = 0
    for (const row of this.modules) {
      for (const cell of row) {
        if (cell) dark++
      }
    }
    const total = this.size * this.size
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1
    result += k * 10
    return result
  }
}

/**
 * Generate a QR matrix (with quiet zone) for arbitrary text / URL payload.
 */
export function generateQrMatrix(
  text: string,
  options: QrGenerateOptions = {},
): QrMatrix {
  const ecc = options.ecc ?? 'M'
  const quietZone = options.quietZone ?? 4
  if (!Number.isInteger(quietZone) || quietZone < 0) {
    throw new RangeError('quietZone must be a non-negative integer')
  }
  const mask = options.mask ?? -1

  const qr = QrCodeInternal.encodeSegments(
    [QrSegment.encodeBytes(new TextEncoder().encode(text))],
    ecc,
    1,
    16,
    mask,
    true,
  )

  const size = qr.size + quietZone * 2
  const modules: boolean[][] = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const cx = x - quietZone
      const cy = y - quietZone
      return qr.getModule(cx, cy)
    }),
  )

  return {
    modules,
    size,
    coreSize: qr.size,
    version: qr.version,
    mask: qr.mask,
    ecc: qr.ecc,
    quietZone,
  }
}

/**
 * Render a QR matrix to a crisp SVG string (dark modules on white background).
 */
export function qrMatrixToSvg(
  matrix: QrMatrix,
  options: QrSvgOptions = {},
): string {
  const moduleSize = options.moduleSize ?? 4
  const darkColor = options.darkColor ?? '#000000'
  const lightColor = options.lightColor ?? '#ffffff'
  if (!(moduleSize > 0)) {
    throw new RangeError('moduleSize must be positive')
  }

  const dim = matrix.size * moduleSize
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" shape-rendering="crispEdges" role="img" aria-label="QR Code">`,
    `<rect width="${dim}" height="${dim}" fill="${lightColor}"/>`,
  ]

  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.modules[y]![x]) continue
      parts.push(
        `<rect x="${x * moduleSize}" y="${y * moduleSize}" width="${moduleSize}" height="${moduleSize}" fill="${darkColor}"/>`,
      )
    }
  }
  parts.push('</svg>')
  return parts.join('')
}

/** Generate an SVG QR code for `text` in one call. */
export function generateQrSvg(
  text: string,
  options: QrGenerateOptions & QrSvgOptions = {},
): string {
  const { moduleSize, darkColor, lightColor, ...matrixOptions } = options
  return qrMatrixToSvg(generateQrMatrix(text, matrixOptions), {
    moduleSize,
    darkColor,
    lightColor,
  })
}

/**
 * Read a finder-pattern 7×7 block from the core (no quiet zone).
 * Used by tests to assert the three corner finders.
 */
export function getFinderPattern(
  matrix: QrMatrix,
  corner: 'tl' | 'tr' | 'bl',
): boolean[][] {
  const q = matrix.quietZone
  const core = matrix.coreSize
  let ox = q
  let oy = q
  if (corner === 'tr') ox = q + core - 7
  if (corner === 'bl') oy = q + core - 7

  return Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) => matrix.modules[oy + y]![ox + x]!),
  )
}

/** Spec finder pattern (dark=true): concentric 7×7 square rings. */
export const FINDER_PATTERN_REFERENCE: readonly (readonly boolean[])[] = [
  [true, true, true, true, true, true, true],
  [true, false, false, false, false, false, true],
  [true, false, true, true, true, false, true],
  [true, false, true, true, true, false, true],
  [true, false, true, true, true, false, true],
  [true, false, false, false, false, false, true],
  [true, true, true, true, true, true, true],
]

/**
 * Rasterize an SVG QR string to a PNG blob via canvas (browser / jsdom+canvas).
 */
export async function qrSvgToPngBlob(
  svg: string,
  scale = 1,
): Promise<Blob> {
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const objectUrl = URL.createObjectURL(svgBlob)

  try {
    const img = await loadImage(objectUrl)
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D unavailable')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png')
    })
    if (!blob) throw new Error('PNG encoding failed')
    return blob
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to decode QR SVG'))
    img.src = src
  })
}

/** Trigger a browser download of a PNG blob. */
export function downloadQrPng(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
}
