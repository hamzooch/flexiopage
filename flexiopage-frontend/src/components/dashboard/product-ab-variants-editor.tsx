'use client';

/**
 * Éditeur des variants A/B d'une page produit.
 *
 * Le vendeur crée plusieurs variantes (titre, prix, images, description
 * différents), chaque visiteur est tiré au sort vers une variante (sticky
 * via cookie), et le dashboard mesure quel variant convertit le mieux.
 *
 * UX différenciante par rapport à l'éditeur v1 :
 *   • Barre de répartition visuelle du trafic (le poids → un % concret)
 *   • Statut live par variant (gagnante / en retard / pas assez de données)
 *     avec stats rafraîchies toutes les 30s
 *   • Panneau d'avertissements actif (0 variante active, poids à 0, overrides
 *     vides) — le vendeur voit tout de suite pourquoi son test ne tourne pas
 *   • Pause globale en 1 clic
 *   • Duplication d'une variante
 *   • Couleur stable par variant (index → hue) qu'on retrouve partout
 *
 * Stockage : sous-tableau `pageVariants` du Product. Un variant a un `_id`
 * (temporaire tant que non sauvegardé), un libellé, un poids de tirage,
 * un flag enabled, et un bloc d'overrides partiels.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ExternalLink,
  FlaskConical,
  Image as ImageIcon,
  Pause,
  Play,
  Copy,
  Trophy,
  AlertTriangle,
  Info,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProductImagesPicker } from '@/components/dashboard/product-images-picker';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { storesApi } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface PageVariantOverrides {
  name?: string;
  price?: number;
  compareAtPrice?: number;
  description?: string;
  images?: string[];
}

export interface PageVariantDraft {
  _id?: string;
  name: string;
  enabled: boolean;
  weight: number;
  overrides: PageVariantOverrides;
}

interface VariantStat {
  variantId: string;
  isControl: boolean;
  views: number;
  purchases: number;
  cvr: number;
  uplift?: number;
  pValue?: number;
  winner?: boolean;
}

interface Props {
  value: PageVariantDraft[];
  onChange: (next: PageVariantDraft[]) => void;
  storeId: string;
  /** Optional — si fourni, on fetch les stats live pour afficher les statuts. */
  productId?: string;
  storeSlug?: string;
  productSlug?: string;
  currency?: string;
}

// ─────────────────────────────────────────────────────────────────────
// Couleurs stables par variant (hue tourne, saturation/lightness fixes).
// Contrôle = neutre (gris). Variants 0..N = indigo, emerald, orange, pink, teal, amber.
// ─────────────────────────────────────────────────────────────────────
const VARIANT_COLORS = [
  { bg: '#eef2ff', fg: '#4338ca', bar: '#6366f1', name: 'indigo' },
  { bg: '#ecfdf5', fg: '#047857', bar: '#10b981', name: 'emerald' },
  { bg: '#fff7ed', fg: '#c2410c', bar: '#f97316', name: 'orange' },
  { bg: '#fdf2f8', fg: '#be185d', bar: '#ec4899', name: 'pink' },
  { bg: '#f0fdfa', fg: '#0f766e', bar: '#14b8a6', name: 'teal' },
  { bg: '#fffbeb', fg: '#b45309', bar: '#f59e0b', name: 'amber' },
];
const CONTROL_COLOR = { bg: '#f4f4f5', fg: '#52525b', bar: '#a1a1aa', name: 'slate' };

function variantColor(index: number) {
  return VARIANT_COLORS[index % VARIANT_COLORS.length];
}

function tempId(): string {
  return `tmp-${Math.random().toString(36).slice(2, 10)}`;
}

/** Un variant sans override réel est fonctionnellement identique au contrôle. */
function isEmptyOverrides(o: PageVariantOverrides): boolean {
  if (!o) return true;
  const has = (v: unknown) =>
    (typeof v === 'string' && v.trim().length > 0) ||
    (typeof v === 'number' && Number.isFinite(v)) ||
    (Array.isArray(v) && v.length > 0);
  return !has(o.name) && !has(o.price) && !has(o.compareAtPrice) && !has(o.description) && !has(o.images);
}

