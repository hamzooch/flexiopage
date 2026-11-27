/**
 * Source de vérité unique des pays où FlexioPage opère réellement
 * (livraison cash-on-delivery, mobile money, support local…).
 *
 * À NE PAS confondre avec `src/data/countries.ts` : ce dernier est le
 * catalogue mondial utilisé par le flow de création de boutique
 * (sélection du pays + devise). Celui-ci ne liste que les pays
 * opérationnels affichés sur la landing publique (marquee, Hero, FAQ,
 * fonctionnalités).
 *
 * `length` de ce tableau est l'unique chiffre « nombre de pays couverts »
 * que la landing doit afficher.
 */
import type { TKey } from '@/lib/i18n';

export interface LandingCountry {
  /** ISO-3166 alpha-2. */
  code: string;
  /** Drapeau emoji — rendu tel quel dans le marquee. */
  flag: string;
  /** Clé i18n du nom localisé dans `DICTIONARY` (fr / en / ar). */
  i18nKey: TKey;
}

export const COUNTRIES: readonly LandingCountry[] = [
  { code: 'SN', flag: '🇸🇳', i18nKey: 'landing.countries.SN' },
  { code: 'CI', flag: '🇨🇮', i18nKey: 'landing.countries.CI' },
  { code: 'ML', flag: '🇲🇱', i18nKey: 'landing.countries.ML' },
  { code: 'BF', flag: '🇧🇫', i18nKey: 'landing.countries.BF' },
  { code: 'BJ', flag: '🇧🇯', i18nKey: 'landing.countries.BJ' },
  { code: 'TG', flag: '🇹🇬', i18nKey: 'landing.countries.TG' },
  { code: 'GN', flag: '🇬🇳', i18nKey: 'landing.countries.GN' },
  { code: 'NE', flag: '🇳🇪', i18nKey: 'landing.countries.NE' },
  { code: 'GM', flag: '🇬🇲', i18nKey: 'landing.countries.GM' },
  { code: 'GH', flag: '🇬🇭', i18nKey: 'landing.countries.GH' },
  { code: 'NG', flag: '🇳🇬', i18nKey: 'landing.countries.NG' },
  { code: 'CM', flag: '🇨🇲', i18nKey: 'landing.countries.CM' },
  { code: 'MA', flag: '🇲🇦', i18nKey: 'landing.countries.MA' },
  { code: 'TN', flag: '🇹🇳', i18nKey: 'landing.countries.TN' },
  { code: 'DZ', flag: '🇩🇿', i18nKey: 'landing.countries.DZ' },
  { code: 'LY', flag: '🇱🇾', i18nKey: 'landing.countries.LY' },
] as const;

/** Nombre total de pays opérationnels. Utilisé partout sur la landing. */
export const COUNTRIES_COUNT = COUNTRIES.length;
