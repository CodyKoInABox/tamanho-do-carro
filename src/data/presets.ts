import type { ComparisonPreset, LineupPreset } from '../types/car'

/**
 * Popular Brazilian comparison presets (side-by-side pairs shoppers often ask for).
 */
export const comparisonPresets: ComparisonPreset[] = [
  {
    id: 'dolphin-mini-vs-kwid',
    title: 'BYD Dolphin Mini vs Renault Kwid',
    description:
      'Dois compactos urbanos: elétrico chinês contra o hatch de entrada mais vendido.',
    carIds: ['byd-dolphin-mini', 'renault-kwid'],
  },
  {
    id: 'haval-h6-vs-corolla-cross',
    title: 'GWM Haval H6 vs Toyota Corolla Cross',
    description:
      'SUV híbrido plug-in da GWM frente ao Corolla Cross híbrido, favorito da categoria.',
    carIds: ['gwm-haval-h6', 'toyota-corolla-cross'],
  },
  {
    id: 'jetour-t2-vs-compass',
    title: 'Jetour T2 vs Jeep Compass',
    description:
      'SUV aventureiro chinês contra o Compass, referência de SUVs médios no Brasil.',
    carIds: ['jetour-t2', 'jeep-compass'],
  },
  {
    id: 'song-plus-vs-commander',
    title: 'BYD Song Plus vs Jeep Commander',
    description:
      'SUV grande PHEV da BYD comparado ao Commander de 7 lugares da Jeep.',
    carIds: ['byd-song-plus', 'jeep-commander'],
  },
  {
    id: 'strada-vs-toro',
    title: 'Fiat Strada vs Fiat Toro',
    description:
      'Picape compacta cabine dupla contra a picape média da mesma marca.',
    carIds: ['fiat-strada-cd', 'fiat-toro'],
  },
  {
    id: 'shark-vs-hilux',
    title: 'BYD Shark vs Toyota Hilux',
    description:
      'Picape híbrida plug-in da BYD frente à Hilux, rainha das picapes no Brasil.',
    carIds: ['byd-shark', 'toyota-hilux'],
  },
  {
    id: 'ex30-vs-yuan-plus',
    title: 'Volvo EX30 vs BYD Yuan Plus',
    description:
      'Dois SUVs elétricos compactos: o premium sueco contra o best-seller da BYD.',
    carIds: ['volvo-ex30', 'byd-yuan-plus'],
  },
  {
    id: 'tera-vs-pulse',
    title: 'VW Tera vs Fiat Pulse',
    description:
      'Os SUVs compactos nacionais que disputam o coração do segmento de entrada.',
    carIds: ['vw-tera', 'fiat-pulse'],
  },
  {
    id: 'c10-vs-haval-h6',
    title: 'Leapmotor C10 vs GWM Haval H6',
    description:
      'SUV médio elétrico da Leapmotor frente ao Haval H6, referência híbrida da GWM.',
    carIds: ['leapmotor-c10', 'gwm-haval-h6'],
  },
  {
    id: 'maverick-vs-rampage',
    title: 'Ford Maverick vs RAM Rampage',
    description:
      'Picapes médias “lifestyle”: a Maverick híbrida contra a Rampage da RAM.',
    carIds: ['ford-maverick', 'ram-rampage'],
  },
  {
    id: 'gol-g8-vs-dolphin-mini',
    title: 'Do hatch popular ao BYD',
    description:
      'O Gol G8, referência de trade-in no Brasil, frente ao Dolphin Mini elétrico.',
    carIds: ['vw-gol-g8', 'byd-dolphin-mini'],
  },
  {
    id: 'suvs-chineses-br',
    title: 'SUVs chineses no Brasil',
    description:
      'Dois SUVs chineses que disputam o mercado brasileiro: Sealion 7 elétrico e Wey 07 PHEV.',
    carIds: ['byd-sealion-7', 'gwm-wey-07'],
  },
  {
    id: 'ecosport-vs-omoda-e5',
    title: 'Do EcoSport ao SUV elétrico',
    description:
      'O EcoSport 2ª geração, clássico do trade-in, comparado ao Omoda E5 100% elétrico.',
    carIds: ['ford-ecosport', 'omoda-e5'],
  },
]

/** Default 4-car Brazilian lineup shown when opening “Linha (até 4)”. */
export const DEFAULT_LINEUP_CAR_IDS = [
  'byd-dolphin-mini',
  'byd-yuan-pro',
  'gwm-haval-h6',
  'jetour-t2',
] as const

/**
 * Quick Brazilian multi-car lineup presets (2–4 cars, shared 1:1 scale).
 */
export const lineupPresets: LineupPreset[] = [
  {
    id: 'linha-byd',
    title: 'Linha BYD',
    description:
      'Do compacto elétrico ao SUV: Dolphin Mini, Yuan Pro, Yuan Plus e Song Plus.',
    carIds: [
      'byd-dolphin-mini',
      'byd-yuan-pro',
      'byd-yuan-plus',
      'byd-song-plus',
    ],
  },
  {
    id: 'suvs-medios',
    title: 'SUVs médios',
    description:
      'Haval H6, Jetour T2, Corolla Cross e Compass — o miolo do segmento no Brasil.',
    carIds: [
      'gwm-haval-h6',
      'jetour-t2',
      'toyota-corolla-cross',
      'jeep-compass',
    ],
  },
  {
    id: 'picapes-medias',
    title: 'Picapes médias',
    description:
      'Toro, Hilux, Maverick e Shark — lifestyle e trabalho em escala real.',
    carIds: ['fiat-toro', 'toyota-hilux', 'ford-maverick', 'byd-shark'],
  },
  {
    id: 'compactos-urbanos',
    title: 'Compactos urbanos',
    description:
      'Dolphin Mini, Kwid, Pulse e Tera — o dia a dia nas cidades brasileiras.',
    carIds: ['byd-dolphin-mini', 'renault-kwid', 'fiat-pulse', 'vw-tera'],
  },
]
