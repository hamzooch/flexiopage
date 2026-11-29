/**
 * Seven niche-specific store themes — each a complete design system
 * (colors, fonts, radius, layout structure) so the storefront feels
 * coherent end-to-end. Unlike before, every theme now also carries a
 * `layout` block that drives a genuinely different page structure
 * (hero shape, product card style, grid density, navbar style) so the
 * themes don't just differ in color — they differ in *form*.
 *
 * Physical:  Volt · Atelier · Bloom
 * Digital:   Pulse · Sage · Studio · Lumen
 *
 * Each one is loosely modelled on a well-known Shopify theme family
 * (Ride, Publisher, Sense, Studio, Crave, Colorblock, Dawn).
 *
 * Backwards-compat: the old shape exposed `primaryColor` etc.; we keep
 * those keys aliased on the new theme object so existing callers don't break.
 */
import type { CSSProperties } from 'react';

export type ThemeNiche =
  | 'electronics'
  | 'fashion'
  | 'beauty'
  | 'general'
  // Digital niches
  | 'saas'        // software, SaaS, tools
  | 'coaching'    // courses, coaching, memberships
  | 'creators'    // creators, templates, portfolios
  | 'ebooks';     // ebooks, PDFs, digital downloads
export type ThemeStyle = 'editorial' | 'tech' | 'soft' | 'minimal' | 'glass';
export type StoreKind = 'physical' | 'digital';
export type ThemeRadius = 'none' | 'small' | 'medium' | 'large' | 'xl';
export type ThemeSpacing = 'tight' | 'normal' | 'relaxed';

// ── Structural layout variants — what makes each theme feel different ──
export type HeroLayout =
  | 'centered'    // type stack centered, badge + CTA
  | 'split'       // text left, visual panel right
  | 'editorial'   // big asymmetric serif headline, left-aligned
  | 'fullbleed'   // edge-to-edge color block, oversized type
  | 'minimal'     // stark, type-only, lots of whitespace
  | 'catalog'     // short shop strip + trust line, products start high
  | 'offer';      // one product in front, copy and proof beside it
export type ProductCardStyle =
  | 'classic'     // image, then padded text block below
  | 'editorial'   // flat image, serif name, no border
  | 'overlay'     // text overlaid on the image, dark gradient
  | 'minimal';    // tight, borderless, text hugs the image
export type NavStyle =
  | 'standard'    // logo left, links right
  | 'centered'    // logo centered, links split below/around
  | 'bold'        // chunky uppercase, thick divider
  | 'glass'       // frosted backdrop blur, pill links, premium feel
  | 'editorial';  // huge serif brand name, minimal links — magazine vibe
export type GridColumns = 2 | 3 | 4;
/** Variante visuelle du bloc témoignages. Driver de différenciation
 *  entre thèmes — chaque thème fixe la sienne. */
export type TestimonialsLayout =
  | 'grid'        // (défaut) grille 3 colonnes de cartes — neutre, conversion-safe
  | 'editorial'   // 1 grand quote par ligne, sérif géant, magazine
  | 'carousel'    // 1 témoignage mis en avant + petits avatars en bas, conversion-driven
  | 'wall';       // mur de mini-citations 1-2 lignes, dense
/** Variante visuelle du footer. */
export type FooterLayout =
  | 'full'        // (défaut) 3 colonnes brand + contact + links
  | 'minimal'     // 1 ligne plate, marque + liens inline + social
  | 'split'       // 2 colonnes + grand bloc newsletter à droite
  | 'bold';       // énorme nom de marque + tagline, contact compact

export interface ThemeLayout {
  hero: HeroLayout;
  productCard: ProductCardStyle;
  gridColumns: GridColumns;
  nav: NavStyle;
  /** Optionnel — fallback 'grid' si absent (rétro-compat). */
  testimonials?: TestimonialsLayout;
  /** Optionnel — fallback 'full' si absent. */
  footer?: FooterLayout;
}

export interface ThemeTokens {
  templateId: string;
  // ── Core colors (hex) ──
  primary: string;        // CTAs, brand
  primaryFg: string;      // text on primary
  accent: string;         // secondary accent / hover
  background: string;     // page bg
  surface: string;        // card bg
  surfaceMuted: string;   // section bg / subtle areas
  foreground: string;     // body text
  muted: string;          // secondary text
  border: string;         // borders
  // ── Decorative gradient (for hero blobs / CTA bars) ──
  gradientFrom: string;
  gradientTo: string;
  // ── Typography (CSS font stacks — safe fallbacks built in) ──
  fontHeading: string;
  fontBody: string;
  fontDisplaySize: 'compact' | 'large' | 'xlarge';
  // ── Layout ──
  borderRadius: ThemeRadius;
  spacing: ThemeSpacing;
  style: ThemeStyle;
  /** Structural layout variants — drives distinct page shapes per theme. */
  layout: ThemeLayout;
  // ── Visual extras applied by the storefront ──
  pattern: 'mesh' | 'grid' | 'noise' | 'none';
  shadow: 'sharp' | 'soft' | 'glow';
  // Hint for dark UI: when true, default text is light
  dark: boolean;
  // ── Legacy keys kept for backwards compatibility ──
  primaryColor: string;     // = primary
  secondaryColor: string;   // = muted
  backgroundColor: string;  // = background
  textColor: string;        // = foreground
}

export interface StoreThemeTemplate {
  id: string;
  name: string;
  tagline: string;          // 1-line subtitle for the picker card
  description: string;      // longer help text
  niche: ThemeNiche;
  /** Used by the wizard preview to label the niche. */
  nicheLabel: string;
  /**
   * Which store kinds this theme is offered for. Physical-product themes
   * (Volt/Atelier/Bloom) target retail; digital themes (Pulse/Sage/Studio/Lumen)
   * target courses, ebooks, SaaS, templates, etc.
   */
  forStoreTypes: StoreKind[];
  /**
   * Réservé au fondateur (email FOUNDER_EMAIL) — les autres vendeurs ne le
   * voient PAS dans le picker. Sert aux thèmes VIP / vitrines perso où le
   * design ne convient pas au marché grand public. Optionnel : par défaut,
   * un thème est visible pour tous.
   */
  restrictedToFounder?: boolean;
  theme: ThemeTokens;
}

function makeTheme(
  t: Omit<ThemeTokens, 'primaryColor' | 'secondaryColor' | 'backgroundColor' | 'textColor'>
): ThemeTokens {
  return {
    ...t,
    primaryColor: t.primary,
    secondaryColor: t.muted,
    backgroundColor: t.background,
    textColor: t.foreground,
  };
}

// ═════════════════════════════════════════════════════════════════════
// COLOR UTILITIES — used by deriveTheme so the simplified 3-color editor
// can regenerate a full, contrast-safe token set from just primary +
// accent + background.
// ═════════════════════════════════════════════════════════════════════

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string | undefined | null): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [0, 0, 0];
  const m = hex.replace('#', '').match(/^([0-9a-f]{6})$/i);
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

/** Linear blend between two hex colors. t=0 → a, t=1 → b. */
export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** WCAG relative luminance (0 = black, 1 = white). */
function relLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightColor(hex: string): boolean {
  return relLuminance(hex) > 0.42;
}

/** Pick black or white text for readable contrast on a given fill. */
export function contrastText(hex: string): string {
  return isLightColor(hex) ? '#0b0b0b' : '#ffffff';
}

