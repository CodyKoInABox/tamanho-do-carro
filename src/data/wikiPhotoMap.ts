/**
 * Maps every catalog car id to its Wikipedia / Wikimedia Commons article
 * used for real reference photos (REST summary thumbnail).
 *
 * Brazilian / Chinese market names are resolved to the matching Wikipedia
 * title (e.g. Dolphin Mini → BYD Seagull, Ora 03 → ORA Good Cat).
 */
export type WikiLang = 'en' | 'pt'

export interface WikiPhotoRef {
  lang: WikiLang
  /** Wikipedia page title as used in URLs (underscores, disambiguators). */
  title: string
}

export const WIKI_PHOTO_MAP: Readonly<Record<string, WikiPhotoRef>> = {
  // ─── BYD ─────────────────────────────────────────────────────────────
  'byd-dolphin-mini': { lang: 'en', title: 'BYD_Seagull' },
  'byd-dolphin': { lang: 'en', title: 'BYD_Dolphin' },
  'byd-yuan-pro': { lang: 'en', title: 'BYD_Yuan_Pro' },
  'byd-yuan-plus': { lang: 'en', title: 'BYD_Yuan_Plus' },
  'byd-song-pro': { lang: 'en', title: 'BYD_Song_Pro' },
  'byd-song-plus': { lang: 'en', title: 'BYD_Song_Plus' },
  // Brazilian “King” is the Qin Plus / Destroyer 05 family.
  'byd-king': { lang: 'en', title: 'BYD_Destroyer_05' },
  'byd-seal': { lang: 'en', title: 'BYD_Seal' },
  'byd-shark': { lang: 'en', title: 'BYD_Shark' },
  'byd-tan': { lang: 'en', title: 'BYD_Tang' },
  'byd-han': { lang: 'en', title: 'BYD_Han' },
  'byd-sealion-7': { lang: 'en', title: 'BYD_Sealion_7' },

  // ─── GWM / Ora / Haval / Tank / Wey ──────────────────────────────────
  'gwm-ora-03': { lang: 'en', title: 'ORA_Good_Cat' },
  'gwm-haval-h6': { lang: 'en', title: 'Haval_H6' },
  'gwm-haval-h6-gt': { lang: 'en', title: 'Haval_H6' },
  'gwm-tank-300': { lang: 'en', title: 'Tank_300' },
  'gwm-poer': { lang: 'en', title: 'GWM_Cannon' },
  // No dedicated Wey 07 article yet — brand page carries a representative photo.
  'gwm-wey-07': { lang: 'en', title: 'Wey_(marque)' },

  // ─── Jetour ──────────────────────────────────────────────────────────
  'jetour-t2': { lang: 'en', title: 'Jetour_Traveller' },
  'jetour-dashing': { lang: 'en', title: 'Jetour_Dashing' },
  'jetour-x70-plus': { lang: 'en', title: 'Jetour_X70' },

  // ─── Caoa Chery ──────────────────────────────────────────────────────
  'caoa-chery-tiggo-5x': { lang: 'en', title: 'Chery_Tiggo_5x' },
  'caoa-chery-tiggo-7': { lang: 'en', title: 'Chery_Tiggo_7' },
  'caoa-chery-tiggo-8': { lang: 'en', title: 'Chery_Tiggo_8' },
  'caoa-chery-icar': { lang: 'en', title: 'Chery_QQ_Ice_Cream' },
  'caoa-chery-arrizo-6': { lang: 'en', title: 'Chery_Arrizo_6' },

  // ─── Omoda / Jaecoo ──────────────────────────────────────────────────
  'omoda-5': { lang: 'en', title: 'Omoda_5' },
  'omoda-e5': { lang: 'en', title: 'Omoda_5' },
  'omoda-7': { lang: 'en', title: 'Omoda_7' },
  'jaecoo-7': { lang: 'en', title: 'Jaecoo_J7' },
  'jaecoo-5': { lang: 'en', title: 'Jaecoo_J5' },
  'jaecoo-8': { lang: 'en', title: 'Jaecoo_J8' },

  // ─── Fiat ────────────────────────────────────────────────────────────
  'fiat-mobi': { lang: 'pt', title: 'Fiat_Mobi' },
  'fiat-argo': { lang: 'pt', title: 'Fiat_Argo' },
  'fiat-pulse': { lang: 'pt', title: 'Fiat_Pulse' },
  'fiat-fastback': { lang: 'pt', title: 'Fiat_Fastback' },
  'fiat-strada-cd': { lang: 'pt', title: 'Fiat_Strada' },
  'fiat-toro': { lang: 'pt', title: 'Fiat_Toro' },
  'fiat-titano': { lang: 'en', title: 'Fiat_Titano' },
  'fiat-uno-vivace': { lang: 'pt', title: 'Fiat_Uno' },
  'fiat-palio': { lang: 'pt', title: 'Fiat_Palio' },

  // ─── Volkswagen ──────────────────────────────────────────────────────
  'vw-polo': { lang: 'en', title: 'Volkswagen_Polo' },
  'vw-virtus': { lang: 'en', title: 'Volkswagen_Virtus' },
  'vw-nivus': { lang: 'en', title: 'Volkswagen_Nivus' },
  'vw-t-cross': { lang: 'en', title: 'Volkswagen_T-Cross' },
  'vw-saveiro-cd': { lang: 'pt', title: 'Volkswagen_Saveiro' },
  'vw-tera': { lang: 'en', title: 'Volkswagen_Tera' },
  'vw-taos': { lang: 'en', title: 'Volkswagen_Taos' },
  'vw-amarok': { lang: 'en', title: 'Volkswagen_Amarok' },
  'vw-gol-g6': { lang: 'pt', title: 'Volkswagen_Gol' },
  'vw-gol-g8': { lang: 'pt', title: 'Volkswagen_Gol' },
  'vw-fox': { lang: 'pt', title: 'Volkswagen_Fox' },

  // ─── Chevrolet ───────────────────────────────────────────────────────
  'chevrolet-onix': { lang: 'en', title: 'Chevrolet_Onix' },
  'chevrolet-tracker': { lang: 'en', title: 'Chevrolet_Tracker_(2019)' },
  'chevrolet-montana': { lang: 'pt', title: 'Chevrolet_Montana' },
  'chevrolet-s10': { lang: 'en', title: 'Chevrolet_S-10' },
  'chevrolet-spin': { lang: 'en', title: 'Chevrolet_Spin' },
  'chevrolet-equinox-ev': { lang: 'en', title: 'Chevrolet_Equinox_EV' },
  'chevrolet-blazer-ev': { lang: 'en', title: 'Chevrolet_Blazer_EV' },
  // Brazilian Spark EUV shares the Baojun Yep platform page.
  'chevrolet-spark-euv': { lang: 'en', title: 'Chevrolet_Spark_EUV' },
  'chevrolet-celta': { lang: 'pt', title: 'Chevrolet_Celta' },

  // ─── Hyundai ─────────────────────────────────────────────────────────
  'hyundai-hb20': { lang: 'en', title: 'Hyundai_HB20' },
  'hyundai-creta': { lang: 'en', title: 'Hyundai_Creta' },
  'hyundai-hb20-gen1': { lang: 'en', title: 'Hyundai_HB20' },

  // ─── Toyota ──────────────────────────────────────────────────────────
  'toyota-corolla': { lang: 'en', title: 'Toyota_Corolla' },
  'toyota-corolla-cross': { lang: 'en', title: 'Toyota_Corolla_Cross' },
  'toyota-hilux': { lang: 'en', title: 'Toyota_Hilux' },
  'toyota-yaris-cross': { lang: 'en', title: 'Toyota_Yaris_Cross' },
  // Brazilian SW4 is the Fortuner.
  'toyota-sw4': { lang: 'en', title: 'Toyota_Fortuner' },
  'toyota-etios-hatch': { lang: 'pt', title: 'Toyota_Etios' },

  // ─── Honda ───────────────────────────────────────────────────────────
  'honda-city': { lang: 'en', title: 'Honda_City' },
  'honda-hr-v': { lang: 'en', title: 'Honda_HR-V' },
  'honda-zr-v': { lang: 'en', title: 'Honda_ZR-V' },
  'honda-civic-hibrido': { lang: 'en', title: 'Honda_Civic' },
  'honda-fit': { lang: 'en', title: 'Honda_Fit' },

  // ─── Jeep ────────────────────────────────────────────────────────────
  'jeep-renegade': { lang: 'en', title: 'Jeep_Renegade' },
  'jeep-compass': { lang: 'en', title: 'Jeep_Compass' },
  'jeep-commander': { lang: 'en', title: 'Jeep_Commander_(2022)' },

  // ─── Renault ─────────────────────────────────────────────────────────
  'renault-kwid': { lang: 'en', title: 'Renault_Kwid' },
  'renault-kardian': { lang: 'en', title: 'Renault_Kardian' },
  'renault-duster': { lang: 'en', title: 'Renault_Duster' },
  'renault-boreal': { lang: 'en', title: 'Renault_Boreal' },

  // ─── Ford / RAM ──────────────────────────────────────────────────────
  'ford-ranger': { lang: 'en', title: 'Ford_Ranger_(T6)' },
  'ram-rampage': { lang: 'en', title: 'Ram_Rampage' },
  'ford-maverick': { lang: 'en', title: 'Ford_Maverick_(2022)' },
  'ford-territory': { lang: 'en', title: 'Ford_Territory_(China)' },
  'ford-ecosport': { lang: 'en', title: 'Ford_EcoSport' },
  'ford-ka': { lang: 'en', title: 'Ford_Ka' },

  // ─── Chinese EV newcomers ────────────────────────────────────────────
  'leapmotor-c10': { lang: 'en', title: 'Leapmotor_C10' },
  'zeekr-x': { lang: 'en', title: 'Zeekr_X' },
  'volvo-ex30': { lang: 'en', title: 'Volvo_EX30' },
  'geely-ex5': { lang: 'en', title: 'Geely_EX5' },
  'gac-aion-y': { lang: 'en', title: 'Aion_Y' },
  'gac-hyptec-ht': { lang: 'en', title: 'Hyptec_HT' },
  'neta-aya': { lang: 'en', title: 'Neta_Aya' },
  // Dedicated EN article redirects to related Neta U; brand page as fallback.
  'neta-x': { lang: 'en', title: 'Hozon_Auto' },

  // ─── Peugeot / Citroën ───────────────────────────────────────────────
  'peugeot-208': { lang: 'en', title: 'Peugeot_208' },
  'peugeot-2008': { lang: 'en', title: 'Peugeot_2008' },
  'citroen-c3': { lang: 'en', title: 'Citroën_C3' },
  'citroen-basalt': { lang: 'en', title: 'Citroën_Basalt' },

  // ─── Nissan / Mitsubishi ─────────────────────────────────────────────
  'nissan-kicks': { lang: 'en', title: 'Nissan_Kicks' },
  'nissan-frontier': { lang: 'en', title: 'Nissan_Frontier' },
  'mitsubishi-triton': { lang: 'en', title: 'Mitsubishi_Triton' },

  // ─── Kia ─────────────────────────────────────────────────────────────
  'kia-ev5': { lang: 'en', title: 'Kia_EV5' },
  'kia-niro': { lang: 'en', title: 'Kia_Niro' },
  'kia-sportage': { lang: 'en', title: 'Kia_Sportage' },
}

/** Lookup helper for a catalog car id. */
export function getWikiPhotoRef(carId: string): WikiPhotoRef | undefined {
  return WIKI_PHOTO_MAP[carId]
}
