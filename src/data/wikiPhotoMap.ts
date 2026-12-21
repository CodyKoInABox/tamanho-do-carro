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

  // ─── Expansão 2025/26: premium, híbridos/EVs e trade-ins BR ───────────
  'volvo-ex40': { lang: 'en', title: 'Volvo_XC40' },
  'volvo-xc60': { lang: 'en', title: 'Volvo_XC60' },
  'toyota-rav4': { lang: 'en', title: 'Toyota_RAV4' },
  'honda-wr-v': { lang: 'en', title: 'Honda_WR-V' },
  'honda-cr-v': { lang: 'en', title: 'Honda_CR-V' },
  'hyundai-kona': { lang: 'en', title: 'Hyundai_Kona' },
  'renault-megane-e-tech': { lang: 'en', title: 'Renault_Megane_E-Tech_Electric' },
  'ford-bronco-sport': { lang: 'en', title: 'Ford_Bronco_Sport' },
  'bmw-x1': { lang: 'en', title: 'BMW_X1' },
  'bmw-320i': { lang: 'en', title: 'BMW_3_Series_(G20)' },
  'audi-q3': { lang: 'en', title: 'Audi_Q3' },
  'mercedes-gla': { lang: 'en', title: 'Mercedes-Benz_GLA' },
  'mini-cooper': { lang: 'en', title: 'Mini_Hatch' },
  'fiat-punto': { lang: 'pt', title: 'Fiat_Punto' },
  'renault-sandero': { lang: 'en', title: 'Dacia_Sandero' },
  'vw-jetta': { lang: 'en', title: 'Volkswagen_Jetta' },
  'chevrolet-prisma': { lang: 'en', title: 'Chevrolet_Prisma' },
  'chevrolet-onix-plus': { lang: 'en', title: 'Chevrolet_Onix' },
  'fiat-cronos': { lang: 'pt', title: 'Fiat_Cronos' },
  'nissan-versa': { lang: 'en', title: 'Nissan_Versa' },
  'hyundai-tucson': { lang: 'en', title: 'Hyundai_Tucson' },
  'vw-tiguan': { lang: 'en', title: 'Volkswagen_Tiguan' },
  'peugeot-3008': { lang: 'en', title: 'Peugeot_3008' },
  'toyota-yaris': { lang: 'en', title: 'Toyota_Yaris' },
  'nissan-sentra': { lang: 'en', title: 'Nissan_Sentra' },
  'audi-a3': { lang: 'en', title: 'Audi_A3' },
  'bmw-x3': { lang: 'en', title: 'BMW_X3' },
  'vw-voyage': { lang: 'pt', title: 'Volkswagen_Voyage' },

  // ─── Clássicos & ícones do Brasil ────────────────────────────────────
  'vw-fusca': { lang: 'pt', title: 'Volkswagen_Fusca' },
  'vw-kombi': { lang: 'pt', title: 'Volkswagen_Kombi' },
  'vw-gol-quadrado': { lang: 'pt', title: 'Volkswagen_Gol' },
  'vw-santana': { lang: 'pt', title: 'Volkswagen_Santana' },
  'chevrolet-opala': { lang: 'pt', title: 'Chevrolet_Opala' },
  'chevrolet-chevette': { lang: 'en', title: 'Chevrolet_Chevette' },
  'chevrolet-monza': { lang: 'pt', title: 'Chevrolet_Monza' },
  'chevrolet-corsa-wind': { lang: 'pt', title: 'Chevrolet_Corsa' },
  'fiat-uno-mille': { lang: 'pt', title: 'Fiat_Uno' },
  'fiat-palio-gen1': { lang: 'pt', title: 'Fiat_Palio' },
  'ford-escort-xr3': { lang: 'en', title: 'Ford_Escort_(Europe)' },
  'ford-ka-bolinha': { lang: 'en', title: 'Ford_Ka' },
  'honda-civic-gen6': { lang: 'en', title: 'Honda_Civic_(sixth_generation)' },
  'toyota-corolla-gen9': { lang: 'en', title: 'Toyota_Corolla_(E120)' },

  // ─── Lançamentos & destaques BR (faltantes) ──────────────────────────
  'volvo-ex90': { lang: 'en', title: 'Volvo_EX90' },
  'suzuki-jimny-sierra': { lang: 'en', title: 'Suzuki_Jimny' },
  'mitsubishi-pajero-sport': { lang: 'en', title: 'Mitsubishi_Pajero_Sport' },
  'mitsubishi-eclipse-cross': { lang: 'en', title: 'Mitsubishi_Eclipse_Cross' },
  'subaru-forester': { lang: 'en', title: 'Subaru_Forester' },
  'ford-f-150': { lang: 'en', title: 'Ford_F-Series' },
  'ram-1500': { lang: 'en', title: 'Ram_1500' },
  'jeep-wrangler': { lang: 'en', title: 'Jeep_Wrangler' },
  'kia-sorento': { lang: 'en', title: 'Kia_Sorento' },
  'hyundai-ioniq-5': { lang: 'en', title: 'Hyundai_Ioniq_5' },
  'citroen-c4-cactus': { lang: 'en', title: 'Citroën_C4_Cactus' },
  'vw-id4': { lang: 'en', title: 'Volkswagen_ID.4' },
  'gwm-tank-500': { lang: 'en', title: 'Tank_500' },
  'audi-q5': { lang: 'en', title: 'Audi_Q5' },

  // ─── Alta demanda BR 2024–26 + faltantes populares ───────────────────
  'hyundai-hb20s': { lang: 'en', title: 'Hyundai_HB20' },
  'renault-oroch': { lang: 'en', title: 'Renault_Oroch' },
  'citroen-c3-aircross': { lang: 'en', title: 'Citroën_C3_Aircross' },
  'fiat-fastback-abarth': { lang: 'en', title: 'Fiat_Fastback' },
  'fiat-pulse-abarth': { lang: 'en', title: 'Fiat_Pulse' },
  'caoa-chery-tiggo-7-sport': { lang: 'en', title: 'Chery_Tiggo_7' },
  'caoa-chery-tiggo-8-pro': { lang: 'en', title: 'Chery_Tiggo_8' },
  'byd-seal-u': { lang: 'en', title: 'BYD_Seal_U' },
  'honda-city-hatchback': { lang: 'en', title: 'Honda_City' },
  'vw-polo-track': { lang: 'en', title: 'Volkswagen_Polo' },
  'renault-captur': { lang: 'en', title: 'Renault_Captur' },
  'chevrolet-equinox': { lang: 'en', title: 'Chevrolet_Equinox' },
  'geely-ex2': { lang: 'en', title: 'Geely_EX2' },
  'gac-gs4': { lang: 'en', title: 'Trumpchi_GS4' },
  'kia-carnival': { lang: 'en', title: 'Kia_Carnival' },

  // ─── Clássicos & esportivos BR (expansão) ─────────────────────────────
  'vw-brasilia': { lang: 'pt', title: 'Volkswagen_Brasília' },
  'vw-parati-g3': { lang: 'pt', title: 'Volkswagen_Parati' },
  'chevrolet-kadett': { lang: 'pt', title: 'Chevrolet_Kadett' },
  'chevrolet-d20': { lang: 'pt', title: 'Chevrolet_D-20' },
  'ford-del-rey': { lang: 'pt', title: 'Ford_Del_Rey' },
  'fiat-tempra': { lang: 'pt', title: 'Fiat_Tempra' },
  'fiat-marea-weekend': { lang: 'pt', title: 'Fiat_Marea' },
  'chevrolet-vectra-b': { lang: 'pt', title: 'Chevrolet_Vectra' },
  'vw-golf-gti-mk8': { lang: 'en', title: 'Volkswagen_Golf_Mk8' },
  'ford-mustang-gt-s650': { lang: 'en', title: 'Ford_Mustang_(seventh_generation)' },
  'porsche-911-carrera-992': { lang: 'en', title: 'Porsche_911_(992)' },
  'chevrolet-omega': { lang: 'pt', title: 'Chevrolet_Omega' },
  'ford-corcel-ii': { lang: 'pt', title: 'Ford_Corcel' },
  'vw-gol-gti': { lang: 'pt', title: 'Volkswagen_Gol' },
  'alfa-romeo-2300': { lang: 'pt', title: 'Alfa_Romeo_2300' },

  // ─── Marco 200+: utilitários, premium e faltantes BR ─────────────────
  'fiat-fiorino': { lang: 'pt', title: 'Fiat_Fiorino' },
  'renault-master': { lang: 'en', title: 'Renault_Master' },
  'fiat-ducato': { lang: 'en', title: 'Fiat_Ducato' },
  'peugeot-expert': { lang: 'en', title: 'Peugeot_Expert' },
  'land-rover-defender-110': { lang: 'en', title: 'Land_Rover_Defender_(L663)' },
  'chevrolet-trailblazer': { lang: 'en', title: 'Chevrolet_TrailBlazer_(SUV)' },
  'land-rover-range-rover-evoque': { lang: 'en', title: 'Range_Rover_Evoque' },
  'mazda-cx-30': { lang: 'en', title: 'Mazda_CX-30' },
  'bmw-ix1': { lang: 'en', title: 'BMW_iX1' },
  'mercedes-eqa': { lang: 'en', title: 'Mercedes-Benz_EQA' },
  'porsche-macan': { lang: 'en', title: 'Porsche_Macan' },
  'toyota-camry': { lang: 'en', title: 'Toyota_Camry' },
}

/** Lookup helper for a catalog car id. */
export function getWikiPhotoRef(carId: string): WikiPhotoRef | undefined {
  return WIKI_PHOTO_MAP[carId]
}