/** WCAG contrast ratio between two hex colors. 1 = identical, 21 = black/white. */
export function contrastRatio(a: string, b: string): number {
  const l1 = relLuminance(a);
  const l2 = relLuminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Keep `fg` when it is already readable on `bg`. Otherwise return a near-black
 * or near-white that clears `min` (4.5 ≈ body text, 3 ≈ labels).
 */
export function ensureContrast(fg: string, bg: string, min = 4.5): string {
  const fill = bg || '#ffffff';
  const ink = fg || contrastText(fill);
  if (contrastRatio(ink, fill) >= min) return ink;
  return contrastText(fill) === '#ffffff'
    ? mixHex('#ffffff', fill, 0.06)
    : mixHex('#111111', fill, 0.04);
}

/** Quieter label color that still stays readable on `bg`. */
function mutedInk(text: string, bg: string): string {
  const softer = mixHex(text, bg, 0.34);
  if (contrastRatio(softer, bg) >= 3) return softer;
  return mixHex(text, bg, 0.18);
}

export interface CodFormColorInput {
  backgroundColor?: string;
  textColor?: string;
  mutedColor?: string;
  borderColor?: string;
}

/**
 * Colors painted ON the COD card. A custom form background (black card on a
 * light theme, cream card on a dark theme) must not keep the theme's text:
 * that is what made "Commander · Paiement à la livraison" disappear.
 * Seller overrides win. Everything else is chosen to clear contrast on `bg`.
 */
export function resolveCodFormInk(theme: ThemeTokens, config?: CodFormColorInput) {
  const bg = config?.backgroundColor || theme.surface;
  const text = config?.textColor || ensureContrast(theme.foreground, bg, 4.5);
  const muted = config?.mutedColor || (
    contrastRatio(theme.muted, bg) >= 3 ? theme.muted : mutedInk(text, bg)
  );
  const border = config?.borderColor || (
    contrastRatio(theme.border, bg) >= 1.35 ? theme.border : mixHex(text, bg, 0.72)
  );
  return { bg, text, muted, border };
}

/**
 * Regenerate a complete, contrast-safe theme from a base theme plus up to
 * three overridden colors. The base supplies fonts, radius, layout and
 * style; the three colors drive everything else (surfaces, text, borders,
 * gradient) so the simplified editor only ever needs 3 inputs.
 */
export function deriveTheme(
  base: ThemeTokens,
  overrides: { primary?: string; accent?: string; background?: string }
): ThemeTokens {
  const primary = (overrides.primary || base.primary).toLowerCase();
  const accent = (overrides.accent || base.accent).toLowerCase();
  const background = (overrides.background || base.background).toLowerCase();
  const dark = !isLightColor(background);

  const foreground = dark
    ? mixHex('#ffffff', background, 0.12)
    : mixHex('#0a0a0a', background, 0.06);
  const surface = dark ? mixHex(background, '#ffffff', 0.07) : '#ffffff';
  const surfaceMuted = dark
    ? mixHex(background, '#ffffff', 0.045)
    : mixHex(background, foreground, 0.05);
  const muted = mixHex(foreground, background, 0.42);
  const border = mixHex(foreground, background, dark ? 0.8 : 0.86);

  return makeTheme({
    ...base,
    primary,
    accent,
    background,
    primaryFg: contrastText(primary),
    foreground,
    surface,
    surfaceMuted,
    muted,
    border,
    gradientFrom: primary,
    gradientTo: accent,
    dark,
  });
}

// ─────────────────────────────────────────────────────────────────────
// 1. VOLT — Electronics  ·  Modern tech / arcade
// Carbon black with a refined volt-lime, fresher orange accent. The
// pattern is a soft grid that fades — less wireframe, more sci-fi.
// ─────────────────────────────────────────────────────────────────────
const volt: StoreThemeTemplate = {
  id: 'volt',
  name: 'Volt',
  tagline: 'Tech · gaming · audio',
  description:
    'Noir carbone, volt-lime électrique, accent orange flame. Typo géométrique géante, grilles techniques, cartes immersives en plein cadre. Pour smartphones, casques, gaming, audio premium.',
  niche: 'electronics',
  nicheLabel: 'Électronique',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'volt',
    primary: '#d4ff3a',          // refined volt — slightly less harsh
    primaryFg: '#0a0a0a',
    accent: '#ff5a1f',           // flame orange
    background: '#080808',       // carbon black
    surface: '#141414',
    surfaceMuted: '#0f0f0f',
    foreground: '#f5f5f5',
    muted: '#909090',
    border: '#262626',
    gradientFrom: '#d4ff3a',
    gradientTo: '#ff5a1f',
    fontHeading: '"Space Grotesk", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'none',
    spacing: 'normal',
    style: 'tech',
    layout: { hero: 'fullbleed', productCard: 'overlay', gridColumns: 3, nav: 'bold', testimonials: 'carousel', footer: 'bold' },
    pattern: 'grid',
    shadow: 'glow',
    dark: true,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 2. ATELIER — Fashion  ·  Shopify "Publisher"-inspired
// Warm paper, ink black, oversized Playfair serif, flat corners, an
// asymmetric editorial hero and borderless serif product cards in a
// roomy 2-column grid. Quiet luxury.
// ─────────────────────────────────────────────────────────────────────
const atelier: StoreThemeTemplate = {
  id: 'atelier',
  name: 'Atelier',
  tagline: 'Éditorial, élégant, intemporel',
  description:
    'Papier chaud, encre noire, sérif Playfair surdimensionné, lignes droites. Hero magazine, cartes sans bordure, grille 2 colonnes. Pour mode, maroquinerie.',
  niche: 'fashion',
  nicheLabel: 'Mode & vêtements',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'atelier',
    primary: '#181513',          // deep ink
    primaryFg: '#f7f3eb',
    accent: '#a98455',           // refined brass (warmer than antique)
    background: '#f4f0e7',       // warm cream paper
    surface: '#ffffff',
    surfaceMuted: '#ebe5d6',
    foreground: '#181513',
    muted: '#7a7269',
    border: '#dcd4c4',
    gradientFrom: '#a98455',
    gradientTo: '#181513',
    fontHeading: '"Playfair Display", "Cormorant Garamond", Georgia, serif',
    fontBody: '"Inter", "Helvetica Neue", system-ui, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'none',
    spacing: 'relaxed',
    style: 'editorial',
    layout: { hero: 'editorial', productCard: 'editorial', gridColumns: 2, nav: 'editorial', testimonials: 'editorial', footer: 'minimal' },
    pattern: 'none',
    shadow: 'sharp',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 3. BLOOM — Beauty & wellness  ·  Shopify "Sense"-inspired
// Blush cream, berry rose, very rounded geometry, soft mesh glows,
// centered hero, plump classic cards. Glossier-meets-Maghreb.
// ─────────────────────────────────────────────────────────────────────
const bloom: StoreThemeTemplate = {
  id: 'bloom',
  name: 'Bloom',
  tagline: 'Doux, pétale, premium',
  description:
    'Crème rosée, rose baie, formes très arrondies, halos doux. Hero centré, cartes rebondies. Pour cosmétiques, parfums, soin, bijoux.',
  niche: 'beauty',
  nicheLabel: 'Beauté & bien-être',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'bloom',
    primary: '#b8195e',          // refined berry — slightly deeper, more couture
    primaryFg: '#ffffff',
    accent: '#f4a3c4',           // petal pink, more muted
    background: '#fcf3f5',       // soft blush cream
    surface: '#ffffff',
    surfaceMuted: '#fae1ea',
    foreground: '#3a2030',
    muted: '#9c7e8a',
    border: '#f4cfdb',
    gradientFrom: '#f4a3c4',
    gradientTo: '#b8195e',
    fontHeading: '"DM Serif Display", "Outfit", "Inter", sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'xl',
    spacing: 'relaxed',
    style: 'soft',
    layout: { hero: 'centered', productCard: 'classic', gridColumns: 3, nav: 'glass', testimonials: 'wall', footer: 'split' },
    pattern: 'mesh',
    shadow: 'soft',
    dark: false,
  }),
};

// ═════════════════════════════════════════════════════════════════════
// DIGITAL THEMES — courses, ebooks, SaaS, templates, downloads
// ═════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────────────
// 4. PULSE — SaaS / software  ·  Shopify "Studio"-inspired (dark)
// Deep indigo-black, violet→cyan, geometric sans, medium radius, a
// split hero (copy left, visual panel right) and minimal product cards.
// ─────────────────────────────────────────────────────────────────────
const pulse: StoreThemeTemplate = {
  id: 'pulse',
  name: 'Pulse',
  tagline: 'SaaS · outils · tech',
  description:
    'Indigo nuit, dégradé violet-cyan, géométrique, hero scindé copy/visuel, cartes minimalistes. Pour logiciels, SaaS, plugins, abonnements.',
  niche: 'saas',
  nicheLabel: 'SaaS & outils',
  forStoreTypes: ['digital'],
  theme: makeTheme({
    templateId: 'pulse',
    primary: '#8b5cf6',          // contemporary violet (Vercel-ish)
    primaryFg: '#ffffff',
    accent: '#22d3ee',            // electric cyan
    background: '#0a0a1a',        // near-black indigo (cleaner than night blue)
    surface: '#14142a',
    surfaceMuted: '#0e0e22',
    foreground: '#ebeaf5',
    muted: '#8a87a8',
    border: '#252244',
    gradientFrom: '#8b5cf6',
    gradientTo: '#22d3ee',
    fontHeading: '"Space Grotesk", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'medium',
    spacing: 'normal',
    style: 'tech',
    layout: { hero: 'split', productCard: 'minimal', gridColumns: 3, nav: 'standard', testimonials: 'carousel', footer: 'bold' },
    pattern: 'mesh',
    shadow: 'glow',
    dark: true,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 5. SAGE — coaching / courses  ·  Shopify "Crave"-inspired
// Warm oat background, terracotta + sage green, DM Serif headlines,
// large soft radius, split hero, generous classic cards in a 2-col grid.
// ─────────────────────────────────────────────────────────────────────
const sage: StoreThemeTemplate = {
  id: 'sage',
  name: 'Sage',
  tagline: 'Coaching · cours · communauté',
  description:
    'Avoine chaud, terracotta & vert sauge, sérif DM, formes douces. Hero scindé, grandes cartes en grille 2 colonnes. Pour formations, coaching, communautés.',
  niche: 'coaching',
  nicheLabel: 'Coaching & cours',
  forStoreTypes: ['digital'],
  theme: makeTheme({
    templateId: 'sage',
    primary: '#b5532f',            // refined terracotta
    primaryFg: '#fdf7f0',
    accent: '#637a5c',             // muted sage
    background: '#f5f0e4',         // softer oat
    surface: '#ffffff',
    surfaceMuted: '#ece5d4',
    foreground: '#2c2820',
    muted: '#7a7363',
    border: '#dbd3bf',
    gradientFrom: '#b5532f',
    gradientTo: '#637a5c',
    fontHeading: '"DM Serif Display", "Cormorant Garamond", Georgia, serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'large',
    spacing: 'relaxed',
    style: 'soft',
    layout: { hero: 'centered', productCard: 'classic', gridColumns: 2, nav: 'standard', testimonials: 'grid', footer: 'split' },
    pattern: 'none',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 6. STUDIO — creators / templates  ·  Shopify "Colorblock"-inspired
// Stark white, ink black + one electric accent, heavy Inter, zero radius,
// a minimal type-driven hero and a dense, borderless 4-column grid.
// ─────────────────────────────────────────────────────────────────────
const studio: StoreThemeTemplate = {
  id: 'studio',
  name: 'Studio',
  tagline: 'Créateurs · templates · portfolio',
  description:
    'Blanc cru, encre noire, un seul accent électrique, Inter gras, zéro arrondi. Hero typographique, grille dense 4 colonnes sans bordure. Pour templates, presets, packs.',
  niche: 'creators',
  nicheLabel: 'Créateurs',
  forStoreTypes: ['digital'],
  theme: makeTheme({
    templateId: 'studio',
    primary: '#0a0a0a',           // pure ink
    primaryFg: '#ffffff',
    accent: '#3d5afe',            // electric cobalt
    background: '#ffffff',
    surface: '#ffffff',
    surfaceMuted: '#f5f5f5',
    foreground: '#0a0a0a',
    muted: '#737373',
    border: '#e5e5e5',
    gradientFrom: '#0a0a0a',
    gradientTo: '#3d5afe',
    fontHeading: '"Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'none',
    spacing: 'normal',
    style: 'minimal',
    layout: { hero: 'minimal', productCard: 'minimal', gridColumns: 4, nav: 'bold', testimonials: 'wall', footer: 'minimal' },
    pattern: 'none',
    shadow: 'sharp',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 7. LUMEN — ebooks / downloads  ·  Shopify "Dawn"-inspired
// Clean white, indigo, amber accent, Outfit, large rounded radius,
// centered hero, classic cards in a comfortable 3-col grid. The calm,
// trustworthy baseline.
// ─────────────────────────────────────────────────────────────────────
const lumen: StoreThemeTemplate = {
  id: 'lumen',
  name: 'Lumen',
  tagline: 'Ebooks · PDF · téléchargements',
  description:
    'Blanc lumineux, indigo profond, accent ambre, Outfit, coins arrondis. Hero centré, cartes classiques en grille 3 colonnes. Pour ebooks, guides PDF, packs.',
  niche: 'ebooks',
  nicheLabel: 'Ebooks & téléchargements',
  forStoreTypes: ['digital'],
  theme: makeTheme({
    templateId: 'lumen',
    primary: '#4338ca',            // deeper indigo, more premium
    primaryFg: '#ffffff',
    accent: '#f59e0b',             // amber gold
    background: '#fbfbfd',         // very soft off-white (less harsh than pure white)
    surface: '#ffffff',
    surfaceMuted: '#eef0fa',
    foreground: '#0f1530',
    muted: '#5b6184',
    border: '#e1e3f2',
    gradientFrom: '#4338ca',
    gradientTo: '#f59e0b',
    fontHeading: '"Outfit", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'large',
    spacing: 'relaxed',
    style: 'glass',
    layout: { hero: 'centered', productCard: 'classic', gridColumns: 3, nav: 'standard', testimonials: 'editorial', footer: 'full' },
    pattern: 'mesh',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 8. NOVA — Premium retail · D2C
// Inspired by Allbirds / Aesop / Shopify "Sense Pro". Bone-white canvas,
// charcoal ink, deep forest-emerald primary, champagne accent. Inter
// Display headlines, medium radius, calm centered hero, classic plump
// cards in a roomy 3-col grid. The "polished modern D2C" baseline that
// works for anything you'd put on a clean product photograph.
// ─────────────────────────────────────────────────────────────────────
const nova: StoreThemeTemplate = {
  id: 'nova',
  name: 'Nova',
  tagline: 'Premium D2C · épuré · contemporain',
  description:
    'Toile blanc-os, encre charbon, vert forêt profond, accent champagne. Hero photo à droite, navigation simple, cartes nettes. Pour un produit premium photographié sur fond clair.',
  niche: 'general',
  nicheLabel: 'Premium retail',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'nova',
    primary: '#1a4d3a',          // deep forest emerald — Aesop-ish
    primaryFg: '#fafaf7',
    accent: '#c9a76a',           // champagne gold
    background: '#fafaf7',       // bone / warm off-white
    surface: '#ffffff',
    surfaceMuted: '#f0eee6',
    foreground: '#1b1b1a',       // near-black ink
    muted: '#6e6c66',
    border: '#e3e0d7',
    gradientFrom: '#1a4d3a',
    gradientTo: '#c9a76a',
    fontHeading: '"Inter Display", "Inter", "Helvetica Neue", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'medium',
    spacing: 'relaxed',
    style: 'minimal',
    layout: { hero: 'split', productCard: 'classic', gridColumns: 3, nav: 'standard', testimonials: 'grid', footer: 'full' },
    pattern: 'none',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 9. PRISM — Modern marketplace · gen-Z dark
// Inspired by Linear / Vercel / YouCan Pro dark themes. Slate-near-black
// canvas, magenta→indigo gradient, cyan accent, geometric sans, large
// radius for that "pillowy modern app" feel. Split hero, overlay product
// cards over moody photography, bold uppercase nav. Versatile — works
// for both physical (streetwear, tech, lifestyle) and digital products.
// ─────────────────────────────────────────────────────────────────────
const prism: StoreThemeTemplate = {
  id: 'prism',
  name: 'Prism',
  tagline: 'Marketplace moderne · gen-Z · sombre',
  description:
    'Canvas charbon, dégradé magenta-indigo, accent cyan, sans-serif géométrique, formes très arrondies. Hero scindé, cartes overlay sur photos sombres, nav uppercase. Pour streetwear, tech, lifestyle, produits digitaux modernes.',
  niche: 'general',
  nicheLabel: 'Marketplace moderne',
  forStoreTypes: ['physical', 'digital'],
  theme: makeTheme({
    templateId: 'prism',
    primary: '#e879f9',          // vivid magenta (Linear-ish)
    primaryFg: '#0a0a0f',
    accent: '#22d3ee',           // electric cyan
    background: '#0a0a0f',       // near-black with a hint of blue
    surface: '#15151f',
    surfaceMuted: '#0e0e16',
    foreground: '#ededf2',
    muted: '#9ca0b3',
    border: '#252535',
    gradientFrom: '#e879f9',
    gradientTo: '#6366f1',       // indigo end of the prism
    fontHeading: '"Geist", "Inter Display", "Inter", system-ui, sans-serif',
    fontBody: '"Geist", "Inter", system-ui, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'large',
    spacing: 'normal',
    style: 'glass',
    layout: { hero: 'split', productCard: 'overlay', gridColumns: 3, nav: 'bold', testimonials: 'carousel', footer: 'bold' },
    pattern: 'mesh',
    shadow: 'glow',
    dark: true,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 10. CARTHAGO — Brand-builder premium · Méditerranée · COD-friendly
// Marine de minuit (mer punique de nuit) + or de Carthage + sable
// limestone tunisien. Cormorant Garamond pour des titres éditoriaux qui
// posent la marque comme un éditorial mode, Inter pour le copy/UX. Hero
// scindé narratif (image lifestyle d'un côté, manifeste de marque de
// l'autre), cartes classiques généreuses, nav centrée brand-first.
// Pensé pour le COD-heavy Maghreb : sur un marché cash-à-livraison, la
// confiance se joue dès la home — d'où le ton premium, la respiration
// éditoriale et l'absence totale de pattern (rien ne distrait du brand).
// Idéal pour mode, déco, beauté, lifestyle, alimentaire premium.
// ─────────────────────────────────────────────────────────────────────
const carthago: StoreThemeTemplate = {
  id: 'carthago',
  name: 'Carthago',
  tagline: 'Brand-first · Méditerranée · luxe contemporain',
  description:
    'Marine de minuit, or de Carthage, sable limestone. Cormorant Garamond éditorial sur Inter moderne. Hero narratif scindé, cartes classiques généreuses, grille 3 colonnes, navigation brand-first. Pensé pour construire une vraie identité de marque sur un marché cash-à-livraison où la confiance se joue dès la home. Mode, déco, beauté, lifestyle, alimentaire premium.',
  niche: 'general',
  nicheLabel: 'Branding premium',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'carthago',
    primary: '#0f2540',          // marine de minuit méditerranéen
    primaryFg: '#f7f0e2',        // sable sur marine
    accent: '#c79a3c',           // or punique
    background: '#f7f0e2',       // limestone tunisien chaud
    surface: '#ffffff',
    surfaceMuted: '#efe6d2',
    foreground: '#1a1a26',       // encre avec un soupçon de minuit
    muted: '#6b6657',
    border: '#dbd0b5',
    gradientFrom: '#0f2540',
    gradientTo: '#c79a3c',
    fontHeading: '"Cormorant Garamond", "Playfair Display", Georgia, serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'medium',
    spacing: 'relaxed',
    style: 'editorial',
    layout: { hero: 'split', productCard: 'classic', gridColumns: 3, nav: 'glass', testimonials: 'editorial', footer: 'full' },
    pattern: 'none',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// MAISON — marque minimaliste premium (noir / blanc / beige), façon
// Shopify Dawn/Studio. Hero plein cadre + toutes les sections recommandées.
// ─────────────────────────────────────────────────────────────────────
const maison: StoreThemeTemplate = {
  id: 'maison',
  name: 'Maison',
  tagline: 'Marque minimaliste · noir & beige · premium',
  description:
    'Noir encre, blanc cassé, beige sable. Playfair Display éditorial sur Inter. Hero plein cadre oversized, cartes éditoriales sans bordure, navigation nom-de-marque, témoignages magazine, footer signature. Beaucoup de blanc, coins nets — l’esthétique « brand » façon Shopify Dawn/Studio. Idéal mode, lifestyle, déco, beauté et marques premium.',
  niche: 'general',
  nicheLabel: 'Marque premium',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'maison',
    primary: '#141414',          // noir encre
    primaryFg: '#ffffff',
    accent: '#a18a68',           // beige doré sobre
    background: '#faf8f4',       // blanc cassé chaud (papier)
    surface: '#ffffff',
    surfaceMuted: '#f1ede4',     // sable clair
    foreground: '#1a1a1a',
    muted: '#7c766b',
    border: '#e7e1d6',
    gradientFrom: '#141414',
    gradientTo: '#a18a68',
    fontHeading: '"Playfair Display", "Cormorant Garamond", Georgia, serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'none',        // coins nets, minimal premium
    spacing: 'relaxed',          // beaucoup de blanc
    style: 'editorial',
    // hero 'fullbleed' → toutes les sections (hero/slider/products/testimonials) recommandées.
    layout: { hero: 'fullbleed', productCard: 'editorial', gridColumns: 3, nav: 'bold', testimonials: 'editorial', footer: 'bold' },
    pattern: 'none',
    shadow: 'sharp',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 6. FORGE — Athleisure / Fitness & Sportswear (Gymshark-inspired)
// Anthracite dark, cyan→lime neon gradient, geometric sans, ultra-modern.
// Fullbleed hero with overlay, 4-column grid, overlay product cards,
// glass nav, carousel testimonials. Premium athletic aesthetic.
// ─────────────────────────────────────────────────────────────────────
const forge: StoreThemeTemplate = {
  id: 'forge',
  name: 'Forge',
  tagline: 'Athleisure · sportswear · premium',
  description:
    'Anthracite noir, gradient cyan→lime neon, géométrique sans-serif gras. Hero plein cadre, grille 4 colonnes dense, cartes overlay immersives, nav glass premium. Pour vêtements de sport, athleisure, fitness, marques de luxe sportif.',
  niche: 'fashion',
  nicheLabel: 'Mode & vêtements',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'forge',
    primary: '#00d9ff',            // cyan neon — modern, tech-forward
    primaryFg: '#0a0a0a',
    accent: '#00ff7f',             // lime neon — complementary, energetic
    background: '#0f0f0f',         // deep anthracite
    surface: '#1a1a1a',
    surfaceMuted: '#131313',
    foreground: '#f0f0f0',
    muted: '#8a8a8a',
    border: '#2a2a2a',
    gradientFrom: '#00d9ff',
    gradientTo: '#00ff7f',
    fontHeading: '"Space Grotesk", "Outfit", "Inter", sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'small',         // subtle radius, modern sharp feel
    spacing: 'normal',
    style: 'tech',                 // tech-forward aesthetic
    layout: {
      hero: 'fullbleed',           // bold, edge-to-edge
      productCard: 'overlay',      // text over image, premium feel
      gridColumns: 4,              // dense, athletic intensity
      nav: 'glass',                // frosted backdrop, modern
      testimonials: 'carousel',    // conversion-focused
      footer: 'split',             // newsletter focus
    },
    pattern: 'grid',               // tech grid pattern
    shadow: 'glow',                // neon-like highlights
    dark: true,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 7. PRIMA — Atelier premium d'impression 3D / additive manufacturing.
// Refonte via UI/UX Pro Max (Luxury Minimalist pairing) : Bodoni Moda
// haute-contraste sur Jost géométrique, espresso profond + terracotta
// (signature filament fondu) sur crème boutique. Hero éditorial asymétrique,
// cartes éditoriales, grille 2-colonnes pour un effet "spotlight-per-piece",
// nav centrée (marque au-dessus des liens), mur de mini-témoignages artisan,
// footer split avec bloc newsletter. Zéro pattern — le contraste sérif suffit.
// Cible : ateliers d'impression 3D, prototypage boutique, objets sur-mesure,
// marques maker premium branded.
// ─────────────────────────────────────────────────────────────────────
const prima: StoreThemeTemplate = {
  id: 'prima',
  name: 'Prima',
  tagline: 'Impression 3D · atelier premium · branding',
  description:
    "Espresso profond + terracotta filament sur crème boutique. Bodoni Moda haute-contraste sur Jost géométrique. Hero éditorial asymétrique, grille 2 colonnes spotlight, cartes éditoriales sans bordure, nav marque centrée, mur de mini-témoignages artisan, footer split newsletter. Pour ateliers d'impression 3D, prototypage boutique et marques maker premium qui veulent une vitrine brand.",
  niche: 'electronics',
  nicheLabel: 'Impression 3D & atelier',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'prima',
    primary: '#2b1e15',            // espresso profond (plus chaud que noir)
    primaryFg: '#f7f2ea',
    accent: '#c8611d',             // terracotta filament — signature 3D
    background: '#f7f2ea',         // crème boutique, papier chaud
    surface: '#ffffff',
    surfaceMuted: '#efe8dc',       // sable
    foreground: '#1a120c',
    muted: '#6b5f52',
    border: '#e2d9c9',
    gradientFrom: '#c8611d',
    gradientTo: '#e79b53',         // amber sunset — halo de chauffe filament
    fontHeading: '"Bodoni Moda", "Playfair Display", Georgia, serif',
    fontBody: '"Jost", "Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'none',          // éditorial, précision usinée
    spacing: 'relaxed',
    style: 'editorial',
    layout: {
      hero: 'minimal',
      productCard: 'minimal',
      gridColumns: 2,
      nav: 'centered',
      testimonials: 'wall',
      footer: 'split',
    },
    pattern: 'none',               // le contraste Bodoni porte le visuel
    shadow: 'sharp',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 8. AURUM — Bijoux fins, horlogerie, joaillerie. UI/UX Pro Max pairing
// "Luxury Serif" (Cormorant + Montserrat) sur palette jet + ivoire + or
// champagne. Hero centré lookbook (une pièce héroïsée), grille 4 colonnes
// dense (catalogue de pièces précieuses), cartes minimales tight (le bijou
// prend la lumière), nav centrée héritage-maison, carrousel de citations
// presse/célébrités, footer minimal (retenue). Style 'minimal' + shadow
// 'soft' pour l'effet éclat gemme. Coins nets, ivoire chaud.
// ─────────────────────────────────────────────────────────────────────
const aurum: StoreThemeTemplate = {
  id: 'aurum',
  name: 'Aurum',
  tagline: 'Bijoux & horlogerie · joaillerie de luxe',
  description:
    "Jet + ivoire + or champagne. Cormorant élégant sur Montserrat géométrique. Hero centré lookbook, catalogue 4 colonnes dense, cartes minimales tight qui laissent respirer la pièce, nav centrée héritage-maison, carrousel presse, footer minimal. Style minimal, coins nets, éclat gemme (shadow soft). Pour joaillerie, horlogerie, orfèvrerie et marques haute-luxe.",
  niche: 'fashion',
  nicheLabel: 'Bijoux & horlogerie',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'aurum',
    primary: '#0a0908',            // jet — noir de gemme
    primaryFg: '#f7f3e9',
    accent: '#c9a15b',             // or champagne — signature luxe
    background: '#f7f3e9',         // ivoire chaud
    surface: '#ffffff',
    surfaceMuted: '#efeae0',
    foreground: '#0a0908',
    muted: '#7c7365',
    border: '#e5dfd3',
    gradientFrom: '#c9a15b',
    gradientTo: '#e6c988',         // dégradé or vers pale gold
    fontHeading: '"Cormorant", "Cormorant Garamond", Georgia, serif',
    fontBody: '"Montserrat", "Inter", system-ui, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'none',          // pierre taillée, chiseled
    spacing: 'relaxed',
    style: 'minimal',
    layout: {
      hero: 'minimal',
      productCard: 'minimal',
      gridColumns: 4,
      nav: 'centered',
      testimonials: 'carousel',
      footer: 'minimal',
    },
    pattern: 'none',
    shadow: 'soft',                // éclat gemme diffus
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// 9. VINUM — Vins, spiritueux, domaines viticoles. Palette bordeaux
// profond + crème parchemin + laiton cognac. Cinzel (capitales gravées
// façon étiquette bouteille) sur Josefin Sans (pairing "Real Estate
// Luxury" — élégance restraint). Hero fullbleed cellier immersif, cartes
// overlay (bouteille + titre en surimpression), grille 3 colonnes, nav
// bold (typo uppercase, signage cave), pattern noise pour la texture
// papier vieilli, footer full avec newsletter allocations/millésimes.
// ─────────────────────────────────────────────────────────────────────
const vinum: StoreThemeTemplate = {
  id: 'vinum',
  name: 'Vinum',
  tagline: 'Vins · spiritueux · domaines viticoles',
  description:
    "Bordeaux profond + crème parchemin + laiton cognac. Cinzel capitales gravées (façon étiquette bouteille) sur Josefin Sans. Hero fullbleed cellier immersif, cartes overlay bouteille, grille 3, nav bold uppercase (signage cave), pattern noise texture papier vieilli, footer full avec newsletter allocations. Pour domaines viticoles, cavistes, spiritueux artisanaux et boutiques premium de vins.",
  niche: 'general',
  nicheLabel: 'Vins & spiritueux',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'vinum',
    primary: '#5a1a2b',            // bordeaux profond
    primaryFg: '#faf4e6',
    accent: '#b8894b',             // laiton cognac — étiquette dorée
    background: '#faf4e6',         // crème parchemin
    surface: '#ffffff',
    surfaceMuted: '#f2e9d4',       // parchemin plus soutenu
    foreground: '#2a1116',         // très sombre burgundy (lisible)
    muted: '#7a6a5a',
    border: '#e8dec6',
    gradientFrom: '#5a1a2b',
    gradientTo: '#b8894b',         // bordeaux vers cognac
    fontHeading: '"Cinzel", "Trajan Pro", "Cormorant Garamond", serif',
    fontBody: '"Josefin Sans", "Jost", system-ui, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'small',
    spacing: 'normal',
    style: 'editorial',
    layout: {
      hero: 'fullbleed',
      productCard: 'classic',
      gridColumns: 3,
      nav: 'centered',
      testimonials: 'grid',
      footer: 'full',              // newsletter allocations + contact tastings
    },
    pattern: 'noise',              // texture papier vieilli
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// COMPTOIR — catalogue qui convertit. Inspiré de Shopify Dawn et
// Warehouse : le rayon commence tout de suite, un seul bouton, une ligne
// de confiance, quatre colonnes pour montrer plus de produits au-dessus
// du pli. Blanc, cobalt, typo Outfit. Pour les boutiques à plusieurs
// références (mode, déco, alimentaire, généraliste).
// ─────────────────────────────────────────────────────────────────────
const comptoir: StoreThemeTemplate = {
  id: 'comptoir',
  name: 'Comptoir',
  tagline: 'Catalogue dense · bouton clair · vente rapide',
  description:
    'Toile blanche, bouton cobalt, titres Outfit. Bandeau court avec ligne de confiance, puis le catalogue en quatre colonnes. Le visiteur voit les prix sans scroller un hero. Pour les boutiques qui ont plusieurs produits à montrer.',
  niche: 'general',
  nicheLabel: 'Catalogue',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'comptoir',
    primary: '#1d4ed8',
    primaryFg: '#ffffff',
    accent: '#f59e0b',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceMuted: '#f3f5f8',
    foreground: '#0f172a',
    muted: '#64748b',
    border: '#e2e8f0',
    gradientFrom: '#1d4ed8',
    gradientTo: '#38bdf8',
    fontHeading: '"Outfit", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'compact',
    borderRadius: 'small',
    spacing: 'normal',
    style: 'minimal',
    layout: {
      hero: 'catalog',
      productCard: 'classic',
      gridColumns: 4,
      nav: 'standard',
      testimonials: 'carousel',
      footer: 'full',
    },
    pattern: 'none',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// HALLE — une offre, une photo, une décision. Inspiré des pages produit
// Impulse / landing COD : le produit phare occupe la moitié de l'écran,
// le bouton est corail, trois preuves courtes sous le titre, puis une
// grille de deux grandes cartes. Pour les boutiques qui vendent peu de
// références et doivent faire choisir vite.
// ─────────────────────────────────────────────────────────────────────
const halle: StoreThemeTemplate = {
  id: 'halle',
  name: 'Halle',
  tagline: 'Offre phare · grande photo · preuve sociale',
  description:
    'Pierre claire, bouton corail, titres Manrope. Le premier produit est cadré à côté de l’offre, avec paiement à la livraison, livraison et service client sous le bouton. Grille deux colonnes, cartes classiques, avis en mur. Pour une boutique qui mise sur quelques produits.',
  niche: 'general',
  nicheLabel: 'Offre',
  forStoreTypes: ['physical'],
  theme: makeTheme({
    templateId: 'halle',
    primary: '#e11d48',
    primaryFg: '#ffffff',
    accent: '#0f766e',
    background: '#f6f7f4',
    surface: '#ffffff',
    surfaceMuted: '#eef1ea',
    foreground: '#142018',
    muted: '#5c6b63',
    border: '#dde3dc',
    gradientFrom: '#e11d48',
    gradientTo: '#0f766e',
    fontHeading: '"Manrope", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'medium',
    spacing: 'normal',
    style: 'soft',
    layout: {
      hero: 'offer',
      productCard: 'classic',
      gridColumns: 2,
      nav: 'bold',
      testimonials: 'wall',
      footer: 'split',
    },
    pattern: 'none',
    shadow: 'soft',
    dark: false,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// AFRO3DPROD — Founder-only VIP theme.
// Ultra-dark base (#050510) + accent violet néon (#a855f7) et cyan
// glaçon (#22d3ee). Aesthetic tech / high-end : gros hero fullbleed
// glow, cartes overlay premium, nav glass, testimonials carousel, footer
// bold. Le storefront override rend une LANDING au lieu du showcase
// section-based standard (voir /store/[slug]/page.tsx). Réservé au
// fondateur — n'apparaît pas dans le picker pour les autres vendeurs.
// ─────────────────────────────────────────────────────────────────────
const afro3dprod: StoreThemeTemplate = {
  id: 'afro3dprod',
  name: 'Afro3DProd',
  tagline: 'VIP · dark premium · néon',
  description:
    "Thème vitrine réservé au fondateur. Fond ultra-sombre, accents violet/cyan néon, hero massif glow, cartes overlay, nav glass. Rend une landing page (Hero → Shop → Features → Testimonials → CTA → Footer) au lieu du showcase standard. Non disponible dans le picker public.",
  niche: 'general',
  nicheLabel: 'Vitrine premium',
  forStoreTypes: ['physical', 'digital'],
  restrictedToFounder: true,
  theme: makeTheme({
    templateId: 'afro3dprod',
    primary: '#a855f7',            // violet néon — CTAs et accents forts
    primaryFg: '#ffffff',
    accent: '#22d3ee',             // cyan glace — hover / accents secondaires
    background: '#050510',         // near-black avec teinte bleutée
    surface: '#0d0d1a',
    surfaceMuted: '#0a0a15',
    foreground: '#f5f5fa',
    muted: '#8b8ba7',
    border: '#1f1f33',
    gradientFrom: '#a855f7',
    gradientTo: '#22d3ee',
    fontHeading: '"Space Grotesk", "Outfit", "Inter", sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'xlarge',
    borderRadius: 'medium',
    spacing: 'normal',
    style: 'glass',
    layout: {
      hero: 'fullbleed',
      productCard: 'overlay',
      gridColumns: 3,
      nav: 'glass',
      testimonials: 'carousel',
      footer: 'bold',
    },
    pattern: 'grid',               // grille tech en trame de fond
    shadow: 'glow',                // néons partout
    dark: true,
  }),
};

// ─────────────────────────────────────────────────────────────────────
// PULSE LIVE — Universal · Direct-response, conversion-first
// Hero cinétique avec rotating headline, live trust bar, sticky CTA
// mobile, comparatif Nous vs Eux, countdown doux, garantie ribbon.
// Pensé mobile-first pour les vendeurs qui lancent du trafic Meta/TikTok
// et veulent une page qui convertit — pas juste qui "fait beau".
// Palette : off-white chaud #FAFAF7 / indigo électrique #5B3DF5 /
// lime punch #C8FF2E sur noir profond #0B0B0F. Un seul thème dans tout
// le catalogue à avoir ce traitement "landing produit DTC".
// ─────────────────────────────────────────────────────────────────────
const pulseLive: StoreThemeTemplate = {
  id: 'pulse-live',
  name: 'Pulse Live',
  tagline: 'Conversion-first · direct response · DTC viral',
  description:
    'Thème pensé pour la conversion : hero cinétique, bandeau de preuve sociale en direct, sticky CTA mobile, comparatif animé, compte à rebours doux. Palette off-white + indigo électrique + lime punch. Pour les vendeurs qui lancent du trafic payant Meta/TikTok et veulent une page qui transforme — pas juste qui fait beau. Gadgets, cosméto, accessoires, infoproduits.',
  niche: 'general',
  nicheLabel: 'Universel — Direct Response',
  forStoreTypes: ['physical', 'digital'],
  theme: makeTheme({
    templateId: 'pulse-live',
    primary: '#5b3df5',            // indigo électrique — CTAs, accents forts
    primaryFg: '#ffffff',
    accent: '#c8ff2e',             // lime punch — micro-accents, countdowns
    background: '#fafaf7',         // off-white chaud, pas gris froid
    surface: '#ffffff',
    surfaceMuted: '#f4f3ee',
    foreground: '#0b0b0f',         // noir profond mais pas pur
    muted: '#6b6b75',
    border: '#e6e4dd',
    gradientFrom: '#5b3df5',
    gradientTo: '#8b6fff',         // halo indigo doux pour les glows
    fontHeading: '"Inter Tight", "Satoshi", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplaySize: 'large',
    borderRadius: 'large',
    spacing: 'normal',
    style: 'tech',
    layout: {
      hero: 'split',
      productCard: 'classic',
      gridColumns: 3,
      nav: 'standard',
      testimonials: 'carousel',
      footer: 'split',
    },
    pattern: 'noise',              // trame subtile — pas de grille tech
    shadow: 'glow',                // halo indigo sur CTA et cards
    dark: false,
  }),
};

export const STORE_THEME_TEMPLATES: StoreThemeTemplate[] = [
  // Physical stores
  comptoir, halle, maison, nova, carthago, volt, atelier, bloom, forge, prima, aurum, vinum,
  // Digital stores
  pulse, sage, studio, lumen,
  // Universal / multi-type
  prism, pulseLive,
  // Founder-only VIP (filtré côté picker)
  afro3dprod,
];

/**
 * Filter themes by store type. Physical stores see only physical-product
 * themes, digital stores see only digital-product themes.
 *
 * `opts.founder = true` inclut aussi les thèmes marqués `restrictedToFounder`
 * (VIP réservés à toi). Par défaut ils sont exclus du picker public.
 */
export function themesForStoreType(
  kind: StoreKind,
  opts?: { founder?: boolean },
): StoreThemeTemplate[] {
  const founder = opts?.founder === true;
  return STORE_THEME_TEMPLATES.filter(
    (t) => t.forStoreTypes.includes(kind) && (founder || !t.restrictedToFounder),
  );
}

export function getThemeById(id: string): StoreThemeTemplate | undefined {
  return STORE_THEME_TEMPLATES.find((t) => t.id === id);
}

/**
 * Normalize a stored theme object. Stores saved before the `layout` block
 * existed (or fully custom palettes) won't carry it — fall back to the
 * matching template's layout, or Lumen's as a safe default.
 */
export function withLayoutFallback(theme: ThemeTokens): ThemeTokens {
  if (theme.layout && theme.layout.hero) return theme;
  const base = getThemeById(theme.templateId)?.theme || lumen.theme;
  return { ...theme, layout: base.layout };
}

/**
 * Resolve the theme for a store, in this order:
 *   1. Fully customized palette (has primary/background/foreground) → used verbatim
 *      with layout backfilled from the matching template.
 *   2. Named template referenced by `templateId` → template's canonical theme.
 *   3. Safe fallback → first template in the registry.
 *
 * Shared by the storefront layout (so cart / wishlist / checkout inherit the
 * theme automatically) and every page-level renderer. Accepts a loose store
 * shape so the layout can call it without importing the page's full StoreDoc.
 */
export function resolveStoreTheme(
  store: { theme?: Partial<ThemeTokens> } | null | undefined
): ThemeTokens {
  const saved = store?.theme;
  const template =
    STORE_THEME_TEMPLATES.find((t) => t.id === saved?.templateId)?.theme
    || STORE_THEME_TEMPLATES[0].theme;
  // Une palette enregistrée ne contient souvent que primary / accent /
  // background / foreground. On complète avec le thème (surface, bordure,
  // typos) pour ne pas faire planter la vitrine sur une couleur absente.
  if (saved && (saved.primary || saved.background || saved.foreground)) {
    const overrides = Object.fromEntries(
      Object.entries(saved).filter(([, value]) => value !== undefined && value !== null && value !== ''),
    ) as Partial<ThemeTokens>;
    // La palette enregistrée ne porte souvent que les couleurs. La forme
    // (police, coins, hero, cartes) reste celle du thème choisi.
    const merged = withLayoutFallback({ ...template, ...overrides });
    if (!saved.fontHeading) merged.fontHeading = template.fontHeading;
    if (!saved.fontBody) merged.fontBody = template.fontBody;
    if (!saved.fontDisplaySize) merged.fontDisplaySize = template.fontDisplaySize;
    if (!saved.borderRadius) merged.borderRadius = template.borderRadius;
    if (!saved.spacing) merged.spacing = template.spacing;
    if (!saved.style) merged.style = template.style;
    if (!saved.pattern) merged.pattern = template.pattern;
    if (!saved.shadow) merged.shadow = template.shadow;
    if (!saved.layout?.hero) merged.layout = template.layout;
    merged.primaryFg = contrastText(merged.primary);
    return merged;
  }
  return template;
}

// Tailwind-friendly radius mapping (used by storefront)
export const RADIUS_PX: Record<ThemeRadius, string> = {
  none: '0px',
  small: '6px',
  medium: '12px',
  large: '20px',
  xl: '28px',
};

/**
 * Convert a hex color to the "H S% L%" triplet format shadcn/tailwind expects
 * (e.g. `22 92% 52%`, no `hsl()` wrapper — the utility config adds it). Used
 * to rewrite the shadcn palette from the seller's theme so tailwind classes
 * like `text-primary`, `bg-card`, `border-border` pick up the theme colors
 * on pages (cart, wishlist, checkout) that don't inject theme tokens inline.
 */
function hexToHslTriplet(hex: string | undefined | null): string {
  const [r255, g255, b255] = hexToRgb(hex);
  const r = r255 / 255, g = g255 / 255, b = b255 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
    }
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Convert a theme to a flat record of CSS custom properties for inline style.
 * Apply on the storefront root: <div style={tokensToCssVars(theme)}>…</div>
 *
 * Emits two families of variables:
 *   1. `--th-*` — bespoke tokens read directly by themed storefront components
 *      via inline `style` or `var(--th-primary)` references.
 *   2. shadcn/tailwind palette (`--background`, `--foreground`, `--primary`,
 *      `--card`, `--border`, `--muted`, `--accent`, `--ring`, `--radius`) —
 *      overridden with HSL triplets derived from the theme so utility classes
 *      (`text-primary`, `bg-card`, `border-border`) get re-tinted automatically
 *      for any page that lives under the storefront layout, INCLUDING pages
 *      that never call `tokensToCssVars` themselves (cart, wishlist, checkout).
 */
export function tokensToCssVars(t: ThemeTokens): CSSProperties {
  return {
    ['--th-primary' as string]: t.primary,
    ['--th-primary-fg' as string]: t.primaryFg,
    ['--th-accent' as string]: t.accent,
    ['--th-bg' as string]: t.background,
    ['--th-surface' as string]: t.surface,
    ['--th-surface-muted' as string]: t.surfaceMuted,
    ['--th-fg' as string]: t.foreground,
    ['--th-muted' as string]: t.muted,
    ['--th-border' as string]: t.border,
    ['--th-grad-from' as string]: t.gradientFrom,
    ['--th-grad-to' as string]: t.gradientTo,
    ['--th-font-heading' as string]: t.fontHeading,
    ['--th-font-body' as string]: t.fontBody,
    ['--th-radius' as string]: RADIUS_PX[t.borderRadius],
    // ── shadcn / tailwind palette (HSL triplets, sans wrapper hsl()) ──
    ['--background' as string]: hexToHslTriplet(t.background),
    ['--foreground' as string]: hexToHslTriplet(t.foreground),
    ['--primary' as string]: hexToHslTriplet(t.primary),
    ['--primary-foreground' as string]: hexToHslTriplet(t.primaryFg),
    ['--card' as string]: hexToHslTriplet(t.surface),
    ['--card-foreground' as string]: hexToHslTriplet(t.foreground),
    ['--popover' as string]: hexToHslTriplet(t.surface),
    ['--popover-foreground' as string]: hexToHslTriplet(t.foreground),
    ['--secondary' as string]: hexToHslTriplet(t.surfaceMuted),
    ['--secondary-foreground' as string]: hexToHslTriplet(t.foreground),
    ['--muted' as string]: hexToHslTriplet(t.surfaceMuted),
    ['--muted-foreground' as string]: hexToHslTriplet(t.muted),
    ['--accent' as string]: hexToHslTriplet(t.accent),
    ['--accent-foreground' as string]: hexToHslTriplet(t.primaryFg),
    ['--border' as string]: hexToHslTriplet(t.border),
    ['--input' as string]: hexToHslTriplet(t.border),
    ['--ring' as string]: hexToHslTriplet(t.primary),
    ['--radius' as string]: RADIUS_PX[t.borderRadius],
    fontFamily: t.fontBody,
    backgroundColor: t.background,
    color: t.foreground,
  };
}

/**
 * Build a Google Fonts URL covering the theme's heading & body families.
 * Returns null if all fonts are system stacks.
 */
export function googleFontsHref(t: ThemeTokens): string | null {
  const families: string[] = [];
  const all = `${t.fontHeading} ${t.fontBody}`;
  if (/Space Grotesk/i.test(all)) families.push('Space+Grotesk:wght@400;500;600;700');
  if (/Playfair Display/i.test(all)) families.push('Playfair+Display:wght@400;600;700;800;900');
  if (/Cormorant Garamond/i.test(all)) families.push('Cormorant+Garamond:wght@400;500;700');
  if (/DM Serif Display/i.test(all)) families.push('DM+Serif+Display:wght@400');
  if (/Outfit/i.test(all)) families.push('Outfit:wght@400;500;600;700;800');
  if (/Inter/i.test(all)) families.push('Inter:wght@400;500;600;700;800;900');
  // Geist (Vercel's geometric sans) — used by the Prism theme. Falls back
  // to Inter in the CSS font stack if Google Fonts hasn't shipped it yet.
  if (/Geist\b/i.test(all)) families.push('Geist:wght@400;500;600;700;800');
  // Familles supplémentaires exposées par le picker Typographie côté vendeur.
  if (/Poppins/i.test(all)) families.push('Poppins:wght@400;500;600;700;800');
  if (/Montserrat/i.test(all)) families.push('Montserrat:wght@400;500;600;700;800');
  if (/Merriweather/i.test(all)) families.push('Merriweather:wght@400;700;900');
  if (/Lora/i.test(all)) families.push('Lora:wght@400;500;600;700');
  if (/Manrope/i.test(all)) families.push('Manrope:wght@400;500;600;700;800');
  if (/Fraunces/i.test(all)) families.push('Fraunces:wght@400;500;600;700;800');
  // Familles ajoutées pour les thèmes premium Prima/Aurum/Vinum (UI/UX Pro Max).
  if (/Bodoni Moda/i.test(all)) families.push('Bodoni+Moda:wght@400;500;600;700;800;900');
  if (/Jost/i.test(all)) families.push('Jost:wght@400;500;600;700');
  if (/Cinzel/i.test(all)) families.push('Cinzel:wght@400;500;600;700;800;900');
  if (/Josefin Sans/i.test(all)) families.push('Josefin+Sans:wght@400;500;600;700');
  // `Cormorant` (parent) sans le suffixe — utilisée par Aurum. Distincte de la
  // sous-famille `Cormorant Garamond` déjà whitelistée plus haut.
  if (/\bCormorant(?!\s+(Garamond|Infant|SC|Upright))/i.test(all)) {
    families.push('Cormorant:wght@400;500;600;700');
  }
  if (families.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;
}

/**
 * Paires de polices proposées au vendeur dans l'onglet Apparence. Chaque
 * paire = un couple heading + body cohérent (contraste ou même famille pour
 * la neutralité), avec un `id` stable pour retrouver la sélection courante.
 * Les familles listées ici DOIVENT être connues de `googleFontsHref`
 * au-dessus, sinon les vraies polices ne sont pas chargées côté storefront.
 */
export interface FontPair {
  id: string;
  label: string;      // libellé UI ("Éditorial", "Moderne"…)
  sample: string;     // court aperçu de style (mot en teasing)
  heading: string;    // font stack complet — copié sur theme.fontHeading
  body: string;       // font stack complet — copié sur theme.fontBody
}

export const FONT_PAIRS: FontPair[] = [
  {
    id: 'inter',
    label: 'Neutre',
    sample: 'Aa',
    heading: '"Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, -apple-system, sans-serif',
  },
  {
    id: 'space-inter',
    label: 'Moderne',
    sample: 'Aa',
    heading: '"Space Grotesk", "Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'playfair-inter',
    label: 'Élégant',
    sample: 'Aa',
    heading: '"Playfair Display", "Cormorant Garamond", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'cormorant-inter',
    label: 'Raffiné',
    sample: 'Aa',
    heading: '"Cormorant Garamond", "Playfair Display", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'dmserif-inter',
    label: 'Éditorial',
    sample: 'Aa',
    heading: '"DM Serif Display", "Cormorant Garamond", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'outfit-inter',
    label: 'Rond',
    sample: 'Aa',
    heading: '"Outfit", "Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'geist',
    label: 'Tech',
    sample: 'Aa',
    heading: '"Geist", "Inter Display", "Inter", system-ui, sans-serif',
    body: '"Geist", "Inter", system-ui, sans-serif',
  },
  {
    id: 'poppins',
    label: 'Amical',
    sample: 'Aa',
    heading: '"Poppins", "Inter", system-ui, sans-serif',
    body: '"Poppins", "Inter", system-ui, sans-serif',
  },
  {
    id: 'montserrat-lora',
    label: 'Boutique',
    sample: 'Aa',
    heading: '"Montserrat", "Inter", system-ui, sans-serif',
    body: '"Lora", Georgia, serif',
  },
  {
    id: 'manrope',
    label: 'Épuré',
    sample: 'Aa',
    heading: '"Manrope", "Inter", system-ui, sans-serif',
    body: '"Manrope", "Inter", system-ui, sans-serif',
  },
  {
    id: 'fraunces-inter',
    label: 'Chaleureux',
    sample: 'Aa',
    heading: '"Fraunces", "Playfair Display", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'merriweather',
    label: 'Sérieux',
    sample: 'Aa',
    heading: '"Merriweather", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
  },
];

/** Retrouve la paire correspondant aux fonts du thème actuel (matching sur
 *  la première famille de chaque stack). Renvoie null si aucune ne matche —
 *  utile pour marquer la sélection courante dans le picker. */
export function findFontPair(fontHeading: string, fontBody: string): FontPair | null {
  const firstFamily = (stack: string): string => {
    const m = stack.match(/"([^"]+)"|^([^,\s]+)/);
    return (m?.[1] || m?.[2] || '').toLowerCase().trim();
  };
  const h = firstFamily(fontHeading);
  const b = firstFamily(fontBody);
  return (
    FONT_PAIRS.find((p) => firstFamily(p.heading) === h && firstFamily(p.body) === b) || null
  );
}