export function ProductAbVariantsEditor({
  value,
  onChange,
  storeId,
  productId,
  storeSlug,
  productSlug,
  currency = 'TND',
}: Props) {
  const confirm = useConfirm();
  const [expandedId, setExpandedId] = useState<string | null>(value[0]?._id || null);
  const [stats, setStats] = useState<VariantStat[] | null>(null);

  // ── Live stats (toutes les 30s) ────────────────────────────────────
  useEffect(() => {
    if (!productId || value.length === 0) {
      setStats(null);
      return;
    }
    let alive = true;
    async function tick() {
      try {
        if (!productId) return;
        const res = await storesApi.getProductAbStats(storeId, productId, '30d');
        if (alive) setStats(res.data.variants);
      } catch {
        // silencieux — le statut live est un bonus, pas une dépendance dure.
      }
    }
    void tick();
    const id = setInterval(tick, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [storeId, productId, value.length]);

  // ── Dérivé : allocation de trafic en % ─────────────────────────────
  const allocation = useMemo(() => {
    const controlWeight = 1;
    const active = value
      .map((v, i) => ({ v, i, weight: v.enabled && v.weight > 0 ? v.weight : 0 }))
      .filter((x) => x.weight > 0);
    const total = controlWeight + active.reduce((s, x) => s + x.weight, 0);
    // Un test est "en pause" quand aucun variant actif ne reçoit de trafic.
    const isPaused = value.length > 0 && active.length === 0;
    return {
      total,
      control: total > 0 ? (controlWeight / total) * 100 : 0,
      perVariant: value.map((v, i) =>
        v.enabled && v.weight > 0 ? (v.weight / total) * 100 : 0,
      ),
      isPaused,
    };
  }, [value]);

  // ── Dérivé : avertissements de validation ─────────────────────────
  const warnings = useMemo(() => {
    const out: Array<{ kind: 'error' | 'warning'; text: string }> = [];
    if (value.length > 0 && allocation.isPaused) {
      out.push({
        kind: 'error',
        text: 'Test en pause : aucune variante active ne reçoit de trafic. Activez-en au moins une.',
      });
    }
    value.forEach((v) => {
      if (v.enabled && v.weight === 0) {
        out.push({ kind: 'warning', text: `« ${v.name} » est activée mais son poids est à 0 — personne ne la verra.` });
      }
      if (v.enabled && isEmptyOverrides(v.overrides)) {
        out.push({ kind: 'warning', text: `« ${v.name} » n'a aucun champ modifié — elle affiche la page d'origine (test sans effet).` });
      }
    });
    return out;
  }, [value, allocation.isPaused]);

  // ── Dérivé : statut live par variant ──────────────────────────────
  function statusFor(variantId?: string) {
    if (!variantId || !stats) return null;
    const s = stats.find((x) => x.variantId === variantId);
    if (!s) return null;
    if (s.views < 30) return { tone: 'muted', label: `${s.views} vues — pas assez de données` };
    if (s.winner) {
      const up = s.uplift && s.uplift > 0 ? ` +${s.uplift.toFixed(1)} pt` : '';
      return { tone: 'winner', label: `Gagnante${up}` };
    }
    if (typeof s.uplift === 'number' && s.uplift < -1) {
      return { tone: 'losing', label: `En retard · ${s.uplift.toFixed(1)} pt` };
    }
    return { tone: 'neutral', label: `${s.cvr.toFixed(1)}% de conversion` };
  }

  const activeCount = value.filter((v) => v.enabled).length;

  // ── Actions ───────────────────────────────────────────────────────
  function update(index: number, patch: Partial<PageVariantDraft>) {
    onChange(value.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }
  function updateOverride(index: number, patch: Partial<PageVariantOverrides>) {
    const current = value[index]?.overrides || {};
    update(index, { overrides: { ...current, ...patch } });
  }
  function addVariant() {
    const id = tempId();
    onChange([
      ...value,
      {
        _id: id,
        name: `Variante ${String.fromCharCode(65 + value.length)}`,
        enabled: true,
        weight: 1,
        overrides: {},
      },
    ]);
    setExpandedId(id);
  }
  function duplicate(index: number) {
    const src = value[index];
    const id = tempId();
    const copy: PageVariantDraft = {
      _id: id,
      name: `${src.name} (copie)`,
      enabled: true,
      weight: src.weight,
      overrides: JSON.parse(JSON.stringify(src.overrides)) as PageVariantOverrides,
    };
    onChange([...value, copy]);
    setExpandedId(id);
  }
  async function removeVariant(index: number) {
    const v = value[index];
    const ok = await confirm({
      title: 'Supprimer ce variant ?',
      description: `« ${v.name} » et ses stats historiques ne seront plus visibles.`,
      confirmLabel: 'Supprimer',
      tone: 'destructive',
    });
    if (!ok) return;
    onChange(value.filter((_, i) => i !== index));
  }
  function pauseAll() {
    onChange(value.map((v) => ({ ...v, enabled: false })));
  }
  function resumeAll() {
    onChange(value.map((v) => ({ ...v, enabled: true })));
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-4 w-4 text-primary" />
              Test A/B — variantes de la page produit
              {value.length > 0 && (
                <span
                  className={cn(
                    'ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                    allocation.isPaused
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800',
                  )}
                >
                  {allocation.isPaused ? 'en pause' : 'actif'}
                </span>
              )}
            </CardTitle>
            <p className="mt-2 text-xs text-muted-foreground">
              Chaque visiteur est tiré au sort vers une variante (ou le « contrôle ») de manière sticky — il voit toujours
              la même. Pour forcer une variante pendant un test, ajoute{' '}
              <code className="rounded bg-muted px-1">?v=&lt;id&gt;</code> à l&apos;URL.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {value.length > 0 && (
              activeCount === 0 ? (
                <Button type="button" variant="outline" size="sm" onClick={resumeAll}>
                  <Play className="mr-1 h-3.5 w-3.5" />
                  Reprendre
                </Button>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={pauseAll}>
                  <Pause className="mr-1 h-3.5 w-3.5" />
                  Pauser tout
                </Button>
              )
            )}
            <Button type="button" variant="outline" size="sm" onClick={addVariant}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Ajouter
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* ─ Allocation bar + légende ──────────────────────────────── */}
        {value.length > 0 && (
          <AllocationBar
            value={value}
            allocation={allocation}
          />
        )}

        {/* ─ Warnings panel ────────────────────────────────────────── */}
        {warnings.length > 0 && (
          <div className="space-y-1.5">
            {warnings.map((w, i) => (
              <div
                key={i}
                className={cn(
                  'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
                  w.kind === 'error'
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900',
                )}
              >
                {w.kind === 'error' ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{w.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* ─ Variants list ────────────────────────────────────────── */}
        {value.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-10 text-center text-sm text-muted-foreground">
            <FlaskConical className="h-8 w-8 opacity-40" />
            <p className="font-medium text-foreground">Aucune variante pour l&apos;instant.</p>
            <p className="max-w-md text-xs">
              Créez une variante pour tester un titre, un prix ou une image différente contre la page d&apos;origine.
              Le gagnant se révèle dans l&apos;onglet « Stats A/B ».
            </p>
            <Button type="button" size="sm" onClick={addVariant} className="mt-2">
              <Plus className="mr-1 h-3.5 w-3.5" />
              Créer ma première variante
            </Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {value.map((v, i) => {
              const vid = v._id || `idx-${i}`;
              const open = expandedId === vid;
              const color = variantColor(i);
              const pct = allocation.perVariant[i];
              const status = statusFor(v._id && !v._id.startsWith('tmp-') ? v._id : undefined);
              const identicalToControl = isEmptyOverrides(v.overrides);

              return (
                <li
                  key={vid}
                  className={cn(
                    'overflow-hidden rounded-xl border bg-card transition',
                    v.enabled ? 'border-border/70' : 'border-border/40 opacity-70',
                    status?.tone === 'winner' && 'border-emerald-300 shadow-[0_0_0_2px_rgba(16,185,129,0.1)]',
                  )}
                >
                  {/* ─ Row header ─────────────────────────────────── */}
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      onClick={() => setExpandedId(open ? null : vid)}
                    >
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black"
                        style={{
                          backgroundColor: v.enabled ? color.bg : '#f4f4f5',
                          color: v.enabled ? color.fg : '#71717a',
                        }}
                      >
                        {String.fromCharCode(65 + i)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{v.name || 'Variante sans nom'}</span>
                          {status && <StatusBadge tone={status.tone} label={status.label} />}
                          {identicalToControl && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase text-muted-foreground" title="Aucun champ modifié">
                              = contrôle
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="tabular-nums">
                            {v.enabled && v.weight > 0 ? `~${pct.toFixed(0)}% du trafic` : 'ne reçoit pas de trafic'}
                          </span>
                          <span className="text-muted-foreground/60">·</span>
                          <span>poids {v.weight}</span>
                        </div>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {storeSlug && productSlug && v._id && !v._id.startsWith('tmp-') && (
                        <a
                          href={`/${storeSlug}/product/${productSlug}?v=${v._id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-primary"
                          title="Aperçu de cette variante"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => duplicate(i)}
                        className="rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-primary"
                        title="Dupliquer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeVariant(i)}
                        className="rounded-md p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        title="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* ─ Expanded editor ────────────────────────────── */}
                  {open && (
                    <div className="space-y-4 border-t border-border/50 bg-muted/20 px-3 py-4">
                      {/* Métadonnées */}
                      <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto]">
                        <div className="space-y-1">
                          <Label htmlFor={`v-name-${vid}`} className="text-xs">
                            Libellé interne
                            <span className="ml-1 text-muted-foreground font-normal">(invisible pour l&apos;acheteur)</span>
                          </Label>
                          <Input
                            id={`v-name-${vid}`}
                            value={v.name}
                            onChange={(e) => update(i, { name: e.target.value })}
                            placeholder="Ex: Prix barré haut"
                            maxLength={80}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`v-weight-${vid}`} className="text-xs">
                            Poids
                          </Label>
                          <Input
                            id={`v-weight-${vid}`}
                            type="number"
                            min={0}
                            max={100}
                            value={v.weight}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              update(i, { weight: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 1 });
                            }}
                          />
                          <p className="text-[10px] tabular-nums text-muted-foreground">
                            = {v.enabled && v.weight > 0 ? `${pct.toFixed(1)}% du trafic` : '0% — inactive'}
                          </p>
                        </div>
                        <label className="flex cursor-pointer items-end gap-2 pb-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={v.enabled}
                            onChange={(e) => update(i, { enabled: e.target.checked })}
                            className="h-4 w-4 accent-primary"
                          />
                          <span>Activée</span>
                        </label>
                      </div>

                      {/* Overrides */}
                      <div className="space-y-3 rounded-lg border border-border/60 bg-background p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Champs à remplacer
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Laisse vide = garde la valeur du produit original.
                            </p>
                          </div>
                        </div>

                        <div>
                          <Label htmlFor={`v-ovname-${vid}`} className="text-xs">
                            Titre affiché sur la page
                          </Label>
                          <Input
                            id={`v-ovname-${vid}`}
                            value={v.overrides.name || ''}
                            onChange={(e) =>
                              updateOverride(i, { name: e.target.value || undefined })
                            }
                            placeholder="Laisse vide pour garder le titre d'origine"
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <Label htmlFor={`v-ovprice-${vid}`} className="text-xs">
                              Prix ({currency})
                            </Label>
                            <Input
                              id={`v-ovprice-${vid}`}
                              type="number"
                              min={0}
                              step="0.01"
                              value={v.overrides.price ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const n = raw === '' ? undefined : Number(raw);
                                updateOverride(i, { price: Number.isFinite(n) ? (n as number) : undefined });
                              }}
                              placeholder="Prix d'origine"
                            />
                          </div>
                          <div>
                            <Label htmlFor={`v-ovcompare-${vid}`} className="text-xs">
                              Prix barré ({currency})
                            </Label>
                            <Input
                              id={`v-ovcompare-${vid}`}
                              type="number"
                              min={0}
                              step="0.01"
                              value={v.overrides.compareAtPrice ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const n = raw === '' ? undefined : Number(raw);
                                updateOverride(i, { compareAtPrice: Number.isFinite(n) ? (n as number) : undefined });
                              }}
                              placeholder="Prix barré d'origine"
                            />
                          </div>
                        </div>

                        <div>
                          <Label htmlFor={`v-ovdesc-${vid}`} className="text-xs">
                            Description
                          </Label>
                          <textarea
                            id={`v-ovdesc-${vid}`}
                            value={v.overrides.description || ''}
                            onChange={(e) =>
                              updateOverride(i, { description: e.target.value || undefined })
                            }
                            rows={4}
                            placeholder="Laisse vide pour garder la description d'origine"
                            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </div>

                        <div>
                          <Label className="text-xs">
                            <span className="inline-flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5" />
                              Images
                            </span>
                          </Label>
                          <ProductImagesPicker
                            storeId={storeId}
                            images={v.overrides.images || []}
                            onChange={(imgs) =>
                              updateOverride(i, { images: imgs.length > 0 ? imgs : undefined })
                            }
                          />
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            Laisse vide pour garder les images d&apos;origine.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────
// AllocationBar — barre horizontale qui traduit les poids en % concrets.
// Contrôle à gauche en gris, variants à droite colorés.
// ─────────────────────────────────────────────────────────────────────
function AllocationBar({
  value,
  allocation,
}: {
  value: PageVariantDraft[];
  allocation: { control: number; perVariant: number[]; isPaused: boolean };
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold uppercase tracking-wider text-muted-foreground">Répartition du trafic</span>
        {allocation.isPaused && (
          <span className="font-semibold text-amber-700">100% contrôle · test en pause</span>
        )}
      </div>
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label="Répartition du trafic entre le contrôle et les variantes"
      >
        <div
          className="h-full transition-all"
          style={{
            width: `${allocation.isPaused ? 100 : allocation.control}%`,
            backgroundColor: CONTROL_COLOR.bar,
          }}
          title={`Contrôle · ${allocation.isPaused ? 100 : allocation.control.toFixed(1)}%`}
        />
        {!allocation.isPaused &&
          value.map((v, i) => {
            const p = allocation.perVariant[i];
            if (p <= 0) return null;
            const c = variantColor(i);
            return (
              <div
                key={v._id || i}
                className="h-full transition-all"
                style={{ width: `${p}%`, backgroundColor: c.bar }}
                title={`${v.name} · ${p.toFixed(1)}%`}
              />
            );
          })}
      </div>
      {/* Légende */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        <LegendDot color={CONTROL_COLOR.bar} label="Contrôle" pct={allocation.isPaused ? 100 : allocation.control} />
        {value.map((v, i) => {
          const p = allocation.perVariant[i];
          if (p <= 0) return null;
          return (
            <LegendDot key={v._id || i} color={variantColor(i).bar} label={v.name || `Variante ${String.fromCharCode(65 + i)}`} pct={p} />
          );
        })}
      </div>
    </div>
  );
}

function LegendDot({ color, label, pct }: { color: string; label: string; pct: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate text-foreground">{label}</span>
      <span className="tabular-nums font-semibold text-foreground">{pct.toFixed(0)}%</span>
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────
// StatusBadge — badge statut live (winner / losing / neutral / muted).
// ─────────────────────────────────────────────────────────────────────
function StatusBadge({ tone, label }: { tone: string; label: string }) {
  const styles = {
    winner: { bg: 'bg-emerald-100', fg: 'text-emerald-800', Icon: Trophy },
    losing: { bg: 'bg-rose-100', fg: 'text-rose-800', Icon: TrendingDown },
    neutral: { bg: 'bg-sky-100', fg: 'text-sky-800', Icon: TrendingUp },
    muted: { bg: 'bg-zinc-100', fg: 'text-zinc-600', Icon: Minus },
  }[tone] || { bg: 'bg-zinc-100', fg: 'text-zinc-600', Icon: Minus };
  const Icon = styles.Icon;
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold', styles.bg, styles.fg)}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}
