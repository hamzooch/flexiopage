'use client';

/**
 * ProductMarketPricing — édition du prix/stock par pays activé sur la boutique.
 *
 * Quand une boutique active plusieurs marchés (ex. Sénégal + Côte d'Ivoire +
 * Maroc), le vendeur veut souvent appliquer un prix différent par pays.
 * Ce composant lit la liste des `markets` activés du store et expose, pour
 * chacun, une ligne éditable : prix, prix barré, stock, disponibilité.
 *
 * Si un marché n'a pas d'entrée `pricing[]`, le storefront retombe sur le
 * prix global du produit. L'UI l'indique clairement et propose un bouton
 * « Copier le prix principal partout » pour pré-remplir en 1 clic.
 *
 * Shape attendue par le backend (sanitizer côté controller) :
 *   { country: "SN", currency: "XOF", price: 29900, compareAtPrice?, stock?, available? }
 */

import { useMemo } from 'react';
import { Globe2, Copy, AlertTriangle, Eye, EyeOff, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { COUNTRIES } from '@/data/countries';
import { cn } from '@/lib/utils';

export interface StoreMarket {
  country: string;        // ISO alpha-2
  currency: string;       // ISO 4217
  enabled?: boolean;
  isDefault?: boolean;
}

export interface MarketPricingEntry {
  country: string;
  currency: string;
  price: number;
  compareAtPrice?: number;
  stock?: number;
  available?: boolean;
}

interface Props {
  /** Marchés activés sur la boutique (filtrage fait en amont). */
  markets: StoreMarket[];
  /** Entrées actuelles — tableau indexé par country. */
  value: MarketPricingEntry[];
  onChange: (next: MarketPricingEntry[]) => void;
  /** Prix principal (fallback) — pour le bouton « copier partout ». */
  basePrice: number;
  baseCompareAtPrice?: number;
  baseStock?: number;
}

/** ISO alpha-2 → drapeau emoji (via regional indicator symbols). */
function flagEmoji(code: string): string {
  if (!code || code.length !== 2) return '🌍';
  const base = 0x1f1e6;
  const A = 'A'.charCodeAt(0);
  return String.fromCodePoint(
    base + code.toUpperCase().charCodeAt(0) - A,
    base + code.toUpperCase().charCodeAt(1) - A,
  );
}

function countryLabel(code: string): string {
  return COUNTRIES.find((c) => c.code === code.toUpperCase())?.label || code;
}

/** Devise symbol / code court — on affiche le code en suffixe d'input. */
function currencyBadge(code: string): string {
  return code.toUpperCase();
}

export function ProductMarketPricing({
  markets,
  value,
  onChange,
  basePrice,
  baseCompareAtPrice,
  baseStock,
}: Props) {
  // Index for O(1) lookup — key = ISO alpha-2 uppercase.
  const byCountry = useMemo(() => {
    const map = new Map<string, MarketPricingEntry>();
    for (const entry of value) map.set(entry.country.toUpperCase(), entry);
    return map;
  }, [value]);

  // Normalize + filter : only enabled markets, uppercase countries.
  const activeMarkets = useMemo(
    () =>
      markets
        .filter((m) => m.enabled !== false && m.country && m.currency)
        .map((m) => ({ ...m, country: m.country.toUpperCase(), currency: m.currency.toUpperCase() })),
    [markets],
  );

  const missingCount = activeMarkets.filter((m) => !byCountry.has(m.country)).length;

  // ── Helpers mutating value array ─────────────────────────────────
  function upsert(country: string, patch: Partial<MarketPricingEntry>) {
    const cc = country.toUpperCase();
    const existing = byCountry.get(cc);
    const market = activeMarkets.find((m) => m.country === cc);
    if (!market) return;
    const merged: MarketPricingEntry = {
      country: cc,
      currency: market.currency,
      price: existing?.price ?? 0,
      compareAtPrice: existing?.compareAtPrice,
      stock: existing?.stock,
      available: existing?.available !== false,
      ...patch,
      country: cc,              // lock these two no matter what patch says
      currency: market.currency,
    };
    const next = value.filter((e) => e.country.toUpperCase() !== cc);
    next.push(merged);
    onChange(next);
  }

  function enableAll() {
    const next: MarketPricingEntry[] = activeMarkets.map((m) => {
      const existing = byCountry.get(m.country);
      if (existing) return existing;
      return {
        country: m.country,
        currency: m.currency,
        price: basePrice || 0,
        compareAtPrice: baseCompareAtPrice,
        stock: baseStock,
        available: true,
      };
    });
    onChange(next);
  }

  function remove(country: string) {
    const cc = country.toUpperCase();
    onChange(value.filter((e) => e.country.toUpperCase() !== cc));
  }

  // ── Empty state : boutique n'a qu'un marché ──────────────────────
  if (activeMarkets.length === 0) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe2 className="h-4 w-4 text-primary" />
            Prix par pays
          </CardTitle>
          <CardDescription>
            Aucun marché activé. Ajoutez des pays dans les paramètres de la boutique pour pouvoir
            définir un prix différent par pays.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe2 className="h-4 w-4 text-primary" />
              Prix par pays
              <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                {activeMarkets.length} marché{activeMarkets.length > 1 ? 's' : ''}
              </span>
            </CardTitle>
            <CardDescription className="mt-1">
              Un prix différent par pays activé sur votre boutique. Les marchés sans prix
              utilisent le prix principal ci-dessus.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={enableAll}
            disabled={!basePrice}
            className="shrink-0"
            title={!basePrice ? 'Renseigne d’abord le prix principal' : 'Copier le prix principal dans tous les pays'}
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Appliquer à tous
          </Button>
        </div>
        {missingCount > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {missingCount} marché{missingCount > 1 ? 's' : ''} sans prix spécifique — ces pays affichent le prix principal
              ({basePrice ? `${basePrice}` : '—'}).
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2 text-left">Pays</th>
                <th className="px-3 py-2 text-left">Prix</th>
                <th className="px-3 py-2 text-left">Prix barré</th>
                <th className="px-3 py-2 text-left">Stock</th>
                <th className="w-[1%] px-3 py-2 text-center">Actif</th>
                <th className="w-[1%] px-2 py-2" aria-label="actions" />
              </tr>
            </thead>
            <tbody>
              {activeMarkets.map((m) => {
                const entry = byCountry.get(m.country);
                const hasEntry = !!entry;
                const available = entry?.available !== false;
                return (
                  <tr
                    key={m.country}
                    className={cn(
                      'border-b last:border-0 transition',
                      !hasEntry && 'bg-amber-50/30',
                      hasEntry && !available && 'opacity-60',
                    )}
                  >
                    {/* Pays */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl leading-none" aria-hidden>
                          {flagEmoji(m.country)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {countryLabel(m.country)}
                            {m.isDefault && (
                              <span className="ml-1.5 rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
                                défaut
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{m.country} · {m.currency}</p>
                        </div>
                      </div>
                    </td>
                    {/* Prix */}
                    <td className="px-3 py-3">
                      <PriceInput
                        value={entry?.price}
                        currency={m.currency}
                        placeholder={basePrice ? String(basePrice) : '0'}
                        onChange={(n) => upsert(m.country, { price: n })}
                        required
                      />
                    </td>
                    {/* Prix barré */}
                    <td className="px-3 py-3">
                      <PriceInput
                        value={entry?.compareAtPrice}
                        currency={m.currency}
                        placeholder="—"
                        onChange={(n) => upsert(m.country, { compareAtPrice: n || undefined })}
                      />
                    </td>
                    {/* Stock */}
                    <td className="px-3 py-3">
                      <Input
                        type="number"
                        min="0"
                        value={entry?.stock ?? ''}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          upsert(m.country, { stock: Number.isFinite(n) && n >= 0 ? n : undefined });
                        }}
                        placeholder={baseStock !== undefined ? String(baseStock) : '—'}
                        className="h-9 text-sm"
                      />
                    </td>
                    {/* Dispo */}
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => upsert(m.country, { available: !available })}
                        disabled={!hasEntry}
                        className={cn(
                          'inline-flex h-6 w-11 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40',
                          available ? 'bg-emerald-500' : 'bg-muted-foreground/40',
                        )}
                        aria-label={available ? 'Désactiver dans ce pays' : 'Activer dans ce pays'}
                      >
                        <span
                          className={cn(
                            'inline-block h-5 w-5 transform rounded-full bg-white shadow transition',
                            available ? 'translate-x-5' : 'translate-x-0.5',
                          )}
                        />
                      </button>
                    </td>
                    {/* Remove / Add */}
                    <td className="px-2 py-3">
                      {hasEntry ? (
                        <button
                          type="button"
                          onClick={() => remove(m.country)}
                          className="rounded p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Retirer le prix spécifique"
                          title="Retirer — ce pays reviendra au prix principal"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => upsert(m.country, { price: basePrice || 0, compareAtPrice: baseCompareAtPrice, stock: baseStock })}
                          className="rounded p-1.5 text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                          aria-label="Définir un prix pour ce pays"
                          title="Définir un prix spécifique"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Price input (number + currency suffix)
// ─────────────────────────────────────────────────────────────────────
function PriceInput({
  value,
  currency,
  placeholder,
  onChange,
  required,
}: {
  value?: number;
  currency: string;
  placeholder?: string;
  onChange: (n: number) => void;
  required?: boolean;
}) {
  return (
    <div className="relative">
      <Input
        type="number"
        step="0.01"
        min="0"
        value={value ?? ''}
        onChange={(e) => {
          const n = parseFloat(e.target.value);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        placeholder={placeholder}
        required={required}
        className="h-9 pr-14 text-sm"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {currencyBadge(currency)}
      </span>
    </div>
  );
}
