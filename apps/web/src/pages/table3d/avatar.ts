import type { Gender, SkinTone } from './assets3d.ts';

export type OutfitStyle = 'tuxedo' | 'double' | 'suit' | 'casual';
export type HairStyle =
  | 'none'
  | 'short1'
  | 'short2'
  | 'short3'
  | 'long'
  | 'bob'
  | 'ponytail'
  | 'braid'
  | 'afro';
export type BeardStyle = 'none' | 'scruffy' | 'full';
export type GlassesStyle = 'none' | 'shades' | 'optical' | 'round';
export type HeadwearStyle = 'none' | 'fedora' | 'cocked' | 'cap';

/** Saved profile format stays 100% compatible with every existing character. */
export interface Avatar3D {
  c: string;
  t: string;
  head: 'round' | 'cube' | 'cone';
  hat: 'none' | 'cap' | 'halo' | 'crown';
  fx: 'boom' | 'rocket' | 'sparks';
  gender?: Gender;
  skin?: SkinTone;
  outfit?: OutfitStyle;
  hair?: HairStyle;
  hairColor?: string;
  beard?: BeardStyle;
  glasses?: GlassesStyle;
  headwear?: HeadwearStyle;
}

export interface ResolvedHumanLook {
  gender: Gender;
  skin: SkinTone;
  outfit: OutfitStyle;
  suitColor: string;
  accentColor: string;
  hair: HairStyle;
  hairColor: string;
  beard: BeardStyle;
  glasses: GlassesStyle;
  headwear: HeadwearStyle;
  fx: Avatar3D['fx'];
}

export const DEFAULT_AVATAR: Avatar3D = {
  c: '#a78bfa',
  t: '#e879f9',
  head: 'round',
  hat: 'none',
  fx: 'boom',
};

export const HEADS: Avatar3D['head'][] = ['round', 'cube', 'cone'];
export const HATS: Avatar3D['hat'][] = ['none', 'cap', 'halo', 'crown'];
export const FX: Avatar3D['fx'][] = ['boom', 'rocket', 'sparks'];
export const GENDERS: Gender[] = ['male', 'female'];
export const SKIN_TONES: { value: SkinTone; name: string; swatch: string }[] = [
  { value: 'fair', name: 'Porcelain', swatch: '#eac5a8' },
  { value: 'bronze', name: 'Warm Bronze', swatch: '#d6a47b' },
  { value: 'asian', name: 'Golden Olive', swatch: '#dfb58c' },
  { value: 'tan', name: 'Caramel Tan', swatch: '#b57b52' },
  { value: 'deep', name: 'Rich Espresso', swatch: '#6d452f' },
];
export const OUTFITS: { value: OutfitStyle; name: string }[] = [
  { value: 'tuxedo', name: 'Black Tie' },
  { value: 'double', name: 'Saint Denis' },
  { value: 'suit', name: 'Tailored' },
  { value: 'casual', name: 'Vice Lounge' },
];
export const MALE_HAIRS: { value: HairStyle; name: string }[] = [
  { value: 'short1', name: 'Classic Part' },
  { value: 'short2', name: 'Slick Back' },
  { value: 'short3', name: 'Textured' },
  { value: 'long', name: 'Outlaw Long' },
  { value: 'afro', name: 'Curly' },
  { value: 'none', name: 'Clean Shaven' },
];
export const FEMALE_HAIRS: { value: HairStyle; name: string }[] = [
  { value: 'long', name: 'Flowing' },
  { value: 'bob', name: 'Noir Bob' },
  { value: 'ponytail', name: 'High Pony' },
  { value: 'braid', name: 'Braided' },
  { value: 'short1', name: 'Pixie' },
  { value: 'afro', name: 'Curls' },
];
const ALL_HAIRS: HairStyle[] = [
  'none',
  'short1',
  'short2',
  'short3',
  'long',
  'bob',
  'ponytail',
  'braid',
  'afro',
];
export const BEARDS: { value: BeardStyle; name: string }[] = [
  { value: 'none', name: 'Clean' },
  { value: 'scruffy', name: 'Stubble' },
  { value: 'full', name: 'Outlaw' },
];
export const GLASSES: { value: GlassesStyle; name: string }[] = [
  { value: 'none', name: 'None' },
  { value: 'shades', name: 'Poker Shades' },
  { value: 'optical', name: 'Gold Rim' },
  { value: 'round', name: 'Vintage Round' },
];
export const HEADWEAR: { value: HeadwearStyle; name: string }[] = [
  { value: 'none', name: 'None' },
  { value: 'fedora', name: 'Fedora' },
  { value: 'cocked', name: 'Gambler' },
  { value: 'cap', name: 'Parlor Cap' },
];

