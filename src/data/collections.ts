/**
 * Curated Brazilian comparison collections for the catalog explorer.
 * Every `carIds` / `featuredPair` entry must resolve in `cars.ts`.
 */

export interface ComparisonCollection {
  id: string
  title: string
  subtitle: string
  /** Short chip text, e.g. "4 carros". */
  badge: string
  /** 3–4 catalog car IDs shown in the collection card. */
  carIds: readonly string[]
  /** Instant 1-click pair for the Comparar tab. */
  featuredPair: readonly [string, string]
}

/**
 * Ready-made Brazilian comparison sets (“Comparações prontas”).
 * IDs are verified by `collections.test.ts` against the live catalog.
 */
export const curatedCollections: readonly ComparisonCollection[] = [
  {
    id: 'eletricos-urbanos',
    title: 'Elétricos urbanos & compactos',
    subtitle:
      'City cars 100% elétricos que disputam a vaga apertada do dia a dia.',
    badge: '4 carros',
    carIds: [
      'byd-dolphin-mini',
      'byd-dolphin',
      'gwm-ora-03',
      'chevrolet-spark-euv',
    ],
    featuredPair: ['byd-dolphin-mini', 'gwm-ora-03'],
  },
  {
    id: 'suvs-compactos-vendidos',
    title: 'SUVs compactos mais vendidos',
    subtitle:
      'Os SUVs de entrada que dominam as ruas e os estacionamentos brasileiros.',
    badge: '4 carros',
    carIds: [
      'vw-t-cross',
      'hyundai-creta',
      'chevrolet-tracker',
      'honda-hr-v',
    ],
    featuredPair: ['vw-t-cross', 'hyundai-creta'],
  },
  {
    id: 'chineses-vs-tradicionais',
    title: 'Chineses vs Tradicionais (SUVs médios)',
    subtitle:
      'Híbridos plug-in chineses frente às referências Toyota e Jeep.',
    badge: '4 carros',
    carIds: [
      'byd-song-plus',
      'gwm-haval-h6',
      'jeep-compass',
      'toyota-corolla-cross',
    ],
    featuredPair: ['gwm-haval-h6', 'toyota-corolla-cross'],
  },
  {
    id: 'picapes-dia-a-dia',
    title: 'Picapes do dia a dia',
    subtitle:
      'Da cabine dupla urbana à picape média — trabalho e lifestyle em escala.',
    badge: '4 carros',
    carIds: ['fiat-strada-cd', 'fiat-toro', 'ford-maverick', 'toyota-hilux'],
    featuredPair: ['fiat-strada-cd', 'fiat-toro'],
  },
  {
    id: 'hatch-para-suv',
    title: 'Troca clássica: Hatch antigo → SUV',
    subtitle:
      'O trade-in brasileiro: hatch popular cede lugar ao crossover compacto.',
    badge: '4 carros',
    carIds: ['honda-fit', 'vw-gol-g8', 'vw-nivus', 'fiat-pulse'],
    featuredPair: ['vw-gol-g8', 'fiat-pulse'],
  },
  {
    id: 'sedans-premium-vaga',
    title: 'Sedãs & Premium na vaga do prédio',
    subtitle:
      'Sedãs médios e elétricos premium — cabe na vaga, sobra presença.',
    badge: '4 carros',
    carIds: [
      'toyota-corolla',
      'honda-civic-hibrido',
      'bmw-320i',
      'byd-seal',
    ],
    featuredPair: ['toyota-corolla', 'byd-seal'],
  },
  {
    id: 'vaga-apertada-415',
    title: 'Cabe em vaga apertada (< 4,15 m)',
    subtitle:
      'Modelos curtos para garagens apertadas e vagas de shopping lotadas.',
    badge: '4 carros',
    carIds: [
      'fiat-mobi',
      'renault-kwid',
      'byd-dolphin-mini',
      'mini-cooper',
    ],
    featuredPair: ['fiat-mobi', 'byd-dolphin-mini'],
  },
]

/** Lookup a curated collection by id. */
export function getCollectionById(
  id: string,
): ComparisonCollection | undefined {
  return curatedCollections.find((collection) => collection.id === id)
}