export const COLORS = [
  { value: '#1e242b', name: 'Obsidian' },
  { value: '#2f3742', name: 'Charcoal' },
  { value: '#1d2d44', name: 'Midnight' },
  { value: '#5c1f28', name: 'Burgundy' },
  { value: '#183a32', name: 'Emerald' },
  { value: '#4a3525', name: 'Mahogany' },
  { value: '#d9d1c3', name: 'Ivory' },
  { value: '#524b5c', name: 'Velvet Plum' },
];

export const HAIR_COLORS = [
  { value: '#181412', name: 'Jet Black' },
  { value: '#3b2618', name: 'Espresso' },
  { value: '#6b4226', name: 'Chestnut' },
  { value: '#8d4323', name: 'Auburn' },
  { value: '#c7a268', name: 'Honey Blonde' },
  { value: '#a5a7ad', name: 'Silver Fox' },
];

export const PRESETS: { name: string; cfg: Avatar3D }[] = [
  {
    name: 'Saint Denis',
    cfg: {
      ...DEFAULT_AVATAR,
      c: '#4a3525',
      t: '#d4af37',
      gender: 'male',
      skin: 'bronze',
      outfit: 'double',
      hair: 'short2',
      hairColor: '#3b2618',
      beard: 'scruffy',
      headwear: 'cocked',
      glasses: 'none',
      fx: 'boom',
    },
  },
  {
    name: 'Vice High Roller',
    cfg: {
      ...DEFAULT_AVATAR,
      c: '#d9d1c3',
      t: '#fb7185',
      gender: 'male',
      skin: 'tan',
      outfit: 'casual',
      hair: 'short1',
      hairColor: '#181412',
      beard: 'scruffy',
      headwear: 'none',
      glasses: 'shades',
      fx: 'sparks',
    },
  },
  {
    name: 'Monte Carlo',
    cfg: {
      ...DEFAULT_AVATAR,
      c: '#1e242b',
      t: '#fbbf24',
      gender: 'female',
      skin: 'bronze',
      outfit: 'tuxedo',
      hair: 'bob',
      hairColor: '#181412',
      beard: 'none',
      headwear: 'none',
      glasses: 'shades',
      fx: 'sparks',
    },
  },
  {
    name: 'Velvet Shark',
    cfg: {
      ...DEFAULT_AVATAR,
      c: '#5c1f28',
      t: '#fbbf24',
      gender: 'female',
      skin: 'tan',
      outfit: 'double',
      hair: 'long',
      hairColor: '#3b2618',
      beard: 'none',
      headwear: 'fedora',
      glasses: 'optical',
      fx: 'rocket',
    },
  },
];

// Curated distinct personas for legacy/bot profiles so every seat at the table feels real.
const BOT_PERSONAS: Omit<ResolvedHumanLook, 'fx'>[] = [
  {
    gender: 'male',
    skin: 'bronze',
    outfit: 'double',
    suitColor: '#252b34',
    accentColor: '#d4af37',
    hair: 'short2',
    hairColor: '#241812',
    beard: 'scruffy',
    glasses: 'none',
    headwear: 'fedora',
  },
  {
    gender: 'female',
    skin: 'tan',
    outfit: 'tuxedo',
    suitColor: '#5c1f28',
    accentColor: '#e5c17b',
    hair: 'long',
    hairColor: '#1a1412',
    beard: 'none',
    glasses: 'none',
    headwear: 'none',
  },
  {
    gender: 'male',
    skin: 'deep',
    outfit: 'tuxedo',
    suitColor: '#1d2d44',
    accentColor: '#cbd5e1',
    hair: 'afro',
    hairColor: '#161312',
    beard: 'scruffy',
    glasses: 'shades',
    headwear: 'none',
  },
  {
    gender: 'female',
    skin: 'fair',
    outfit: 'double',
    suitColor: '#183a32',
    accentColor: '#d4af37',
    hair: 'bob',
    hairColor: '#6b4226',
    beard: 'none',
    glasses: 'optical',
    headwear: 'none',
  },
  {
    gender: 'male',
    skin: 'asian',
    outfit: 'suit',
    suitColor: '#4a3525',
    accentColor: '#e2c58a',
    hair: 'short1',
    hairColor: '#1a1615',
    beard: 'none',
    glasses: 'round',
    headwear: 'cap',
  },
  {
    gender: 'male',
    skin: 'tan',
    outfit: 'casual',
    suitColor: '#d9d1c3',
    accentColor: '#fb7185',
    hair: 'short3',
    hairColor: '#2b1c14',
    beard: 'scruffy',
    glasses: 'shades',
    headwear: 'none',
  },
  {
    gender: 'female',
    skin: 'deep',
    outfit: 'suit',
    suitColor: '#524b5c',
    accentColor: '#f5d08a',
    hair: 'braid',
    hairColor: '#161312',
    beard: 'none',
    glasses: 'none',
    headwear: 'cocked',
  },
  {
    gender: 'male',
    skin: 'fair',
    outfit: 'double',
    suitColor: '#1e242b',
    accentColor: '#fbbf24',
    hair: 'long',
    hairColor: '#8d4323',
    beard: 'full',
    glasses: 'none',
    headwear: 'cocked',
  },
  {
    gender: 'female',
    skin: 'asian',
    outfit: 'casual',
    suitColor: '#2f3742',
    accentColor: '#e879f9',
    hair: 'ponytail',
    hairColor: '#181412',
    beard: 'none',
    glasses: 'none',
    headwear: 'none',
  },
];

function hashLegacy(cfg: Avatar3D, seed: number | string): number {
  const s = `${cfg.c}:${cfg.t}:${cfg.head}:${cfg.hat}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  if (typeof seed === 'number') {
    return Math.abs(h) + Math.abs(Math.trunc(seed));
  }
  for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Map pastel legacy robot suit colors into tailored casino fabric shades if user hasn't picked a realistic look yet. */
function tailorSuitColor(hex: string, fallback: string, explicitRealistic: boolean): string {
  if (explicitRealistic) return hex;
  const legacyDefaults = new Set([
    '#a78bfa',
    '#e879f9',
    '#60a5fa',
    '#34d399',
    '#fbbf24',
    '#fb7185',
    '#f8fafc',
    '#64748b',
  ]);
  if (legacyDefaults.has(hex.toLowerCase())) return fallback;
  return hex;
}

export function resolveHumanLook(cfg: Avatar3D, seed: number | string = 0): ResolvedHumanLook {
  const persona = BOT_PERSONAS[hashLegacy(cfg, seed) % BOT_PERSONAS.length]!;
  const explicitRealistic =
    cfg.gender !== undefined ||
    cfg.skin !== undefined ||
    cfg.outfit !== undefined ||
    cfg.hair !== undefined ||
    cfg.headwear !== undefined ||
    cfg.glasses !== undefined;

  const gender: Gender = cfg.gender ?? persona.gender;
  const validHairs = gender === 'male' ? MALE_HAIRS : FEMALE_HAIRS;
  const requestedHair = cfg.hair;
  const hair: HairStyle =
    requestedHair && (requestedHair === 'none' || validHairs.some((h) => h.value === requestedHair))
      ? requestedHair
      : validHairs.some((h) => h.value === persona.hair)
        ? persona.hair
        : validHairs[0]!.value;

  const legacyHeadwear: HeadwearStyle =
    cfg.hat === 'cap'
      ? 'cap'
      : cfg.hat === 'crown'
        ? 'cocked'
        : cfg.hat === 'halo'
          ? 'fedora'
          : persona.headwear;

  return {
    gender,
    skin: cfg.skin ?? persona.skin,
    outfit: cfg.outfit ?? persona.outfit,
    suitColor: tailorSuitColor(cfg.c, persona.suitColor, explicitRealistic),
    accentColor: cfg.t,
    hair,
    hairColor: cfg.hairColor ?? persona.hairColor,
    beard: gender === 'male' ? (cfg.beard ?? persona.beard) : 'none',
    glasses: cfg.glasses ?? persona.glasses,
    headwear: cfg.headwear ?? legacyHeadwear,
    fx: cfg.fx,
  };
}

export function parseAvatar(raw: string | null | undefined): Avatar3D {
  try {
    const v = JSON.parse(raw ?? '');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULT_AVATAR };
    const hex = (x: unknown, fallback: string) =>
      typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : fallback;
    const out: Avatar3D = {
      c: hex(v.c, DEFAULT_AVATAR.c),
      t: hex(v.t, DEFAULT_AVATAR.t),
      head: HEADS.includes(v.head) ? v.head : DEFAULT_AVATAR.head,
      hat: HATS.includes(v.hat) ? v.hat : DEFAULT_AVATAR.hat,
      fx: FX.includes(v.fx) ? v.fx : DEFAULT_AVATAR.fx,
    };
    if (GENDERS.includes(v.gender)) out.gender = v.gender;
    if (SKIN_TONES.some((s) => s.value === v.skin)) out.skin = v.skin;
    if (OUTFITS.some((o) => o.value === v.outfit)) out.outfit = v.outfit;
    if (ALL_HAIRS.includes(v.hair)) out.hair = v.hair;
    if (typeof v.hairColor === 'string' && /^#[0-9a-f]{6}$/i.test(v.hairColor)) {
      out.hairColor = v.hairColor;
    }
    if (BEARDS.some((b) => b.value === v.beard)) out.beard = v.beard;
    if (GLASSES.some((g) => g.value === v.glasses)) out.glasses = v.glasses;
    if (HEADWEAR.some((h) => h.value === v.headwear)) out.headwear = v.headwear;
    return out;
  } catch {
    return { ...DEFAULT_AVATAR };
  }
}
