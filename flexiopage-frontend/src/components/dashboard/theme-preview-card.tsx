'use client';

/**
 * Theme picker card + fullscreen preview modal.
 *
 *   <ThemePreviewGrid>  — 3 cards, each with [Voir] [Utiliser] buttons
 *   ThemePreviewCard    — one card (mini storefront mock + 2 actions)
 *   ThemePreviewModal   — fullscreen mock storefront for "Voir"
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { StoreThemeTemplate, ThemeTokens } from '@/data/store-themes';
import { RADIUS_PX, googleFontsHref, tokensToCssVars } from '@/data/store-themes';
import { Button } from '@/components/ui/button';
import {
  Check,
  Sparkles,
  Eye,
  X,
  Star,
  ShieldCheck,
  Truck,
  Heart,
  ArrowRight,
  Zap,
  Clock,
  Play,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { lockBodyScroll } from '@/lib/scroll-lock';

interface CardProps {
  template: StoreThemeTemplate;
  selected: boolean;
  /** "Utiliser" — apply the theme to the store. */
  onUse: () => void;
  /** "Voir" — open the fullscreen preview modal. */
  onPreview: () => void;
}

function shot(t: ThemeTokens, i: number): string {
  const pairs = [
    [t.gradientFrom, t.gradientTo],
    [t.primary, t.accent],
    [t.accent, t.primary],
    [t.foreground, t.gradientTo],
  ];
  const [a, b] = pairs[i % pairs.length];
  return `linear-gradient(160deg, ${a} 0%, ${b} 100%)`;
}

function ShopBar({ t, name, links = true }: { t: ThemeTokens; name: string; links?: boolean }) {
  const bold = t.layout?.nav === 'bold';
  const editorial = t.layout?.nav === 'editorial';
  return (
    <div className="flex items-center gap-3 px-3 py-2" style={{ borderBottom: `1px solid ${t.border}` }}>
      <span
        className={cn('truncate font-semibold', editorial ? 'text-[13px]' : 'text-[11px]', (bold || editorial) && 'uppercase')}
        style={{ fontFamily: t.fontHeading, letterSpacing: bold ? '0.16em' : editorial ? '0.12em' : '-0.01em', color: bold ? t.primary : t.foreground }}
      >
        {name}
      </span>
      {links && (
        <span className="ml-auto flex shrink-0 gap-2 text-[8px] font-medium" style={{ color: t.muted }}>
          <span>Boutique</span>
          <span>Contact</span>
        </span>
      )}
    </div>
  );
}

type ShowcaseKind =
  | 'catalog' | 'offer' | 'editorial' | 'coast' | 'tech' | 'sport' | 'beauty'
  | 'course' | 'split' | 'saas' | 'quiet' | 'workshop' | 'jewel' | 'wine' | 'market'
  | 'conversion';

const SHOWCASE: Record<string, ShowcaseKind> = {
  comptoir: 'catalog',
  lumen: 'catalog',
  halle: 'offer',
  atelier: 'editorial',
  carthago: 'coast',
  volt: 'tech',
  forge: 'sport',
  bloom: 'beauty',
  sage: 'course',
  nova: 'split',
  pulse: 'saas',
  'pulse-live': 'conversion',
  maison: 'quiet',
  studio: 'quiet',
  prima: 'workshop',
  aurum: 'jewel',
  vinum: 'wine',
  prism: 'market',
};

export function ThemeShowcase({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const kind = SHOWCASE[template.id] || 'split';
  const radius = RADIUS_PX[t.borderRadius];
  const lead = template.tagline.split('·')[0].trim();
  const cta = template.forStoreTypes.includes('digital') && !template.forStoreTypes.includes('physical') ? 'Découvrir' : 'Commander';

  if (kind === 'catalog') {
    const digital = !template.forStoreTypes.includes('physical');
    const labels = digital ? ['Pack', 'Guide', 'Kit', 'Cours'] : ['Caftan', 'Sac', 'Montre', 'Huile'];
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="px-3 py-1 text-center text-[8px] font-semibold uppercase tracking-[0.14em]" style={{ backgroundColor: t.foreground, color: t.background }}>
          {digital ? 'Téléchargement immédiat' : 'Paiement à la livraison'}
        </div>
        <ShopBar t={t} name={template.name} />
        <div className="grid min-h-0 flex-1 grid-cols-4 gap-1.5 p-2">
          {labels.map((label, i) => (
            <div key={label} className="flex flex-col overflow-hidden" style={{ backgroundColor: t.surface, borderRadius: radius, border: `1px solid ${t.border}` }}>
              <div className="min-h-0 flex-1" style={{ background: shot(t, i), minHeight: 52 }} />
              <div className="px-1 py-1">
                <div className="truncate text-[8px] font-medium" style={{ color: t.foreground }}>{label}</div>
                <div className="text-[8px] font-semibold" style={{ color: t.primary }}>45 000</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'offer') {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-2">
        <div className="relative" style={{ background: shot(t, 0) }}>
          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 text-[8px] font-bold" style={{ backgroundColor: t.surface, color: t.foreground, borderRadius: radius }}>45 000</span>
        </div>
        <div className="flex flex-col justify-center px-3" style={{ backgroundColor: t.background }}>
          <p className="text-[8px] font-semibold uppercase tracking-[0.16em]" style={{ color: t.accent }}>Offre du jour</p>
          <p className="mt-1 text-[15px] font-semibold leading-[1.05]" style={{ fontFamily: t.fontHeading }}>{lead}</p>
          <p className="mt-1 text-[8px] leading-snug" style={{ color: t.muted }}>Tu paies le livreur. Aucune avance.</p>
          <span className="mt-2 inline-flex w-fit px-2.5 py-1 text-[9px] font-semibold" style={{ backgroundColor: t.primary, color: t.primaryFg, borderRadius: radius }}>{cta}</span>
        </div>
      </div>
    );
  }

  if (kind === 'coast') {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-5" style={{ backgroundColor: t.background }}>
        <div className="col-span-2 flex flex-col justify-between px-3 py-3">
          <p className="text-[8px] uppercase tracking-[0.22em]" style={{ color: t.primary }}>Méditerranée</p>
          <p className="text-[20px] leading-none" style={{ fontFamily: t.fontHeading }}>{template.name}</p>
          <span className="inline-flex w-fit border px-2 py-1 text-[8px] uppercase tracking-[0.14em]" style={{ borderColor: t.foreground }}>Voir</span>
        </div>
        <div className="relative col-span-3" style={{ background: shot(t, 0) }}>
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[8px]" style={{ backgroundColor: t.background, color: t.foreground }}>Lin & or</span>
        </div>
      </div>
    );
  }

  if (kind === 'editorial') {
    return (
      <div className="flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
        <div className="px-3 pt-3 text-center">
          <p className="text-[18px] font-semibold uppercase leading-none tracking-[0.18em]" style={{ fontFamily: t.fontHeading }}>{template.name}</p>
          <p className="mt-1 text-[8px] uppercase tracking-[0.22em]" style={{ color: t.muted }}>{lead}</p>
        </div>
        <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 gap-1.5 px-3 pb-3">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col">
              <div className="min-h-0 flex-1" style={{ background: shot(t, i), minHeight: 88 }} />
              <p className="mt-1 text-[8px]" style={{ fontFamily: t.fontHeading, color: t.foreground }}>{i === 0 ? 'Nouvelle saison' : 'Pièce signature'}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'tech') {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: `linear-gradient(${t.border} 1px, transparent 1px), linear-gradient(90deg, ${t.border} 1px, transparent 1px)`, backgroundSize: '22px 22px' }} aria-hidden />
        <ShopBar t={t} name={template.name} />
        <div className="relative px-3 pt-3">
          <p className="text-[22px] font-bold uppercase leading-none" style={{ fontFamily: t.fontHeading, color: t.primary }}>{template.name}</p>
          <p className="mt-1 text-[9px]" style={{ color: t.muted }}>{lead}</p>
        </div>
        <div className="relative mt-auto grid grid-cols-3 gap-1.5 p-3">
          {['Casque', 'Montre', 'Son'].map((label, i) => (
            <div key={label} className="relative h-16 overflow-hidden" style={{ background: shot(t, i), borderRadius: radius }}>
              <span className="absolute inset-x-0 bottom-0 px-1 py-1 text-[8px] font-semibold" style={{ color: t.primaryFg, background: 'linear-gradient(transparent, rgba(0,0,0,.55))' }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'sport') {
    return (
      <div className="flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
        <ShopBar t={t} name={template.name} />
        <div className="relative mx-3 mt-3 overflow-hidden px-3 py-4" style={{ background: shot(t, 0), borderRadius: radius }}>
          <p className="text-[16px] font-bold uppercase leading-none text-black" style={{ fontFamily: t.fontHeading }}>Move.</p>
          <p className="mt-1 text-[8px] font-semibold text-black/70">Athleisure</p>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-1.5 p-3">
          {['Veste', 'Run'].map((label, i) => (
            <div key={label} className="overflow-hidden" style={{ backgroundColor: t.surface, borderRadius: radius }}>
              <div className="h-10" style={{ background: shot(t, i + 1) }} />
              <p className="px-1.5 py-1 text-[8px] font-semibold">{label}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'beauty') {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center px-4 pt-4 text-center" style={{ backgroundColor: t.background }}>
        <p className="text-[9px] font-semibold uppercase tracking-[0.22em]" style={{ color: t.primary }}>{template.name}</p>
        <p className="mt-1 text-[16px] leading-tight" style={{ fontFamily: t.fontHeading }}>{lead}</p>
        <span className="mt-2 rounded-full px-3 py-1 text-[9px] font-semibold" style={{ backgroundColor: t.primary, color: t.primaryFg }}>{cta}</span>
        <div className="mt-auto grid w-full grid-cols-3 gap-1.5 pb-3 pt-3">
          {['Sérum', 'Parfum', 'Soin'].map((label, i) => (
            <div key={label}>
              <div className="mx-auto h-12 w-12 rounded-full" style={{ background: shot(t, i) }} />
              <p className="mt-1 truncate text-[8px]" style={{ color: t.muted }}>{label}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'course') {
    return (
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-5" style={{ backgroundColor: t.background }}>
        <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: t.primary }}>{template.name}</p>
        <p className="mt-2 max-w-[92%] text-[18px] leading-[1.05]" style={{ fontFamily: t.fontHeading }}>{lead}</p>
        <span className="mt-3 inline-flex w-fit px-2.5 py-1 text-[9px] font-semibold" style={{ backgroundColor: t.primary, color: t.primaryFg, borderRadius: radius }}>{cta}</span>
        <div className="mt-auto grid grid-cols-2 gap-1.5 pb-3">
          {['Module 01', 'Module 02'].map((label, i) => (
            <div key={label} className="border p-2" style={{ borderColor: t.border, backgroundColor: t.surface, borderRadius: radius }}>
              <div className="h-1 w-8" style={{ backgroundColor: t.accent }} />
              <p className="mt-1.5 text-[9px] font-medium">{label}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'split' || kind === 'saas') {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-5">
        <div className="col-span-3 flex flex-col justify-center px-3">
          <p className="text-[8px] font-semibold uppercase tracking-[0.16em]" style={{ color: t.primary }}>{template.nicheLabel}</p>
          <p className="mt-1 text-[15px] font-semibold leading-tight" style={{ fontFamily: t.fontHeading }}>{lead}</p>
          <span className="mt-2 inline-flex w-fit px-2.5 py-1 text-[9px] font-semibold" style={{ backgroundColor: t.primary, color: t.primaryFg, borderRadius: kind === 'saas' ? 999 : radius }}>{cta}</span>
        </div>
        <div className="relative col-span-2" style={{ background: shot(t, 0) }}>
          {kind === 'saas' && <div className="absolute inset-3 border border-white/30 bg-white/10" />}
        </div>
      </div>
    );
  }

  if (kind === 'quiet') {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-between px-4 py-4" style={{ backgroundColor: t.background }}>
        <p className="text-[9px] uppercase tracking-[0.28em]" style={{ color: t.muted }}>{template.nicheLabel}</p>
        <p className="text-[26px] leading-none" style={{ fontFamily: t.fontHeading }}>{template.name}</p>
        <div className="h-16 w-full" style={{ background: shot(t, 0) }} />
      </div>
    );
  }

  if (kind === 'workshop') {
    return (
      <div className="flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
        <ShopBar t={t} name={template.name} links={false} />
        <p className="px-3 pt-3 text-[14px] font-medium" style={{ fontFamily: t.fontHeading }}>Atelier. Pièce par pièce.</p>
        <div className="mt-auto grid grid-cols-3 gap-1.5 p-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-square" style={{ background: shot(t, i), border: `1px solid ${t.border}` }} />
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'jewel') {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center" style={{ backgroundColor: t.background }}>
        <p className="text-[9px] uppercase tracking-[0.32em]" style={{ color: t.accent }}>{template.name}</p>
        <div className="mt-3 h-24 w-24" style={{ background: shot(t, 0), border: `1px solid ${t.accent}` }} />
        <p className="mt-2 text-[11px]" style={{ fontFamily: t.fontHeading }}>Bague signature</p>
        <p className="text-[8px]" style={{ color: t.muted }}>Or champagne</p>
      </div>
    );
  }

  if (kind === 'wine') {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center text-center" style={{ background: shot(t, 0), color: t.primaryFg }}>
        <p className="text-[9px] uppercase tracking-[0.34em]" style={{ color: t.accent }}>Domaine</p>
        <p className="mt-1 text-[22px] uppercase leading-none tracking-[0.14em]" style={{ fontFamily: t.fontHeading }}>{template.name}</p>
        <div className="mt-3 h-px w-8" style={{ backgroundColor: t.accent }} />
        <p className="mt-2 text-[8px] uppercase tracking-[0.18em]">Millésime</p>
      </div>
    );
  }

  if (kind === 'conversion') {
    // Pulse Live — live trust bar + hero + CTA + countdown en miniature.
    // Chaque élément reflète une mécanique de conversion du vrai thème.
    return (
      <div className="flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
        {/* Live trust bar */}
        <div className="flex items-center justify-center gap-1.5 px-2 py-1" style={{ backgroundColor: t.foreground }}>
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </span>
          <span className="text-[7px] font-bold tabular-nums text-emerald-300">237</span>
          <span className="text-[7px] font-medium" style={{ color: t.primaryFg, opacity: 0.7 }}>regardent</span>
        </div>
        {/* Hero mini */}
        <div className="grid flex-1 grid-cols-5 items-center gap-2 px-3 py-3">
          <div className="col-span-3">
            <span className="inline-block px-1.5 py-0.5 text-[6px] font-black uppercase tracking-wider" style={{ backgroundColor: t.accent, color: t.foreground, borderRadius: 999 }}>
              Nouveau
            </span>
            <p className="mt-1.5 text-[13px] font-black leading-[1.05]" style={{ fontFamily: t.fontHeading, color: t.foreground }}>
              Enfin un<br />produit qui tient.
            </p>
            <div className="mt-1.5 flex items-center gap-1">
              <div className="flex">
                {[0, 1, 2, 3, 4].map((i) => (
                  <svg key={i} viewBox="0 0 24 24" fill={t.accent} className="h-1.5 w-1.5">
                    <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" />
                  </svg>
                ))}
              </div>
              <span className="text-[6px] font-bold" style={{ color: t.foreground }}>4.9</span>
            </div>
            <span className="mt-2 inline-flex items-center gap-0.5 px-2 py-1 text-[7px] font-bold" style={{ backgroundColor: t.primary, color: t.primaryFg, borderRadius: radius }}>
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-1.5 w-1.5">
                <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
              </svg>
              J&apos;achète — 49€
            </span>
          </div>
          <div className="relative col-span-2 aspect-square overflow-hidden" style={{ background: shot(t, 0), borderRadius: radius }}>
            <span className="absolute left-1 top-1 rounded-full px-1 py-0.5 text-[6px] font-black" style={{ backgroundColor: t.accent, color: t.foreground }}>
              -35%
            </span>
          </div>
        </div>
        {/* Countdown mini */}
        <div className="flex items-center justify-center gap-1 px-3 py-1.5" style={{ backgroundColor: t.foreground }}>
          <span className="text-[6px] font-semibold uppercase tracking-widest" style={{ color: t.accent }}>Fin dans</span>
          {['02', '14', '33'].map((v) => (
            <span key={v} className="rounded px-1 py-0.5 text-[7px] font-black tabular-nums" style={{ backgroundColor: 'rgba(255,255,255,0.08)', color: t.primaryFg }}>
              {v}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ backgroundColor: t.background }}>
      <ShopBar t={t} name={template.name} />
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 p-2.5">
        {['Drop 01', 'Drop 02'].map((label, i) => (
          <div key={label} className="relative overflow-hidden" style={{ background: shot(t, i), borderRadius: radius }}>
            <span className="absolute left-1.5 top-1.5 px-1 text-[8px] font-bold" style={{ backgroundColor: t.primary, color: t.primaryFg }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}


export function ThemePreviewCard({ template, selected, onUse, onPreview }: CardProps) {
  const t = template.theme;
  const fontsUrl = googleFontsHref(t);

  const swatches = [t.primary, t.accent, t.background, t.foreground];

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow duration-300',
        selected
          ? 'border-primary ring-2 ring-primary/25'
          : 'border-border/70 hover:shadow-[0_16px_40px_-24px_rgba(0,0,0,0.35)]'
      )}
    >
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}

      <button
        type="button"
        onClick={onPreview}
        className="relative flex h-[300px] flex-col overflow-hidden text-left"
        style={{ backgroundColor: t.background, color: t.foreground, fontFamily: t.fontBody }}
        aria-label={`Aperçu du thème ${template.name}`}
      >
        <ThemeShowcase template={template} />
      </button>

      <div className="flex flex-1 flex-col gap-4 border-t border-border/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{template.nicheLabel}</p>
            <div className="mt-0.5 flex items-center gap-2">
              <h3 className="truncate text-base font-semibold tracking-tight">{template.name}</h3>
              {selected && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  <Check className="h-3 w-3" strokeWidth={3} />
                  Actuel
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 pt-0.5" aria-hidden>
            {swatches.map((color, i) => (
              <span
                key={`${color}-${i}`}
                className="-ml-1 h-4 w-4 rounded-full ring-2 ring-card first:ml-0"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPreview}
            className="h-9 gap-1.5 rounded-lg"
          >
            <Eye className="h-3.5 w-3.5" />
            Aperçu
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onUse}
            className="h-9 gap-1.5 rounded-lg gradient-brand text-white"
          >
            {selected ? 'Garder' : 'Choisir'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────
// THEME PREVIEW MODAL — fullscreen mock storefront
// ─────────────────────────────────────────────────────────────────────

interface ModalProps {
  template: StoreThemeTemplate | null;
  onClose: () => void;
  onUse: (tpl: StoreThemeTemplate) => void;
}

const MOCK_PRODUCTS: Record<string, Array<{ name: string; price: string; before?: string; tag?: string }>> = {
  electronics: [
    { name: 'Casque ANC Pro', price: '249 €', before: '329 €', tag: '–24%' },
    { name: 'Smartwatch Lumen X', price: '399 €' },
    { name: 'Enceinte Boom 2', price: '129 €', tag: 'NEW' },
    { name: 'Clavier Mécanique', price: '189 €', before: '229 €' },
    { name: 'Écran 4K 27"', price: '549 €' },
    { name: 'Souris Sans Fil', price: '79 €', tag: 'NEW' },
  ],
  fashion: [
    { name: 'Trench Beige', price: '189 €', before: '249 €', tag: '–24%' },
    { name: 'Robe Midi Soie', price: '149 €' },
    { name: 'Sac Cuir Caramel', price: '329 €' },
    { name: 'Blazer Oversize', price: '219 €', tag: 'NEW' },
    { name: 'Bottines Chelsea', price: '179 €' },
    { name: 'Foulard Soie', price: '69 €' },
  ],
  beauty: [
    { name: 'Sérum Vitamine C', price: '49 €', before: '69 €', tag: '–28%' },
    { name: 'Rouge Mat Velvet', price: '29 €' },
    { name: 'Crème Hydratante', price: '39 €', tag: 'NEW' },
    { name: 'Parfum Iris Nuit', price: '89 €' },
    { name: 'Palette Sunset', price: '59 €' },
    { name: 'Masque Détox', price: '34 €' },
  ],
  general: [
    { name: 'Produit phare', price: '99 €', before: '149 €', tag: '–33%' },
    { name: 'Best-seller', price: '129 €' },
    { name: 'Nouveauté', price: '79 €', tag: 'NEW' },
    { name: 'Édition limitée', price: '199 €' },
  ],
  saas: [
    { name: 'Bundle Pro · 12 mois',  price: '149 €', before: '299 €', tag: '–50%' },
    { name: 'Lifetime Access',        price: '299 €', tag: 'POPULAIRE' },
    { name: 'Plugin Power Pack',      price: '49 €' },
    { name: 'API Starter',            price: '29 €/mois' },
    { name: 'Team License · 5 sièges',price: '199 €' },
    { name: 'Cloud Sync Add-on',      price: '19 €' },
  ],
  coaching: [
    { name: 'Masterclass · 12 modules', price: '197 €', before: '297 €', tag: '–33%' },
    { name: 'Coaching 1-on-1 · 3 mois', price: '997 €' },
    { name: 'Bootcamp · 30 jours',      price: '247 €', tag: 'NEW' },
    { name: 'Membre Premium · 1 an',    price: '397 €' },
    { name: 'Audit stratégique',        price: '149 €' },
    { name: 'Workshop en direct',       price: '79 €' },
  ],
  creators: [
    { name: 'Pack Notion · 24 templates', price: '49 €', before: '99 €', tag: '–50%' },
    { name: 'Figma UI Kit Pro',           price: '79 €' },
    { name: 'Lightroom Presets · 60',     price: '29 €', tag: 'NEW' },
    { name: 'Bundle Pinterest · 100',     price: '39 €' },
    { name: 'Prompts ChatGPT · 250',      price: '19 €' },
    { name: 'Webflow Template · SaaS',    price: '89 €' },
  ],
  ebooks: [
    { name: 'Le Guide Complet (PDF)',    price: '19 €', before: '39 €', tag: '–50%' },
    { name: 'Workbook · 80 pages',        price: '14 €' },
    { name: 'Bundle 3 ebooks',            price: '39 €', tag: 'POPULAIRE' },
    { name: 'Audio + PDF · 2h',           price: '24 €' },
    { name: 'Notion Tracker',             price: '9 €' },
    { name: 'Pack Checklist · 12',        price: '12 €' },
  ],
};

const STORE_NAMES: Record<string, string> = {
  electronics: 'NEXIA',
  fashion: 'Atelier 12',
  beauty: 'Maison Pétale',
  general: 'Ma boutique',
  saas: 'Pulse Lab',
  coaching: 'Académie Sage',
  creators: 'Studio Indigo',
  ebooks: 'Lumen Books',
};

// 3 fake reviews per niche so every theme preview shows real-looking
// testimonials instead of a placeholder block. Keep them short — the
// preview card is narrow.
const MOCK_TESTIMONIALS: Record<string, Array<{ author: string; role?: string; rating: number; content: string }>> = {
  electronics: [
    { author: 'Yannick R.',  role: 'Paris',     rating: 5, content: "Casque livré en 24h, son incroyable. Le pack arrive nickel, ça change des marketplaces." },
    { author: 'Sophie B.',   role: 'Lyon',      rating: 5, content: "J'ai pris la montre. Interface super claire, support qui répond en 10 minutes." },
    { author: 'Karim D.',    role: 'Marseille', rating: 4, content: "Très bon rapport qualité-prix. Petit bémol sur l'autonomie mais rien de rédhibitoire." },
  ],
  fashion: [
    { author: 'Inès M.',     role: 'Bordeaux',  rating: 5, content: "Pièces magnifiques, coupes impeccables. La robe en soie tombe parfaitement." },
    { author: 'Léa K.',      role: 'Toulouse',  rating: 5, content: "Le sac est devenu mon préféré. Cuir souple, finitions superbes, je recommande à 100%." },
    { author: 'Camille P.',  role: 'Nantes',    rating: 5, content: "Service client au top, échange ultra simple. Je commande déjà la 2ᵉ pièce." },
  ],
  beauty: [
    { author: 'Amélie F.',   role: 'Lille',     rating: 5, content: "Le sérum a transformé ma peau en 3 semaines. Texture légère, pas grasse du tout." },
    { author: 'Nora S.',     role: 'Strasbourg',rating: 5, content: "Le parfum tient toute la journée et les compliments pleuvent. Mon nouveau go-to." },
    { author: 'Lucie V.',    role: 'Rennes',    rating: 4, content: "Belle palette, pigmentation au top. Emballage soigné, ça fait plaisir." },
  ],
  general: [
    { author: 'Marc T.',     role: 'Client',    rating: 5, content: "Livraison rapide, produit exactement comme décrit. Rien à redire." },
    { author: 'Julie L.',    role: 'Cliente',   rating: 5, content: "Achat facile, service réactif. Je recommande sans hésiter." },
    { author: 'Hugo B.',     role: 'Client',    rating: 4, content: "Très satisfait. Le rapport qualité-prix est excellent." },
  ],
  saas: [
    { author: 'Thomas R.',   role: 'CTO',       rating: 5, content: "Setup en 5 minutes, ça remplace 3 outils chez nous. ROI immédiat." },
    { author: 'Alice M.',    role: 'Product',   rating: 5, content: "L'API est ultra propre, la doc top. Mon équipe l'a adopté instantanément." },
    { author: 'David K.',    role: 'Founder',   rating: 5, content: "Lifetime deal qui se rentabilise en 2 mois. Aucun regret." },
  ],
  coaching: [
    { author: 'Sandra P.',   role: 'Solopreneur',rating: 5, content: "La masterclass m'a fait gagner 6 mois. Méthode claire, exemples concrets." },
    { author: 'Karim B.',    role: 'Freelance',  rating: 5, content: "Coaching 1-on-1 qui change tout. J'ai doublé mes tarifs en 3 mois." },
    { author: 'Émilie D.',   role: 'Indépendante',rating: 5, content: "Le bootcamp est intense mais transformateur. Communauté incroyable en plus." },
  ],
  creators: [
    { author: 'Romain L.',   role: 'Designer',  rating: 5, content: "Pack Notion qui fait gagner des heures. Templates pensés pour vraiment être utilisés." },
    { author: 'Naïma H.',    role: 'Photographe',rating: 5, content: "Les presets Lightroom donnent direct un look pro. Mes clients adorent." },
    { author: 'Maxence T.',  role: 'Dev',       rating: 4, content: "UI Kit Figma très complet. Petite courbe d'apprentissage mais ça vaut le coup." },
  ],
  ebooks: [
    { author: 'Sarah G.',    role: 'Lectrice',  rating: 5, content: "Guide super bien écrit, je suis revenue dessus plusieurs fois. Vraiment pratique." },
    { author: 'Antoine R.',  role: 'Lecteur',   rating: 5, content: "Le workbook complète parfaitement le PDF. J'ai appliqué et vu des résultats." },
    { author: 'Marie F.',    role: 'Lectrice',  rating: 5, content: "Le bundle vaut chaque centime. Les checklists sont devenues mes outils du quotidien." },
  ],
};

// ── Modal mock — hero, mirrors the storefront's per-theme layout variants ──
function ModalHeroPattern({ t }: { t: ThemeTokens }) {
  if (t.pattern === 'grid') {
    return (
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage: `linear-gradient(${t.border} 1px, transparent 1px), linear-gradient(90deg, ${t.border} 1px, transparent 1px)`,
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 70%)',
        }}
        aria-hidden
      />
    );
  }
  if (t.pattern === 'mesh') {
    return (
      <>
        <div className="pointer-events-none absolute -left-32 -top-24 h-96 w-96 rounded-full blur-3xl opacity-50" style={{ backgroundColor: t.gradientFrom }} aria-hidden />
        <div className="pointer-events-none absolute -right-24 top-12 h-80 w-80 rounded-full blur-3xl opacity-40" style={{ backgroundColor: t.gradientTo }} aria-hidden />
      </>
    );
  }
  return null;
}

function ModalCta({ t, label }: { t: ThemeTokens; label: string }) {
  return (
    <span
      className="inline-flex h-11 items-center gap-2 px-6 text-sm font-semibold"
      style={{
        background: t.style === 'tech' ? `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})` : t.primary,
        color: t.primaryFg,
        borderRadius: t.borderRadius === 'none' ? '0' : '999px',
        boxShadow:
          t.shadow === 'glow'
            ? `0 8px 32px ${hexA(t.primary, 0.45)}`
            : t.shadow === 'soft'
              ? `0 12px 28px ${hexA(t.primary, 0.25)}`
              : `0 2px 0 ${t.primary}`,
      }}
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </span>
  );
}

function ModalHero({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const hl = t.layout?.hero || 'centered';
  const headline = nicheHeadline(template.niche);
  const sub = nicheLongSub(template.niche);
  const radius = RADIUS_PX[t.borderRadius];
  const titleSize =
    t.fontDisplaySize === 'xlarge' ? 'text-4xl sm:text-5xl' :
    t.fontDisplaySize === 'large'  ? 'text-3xl sm:text-5xl' : 'text-3xl sm:text-4xl';

  if (hl === 'fullbleed') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: t.surfaceMuted }}>
        <ModalHeroPattern t={t} />
        <div className="relative mx-auto max-w-5xl px-6 py-8 sm:py-10">
          <div className="mb-5 inline-flex items-center gap-2 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ backgroundColor: t.primary, color: t.primaryFg }}>
            Nouvelle collection
          </div>
          <h1 className={`${titleSize} max-w-3xl font-black uppercase leading-[0.92] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>
            {headline}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed" style={{ color: t.muted }}>{sub}</p>
          <div className="mt-7"><ModalCta t={t} label="Voir les produits" /></div>
        </div>
      </section>
    );
  }

  if (hl === 'editorial') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: t.background }}>
        <div className="relative mx-auto max-w-5xl px-6 py-8 sm:py-10">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div>
              <div className="mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ color: t.accent }}>
                <span className="h-px w-10" style={{ backgroundColor: t.accent }} />
                Maison & collection
              </div>
              <h1 className={`${titleSize} font-bold leading-[0.95] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>
                {headline}
              </h1>
            </div>
            <p className="max-w-sm border-l pl-5 text-base leading-relaxed" style={{ color: t.muted, borderColor: t.border }}>{sub}</p>
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <ModalCta t={t} label="Découvrir" />
            <span className="text-sm font-medium underline underline-offset-4" style={{ color: t.foreground }}>Voir le catalogue</span>
          </div>
        </div>
      </section>
    );
  }

  if (hl === 'split') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: t.background }}>
        <ModalHeroPattern t={t} />
        <div className="relative mx-auto grid max-w-5xl gap-8 px-6 py-8 lg:grid-cols-2 lg:items-center">
          <div>
            <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: t.border, color: t.primary, backgroundColor: hexA(t.surface, 0.6) }}>
              <Sparkles className="h-3 w-3" />
              Nouvelle collection
            </div>
            <h1 className={`${titleSize} font-bold leading-[1.05] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>
              {headline}
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed" style={{ color: t.muted }}>{sub}</p>
            <div className="mt-7"><ModalCta t={t} label="Découvrir" /></div>
          </div>
          <div
            className="relative aspect-[5/3] overflow-hidden"
            style={{ borderRadius: radius, background: `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})` }}
          >
            <div className="absolute left-6 top-6 h-20 w-20 rounded-2xl" style={{ backgroundColor: hexA(t.surface, 0.55) }} aria-hidden />
            <div className="absolute bottom-8 right-8 h-28 w-28 rounded-full" style={{ backgroundColor: hexA(t.background, 0.35) }} aria-hidden />
            <div className="absolute inset-x-6 bottom-6 rounded-xl p-4" style={{ backgroundColor: hexA(t.surface, 0.85), borderRadius: radius }}>
              <div className="h-2 w-2/3 rounded-full" style={{ backgroundColor: t.foreground, opacity: 0.7 }} />
              <div className="mt-2 h-2 w-1/3 rounded-full" style={{ backgroundColor: t.primary }} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (hl === 'minimal') {
    return (
      <section className="relative" style={{ backgroundColor: t.background }}>
        <div className="mx-auto max-w-5xl px-6 py-8 sm:py-10">
          <div className="mb-6 text-[11px] font-bold uppercase tracking-[0.35em]" style={{ color: t.muted }}>
            Nouvelle collection
          </div>
          <h1 className={`${titleSize} max-w-3xl font-extrabold leading-[1] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>
            {headline}
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed" style={{ color: t.muted }}>{sub}</p>
          <div className="mt-8"><ModalCta t={t} label="Parcourir" /></div>
          <div className="mt-12 h-px w-full" style={{ backgroundColor: t.border }} />
        </div>
      </section>
    );
  }

  if (hl === 'catalog') {
    return (
      <section style={{ backgroundColor: t.background }}>
        <div className="border-b px-6 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ borderColor: t.border, backgroundColor: t.surfaceMuted, color: t.muted }}>
          Paiement à la livraison · Livraison à domicile · Service client
        </div>
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: t.primary }}>Nouvelle collection</p>
            <h1 className={`${titleSize} mt-2 font-bold leading-[1.05] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>{headline}</h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed" style={{ color: t.muted }}>{sub}</p>
          </div>
          <ModalCta t={t} label="Voir le catalogue" />
        </div>
      </section>
    );
  }

  if (hl === 'offer') {
    return (
      <section style={{ backgroundColor: t.background }}>
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-6 py-12 md:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: t.accent }}>Nouvelle collection</p>
            <h1 className={`${titleSize} mt-3 font-extrabold leading-[1.02] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>{headline}</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: t.muted }}>{sub}</p>
            <div className="mt-6"><ModalCta t={t} label="Commander" /></div>
            <p className="mt-4 text-[11px] font-semibold" style={{ color: t.foreground }}>Paiement à la livraison · Livraison à domicile · Service client</p>
          </div>
          <div className="overflow-hidden border" style={{ borderColor: t.border, borderRadius: radius, backgroundColor: t.surface }}>
            <div className="aspect-[5/3]" style={{ background: `linear-gradient(160deg, ${t.gradientFrom}, ${t.gradientTo})` }} />
            <div className="flex items-center justify-between p-4">
              <div className="h-2 w-1/2 rounded" style={{ backgroundColor: t.foreground, opacity: 0.7 }} />
              <div className="h-2 w-16 rounded" style={{ backgroundColor: t.primary }} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // centered
  return (
    <section className="relative overflow-hidden" style={{ backgroundColor: t.background }}>
      <ModalHeroPattern t={t} />
      <div className="relative mx-auto max-w-5xl px-6 py-8 sm:py-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: t.border, color: t.foreground, backgroundColor: hexA(t.surface, 0.6) }}>
            <Sparkles className="h-3 w-3" />
            Nouvelle collection
          </div>
          <h1 className={`${titleSize} font-bold leading-[1.05] tracking-tight`} style={{ fontFamily: t.fontHeading, color: t.foreground }}>
            {headline}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: t.muted }}>{sub}</p>
          <div className="mt-7 flex justify-center"><ModalCta t={t} label="Découvrir" /></div>
        </div>
      </div>
    </section>
  );
}

// ── Modal mock — products grid, layout-aware columns + card style ──
const MODAL_GRID_COLS: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
};

function ModalProductGrid({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const products = (MOCK_PRODUCTS[template.niche] || MOCK_PRODUCTS.general).slice(0, 6);
  const radius = RADIUS_PX[t.borderRadius];
  const cardStyle = t.layout?.productCard || 'classic';
  const cols = t.layout?.gridColumns || 3;
  const uppercase = t.layout?.nav === 'bold';
  const shopHead = t.layout?.hero === 'catalog' || t.layout?.hero === 'offer';
  const leftAlign = t.layout?.hero === 'editorial' || t.layout?.hero === 'minimal' || shopHead;
  const gridClass = MODAL_GRID_COLS[cols] || MODAL_GRID_COLS[3];

  return (
    <section style={{ backgroundColor: t.background }}>
      <div className="mx-auto max-w-5xl px-6 py-14">
        <div className={`mb-8 ${leftAlign ? '' : 'text-center'}`}>
          {leftAlign && !shopHead && (
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: t.accent }}>
              — Sélection
            </div>
          )}
          <h2
            className={`text-2xl font-bold tracking-tight sm:text-3xl ${uppercase ? 'uppercase' : ''}`}
            style={{ fontFamily: t.fontHeading, color: t.foreground }}
          >
            Nos produits
          </h2>
        </div>
        <div className={`grid gap-5 ${gridClass}`}>
          {products.map((p, i) => {
            const fill =
              i % 3 === 0 ? `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})` : t.surfaceMuted;
            const tag = p.tag && (
              <span
                className="absolute left-3 top-3 px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: t.primary, color: t.primaryFg, borderRadius: t.borderRadius === 'none' ? '0' : '999px' }}
              >
                {p.tag}
              </span>
            );

            if (cardStyle === 'overlay') {
              return (
                <div key={i} className="group relative aspect-[4/5] overflow-hidden" style={{ borderRadius: radius, background: fill }}>
                  <div className="absolute inset-x-0 bottom-0 h-2/5" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.82), rgba(0,0,0,0))' }} aria-hidden />
                  {tag}
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <h3 className="line-clamp-2 break-words text-sm font-bold uppercase leading-snug tracking-tight text-white" style={{ fontFamily: t.fontHeading }}>{p.name}</h3>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-bold" style={{ color: t.primary }}>{p.price}</span>
                      {p.before && <span className="text-xs text-white/60 line-through">{p.before}</span>}
                    </div>
                  </div>
                </div>
              );
            }

            if (cardStyle === 'editorial') {
              return (
                <div key={i} className="group block">
                  <div className="relative aspect-[3/4]" style={{ background: fill }}>{tag}</div>
                  <div className="pt-3">
                    <h3 className="text-base font-medium leading-snug" style={{ fontFamily: t.fontHeading, color: t.foreground }}>{p.name}</h3>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-bold" style={{ color: t.primary }}>{p.price}</span>
                      {p.before && <span className="text-xs line-through" style={{ color: t.muted }}>{p.before}</span>}
                    </div>
                  </div>
                </div>
              );
            }

            if (cardStyle === 'minimal') {
              return (
                <div key={i} className="group block overflow-hidden" style={{ borderRadius: radius, border: `1px solid ${t.border}`, backgroundColor: t.surface }}>
                  <div className="relative aspect-square" style={{ background: fill }}>{tag}</div>
                  <div className="px-3 py-2.5">
                    <h3 className="truncate text-sm font-semibold tracking-tight" style={{ color: t.foreground }}>{p.name}</h3>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-bold" style={{ color: t.primary }}>{p.price}</span>
                      {p.before && <span className="text-xs line-through" style={{ color: t.muted }}>{p.before}</span>}
                    </div>
                  </div>
                </div>
              );
            }

            // classic
            return (
              <div
                key={i}
                className="group block overflow-hidden border transition-transform hover:-translate-y-1"
                style={{
                  backgroundColor: t.surface,
                  borderColor: t.border,
                  borderRadius: radius,
                  boxShadow:
                    t.shadow === 'glow'
                      ? `0 4px 24px ${hexA(t.primary, 0.15)}`
                      : t.shadow === 'soft'
                        ? '0 6px 16px rgba(0,0,0,0.04)'
                        : '0 1px 0 rgba(0,0,0,0.05)',
                }}
              >
                <div className="relative aspect-square" style={{ background: fill }}>{tag}</div>
                <div className="p-4">
                  <h3 className="text-sm font-semibold tracking-tight" style={{ fontFamily: t.fontBody, color: t.foreground }}>{p.name}</h3>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="font-bold" style={{ color: t.primary }}>{p.price}</span>
                    {p.before && <span className="text-xs line-through" style={{ color: t.muted }}>{p.before}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── Modal mock — customer testimonials ───────────────────────────────
function ModalTestimonials({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const items = (MOCK_TESTIMONIALS[template.niche] || MOCK_TESTIMONIALS.general).slice(0, 3);
  const radius = RADIUS_PX[t.borderRadius];
  const uppercase = t.layout?.nav === 'bold';
  const leftAlign = t.layout?.hero === 'editorial' || t.layout?.hero === 'minimal';

  return (
    <section className="border-t" style={{ borderColor: t.border, backgroundColor: t.surfaceMuted }}>
      <div className="mx-auto max-w-5xl px-6 py-14">
        <div className={`mb-8 ${leftAlign ? '' : 'text-center'}`}>
          {leftAlign && (
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: t.accent }}>
              — Avis clients
            </div>
          )}
          <h2
            className={`text-2xl font-bold tracking-tight sm:text-3xl ${uppercase ? 'uppercase' : ''}`}
            style={{ fontFamily: t.fontHeading, color: t.foreground }}
          >
            Ils nous font confiance
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {items.map((r, i) => (
            <div
              key={i}
              className="flex flex-col gap-3 border p-4"
              style={{
                backgroundColor: t.surface,
                borderColor: t.border,
                borderRadius: radius,
                boxShadow: t.shadow === 'glow'
                  ? `0 4px 16px ${hexA(t.primary, 0.10)}`
                  : t.shadow === 'soft'
                    ? '0 2px 8px rgba(0,0,0,0.04)'
                    : 'none',
              }}
            >
              <div className="flex items-center gap-1" aria-label={`${r.rating} étoiles sur 5`}>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className="h-3.5 w-3.5"
                    style={{ color: idx < r.rating ? t.primary : t.border, fill: idx < r.rating ? t.primary : 'transparent' }}
                  />
                ))}
              </div>
              <p className="text-sm leading-relaxed" style={{ color: t.foreground, fontFamily: t.fontBody }}>
                « {r.content} »
              </p>
              <div className="mt-auto flex items-center gap-2.5 pt-2" style={{ borderTop: `1px solid ${t.border}` }}>
                <div
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold"
                  style={{ background: `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})`, color: '#fff' }}
                  aria-hidden
                >
                  {r.author.split(' ').map((s) => s[0]).join('').slice(0, 2)}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-semibold" style={{ color: t.foreground }}>{r.author}</div>
                  {r.role && (
                    <div className="truncate text-[11px]" style={{ color: t.muted }}>{r.role}</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Modal mock — top announcement bar (promo strip above navbar) ────
function ModalAnnouncementBar({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const msg = template.forStoreTypes.includes('digital')
    ? 'Black Week — 30% sur tous les bundles · Code BFCM30'
    : 'Livraison offerte dès 50€ · Retours gratuits sous 30 jours';
  return (
    <div
      className="border-b"
      style={{
        background: `linear-gradient(90deg, ${t.gradientFrom}, ${t.gradientTo})`,
        color: t.primaryFg,
        borderColor: t.border,
      }}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 px-6 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
        <Sparkles className="h-3 w-3" />
        {msg}
      </div>
    </div>
  );
}

// ── Modal mock — 3 highlighted "best-seller" cards above the main grid ──
function ModalFeaturedRow({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const radius = RADIUS_PX[t.borderRadius];
  const items = (MOCK_PRODUCTS[template.niche] || MOCK_PRODUCTS.general).slice(0, 3);
  const leftAlign = t.layout?.hero === 'editorial' || t.layout?.hero === 'minimal';
  const uppercase = t.layout?.nav === 'bold';

  return (
    <section className="border-b" style={{ borderColor: t.border, backgroundColor: t.background }}>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className={`mb-7 flex items-end justify-between gap-4 ${leftAlign ? '' : 'flex-col text-center'}`}>
          <div className={leftAlign ? '' : 'mx-auto'}>
            <div
              className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.25em]"
              style={{ color: t.accent }}
            >
              ★ Best-sellers de la semaine
            </div>
            <h2
              className={`text-2xl font-bold tracking-tight sm:text-3xl ${uppercase ? 'uppercase' : ''}`}
              style={{ fontFamily: t.fontHeading, color: t.foreground }}
            >
              Coup de cœur clients
            </h2>
          </div>
          {leftAlign && (
            <span
              className="text-xs font-semibold underline underline-offset-4"
              style={{ color: t.primary }}
            >
              Tout voir →
            </span>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {items.map((p, i) => {
            const fill =
              i === 0 ? `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})`
                : i === 1 ? t.surfaceMuted
                : `linear-gradient(160deg, ${t.accent}, ${t.primary})`;
            return (
              <div
                key={i}
                className="group relative overflow-hidden border transition-transform hover:-translate-y-1"
                style={{
                  backgroundColor: t.surface,
                  borderColor: t.border,
                  borderRadius: radius,
                  boxShadow:
                    t.shadow === 'glow' ? `0 6px 32px ${hexA(t.primary, 0.18)}`
                    : t.shadow === 'soft' ? '0 8px 24px rgba(0,0,0,0.06)'
                    : '0 1px 0 rgba(0,0,0,0.05)',
                }}
              >
                <div className="relative aspect-[4/3]" style={{ background: fill }}>
                  <span
                    className="absolute left-3 top-3 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: t.surface,
                      color: t.foreground,
                      borderRadius: t.borderRadius === 'none' ? '0' : '999px',
                    }}
                  >
                    <Star className="h-3 w-3" fill={t.primary} stroke={t.primary} />
                    Best
                  </span>
                  {p.tag && (
                    <span
                      className="absolute right-3 top-3 px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: t.primary,
                        color: t.primaryFg,
                        borderRadius: t.borderRadius === 'none' ? '0' : '999px',
                      }}
                    >
                      {p.tag}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3
                    className="text-base font-semibold leading-tight tracking-tight"
                    style={{ fontFamily: t.fontHeading, color: t.foreground }}
                  >
                    {p.name}
                  </h3>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="font-bold" style={{ color: t.primary }}>{p.price}</span>
                      {p.before && <span className="text-xs line-through" style={{ color: t.muted }}>{p.before}</span>}
                    </div>
                    <span
                      className="grid h-7 w-7 place-items-center"
                      style={{
                        backgroundColor: t.primary,
                        color: t.primaryFg,
                        borderRadius: t.borderRadius === 'none' ? '0' : '999px',
                      }}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── Modal mock — final CTA banner just above the footer ─────────────
// ── Modal mock — section vidéo (cadre + paragraphe à côté) ──
function ModalVideo({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const radius = RADIUS_PX[t.borderRadius];
  return (
    <section className="border-t" style={{ borderColor: t.border, backgroundColor: t.surfaceMuted }}>
      <div className="mx-auto max-w-5xl px-6 py-14">
        <div className="grid items-center gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div
            className="relative grid aspect-video w-full place-items-center overflow-hidden"
            style={{ borderRadius: radius, backgroundColor: t.surface, border: `1px solid ${t.border}` }}
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: `linear-gradient(135deg, ${t.gradientFrom}22, ${t.gradientTo}22)` }}
              aria-hidden
            />
            <span className="relative grid h-14 w-14 place-items-center rounded-full" style={{ backgroundColor: t.primary, color: t.primaryFg }}>
              <Play className="h-5 w-5" />
            </span>
          </div>
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: t.muted }}>
              Vidéo
            </div>
            <h3 className="text-2xl font-bold leading-tight sm:text-3xl" style={{ fontFamily: t.fontHeading, color: t.foreground }}>
              Notre histoire
            </h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: t.muted }}>
              Présente ta marque, ton savoir-faire ou ton produit en vidéo — un lien YouTube, Vimeo ou un fichier suffit.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ModalCtaBanner({ template }: { template: StoreThemeTemplate }) {
  const t = template.theme;
  const radius = RADIUS_PX[t.borderRadius];
  const isDigital = template.forStoreTypes.includes('digital');

  return (
    <section className="border-t" style={{ borderColor: t.border, backgroundColor: t.background }}>
      <div className="mx-auto max-w-5xl px-6 py-14">
        <div
          className="relative overflow-hidden p-8 sm:p-12"
          style={{
            background: `linear-gradient(135deg, ${t.gradientFrom}, ${t.gradientTo})`,
            borderRadius: radius,
          }}
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-12 -left-8 h-44 w-44 rounded-full bg-black/15 blur-3xl" aria-hidden />
          <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: t.primaryFg, opacity: 0.85 }}>
                ★ Offre limitée
              </div>
              <h3
                className="text-2xl font-bold leading-tight sm:text-3xl"
                style={{ fontFamily: t.fontHeading, color: t.primaryFg }}
              >
                {isDigital ? 'Débloque le bundle complet aujourd\'hui' : 'Prêt à commander ta sélection ?'}
              </h3>
              <p className="mt-2 max-w-md text-sm" style={{ color: t.primaryFg, opacity: 0.85 }}>
                {isDigital
                  ? 'Accès instantané, mises à jour à vie, garantie satisfait ou remboursé 14 jours.'
                  : 'Livraison rapide, paiement à la livraison disponible, satisfait ou remboursé sous 30 jours.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <span
                className="inline-flex h-11 items-center gap-2 px-6 text-sm font-bold"
                style={{
                  backgroundColor: t.surface,
                  color: t.foreground,
                  borderRadius: t.borderRadius === 'none' ? '0' : '999px',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.20)',
                }}
              >
                {isDigital ? 'Acheter le bundle' : 'Commander maintenant'}
                <ArrowRight className="h-4 w-4" />
              </span>
              <span
                className="inline-flex h-11 items-center px-6 text-sm font-semibold underline underline-offset-4"
                style={{ color: t.primaryFg, opacity: 0.9 }}
              >
                Voir tous les produits
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Modal mock — proper multi-column footer (links, social, legal) ──
function ModalFooter({ template, storeName }: { template: StoreThemeTemplate; storeName: string }) {
  const t = template.theme;
  const columns = [
    { title: 'Boutique', links: ['Tous les produits', 'Nouveautés', 'Meilleures ventes', 'Promotions'] },
    { title: 'Support', links: ['Contact', 'FAQ', 'Livraison', 'Retours'] },
    { title: 'Maison', links: ['À propos', 'Histoire', 'Engagements', 'Partenariats'] },
    { title: 'Légal', links: ['CGV', 'Mentions légales', 'Confidentialité', 'Cookies'] },
  ];
  return (
    <footer
      className="border-t"
      style={{ borderColor: t.border, backgroundColor: t.surfaceMuted, color: t.muted }}
    >
      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <span
              className="text-xl font-bold tracking-tight"
              style={{ fontFamily: t.fontHeading, color: t.foreground }}
            >
              {storeName}
            </span>
            <p className="mt-3 max-w-xs text-xs leading-relaxed">
              Une marque indépendante qui met la qualité, le service et la transparence
              au cœur de chaque commande.
            </p>
            <div className="mt-4 flex gap-2">
              {['IG', 'TT', 'FB', 'YT'].map((s) => (
                <span
                  key={s}
                  className="grid h-8 w-8 place-items-center text-[10px] font-bold"
                  style={{
                    backgroundColor: t.surface,
                    color: t.foreground,
                    border: `1px solid ${t.border}`,
                    borderRadius: t.borderRadius === 'none' ? '0' : '999px',
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <div
                className="mb-3 text-[11px] font-semibold uppercase tracking-[0.15em]"
                style={{ color: t.foreground }}
              >
                {col.title}
              </div>
              <ul className="space-y-1.5 text-xs">
                {col.links.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div
          className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-[11px]"
          style={{ borderColor: t.border }}
        >
          <span>© 2026 {storeName}. Tous droits réservés. · Créé par FlexioPage</span>
          <span className="flex items-center gap-2">
            <span>Paiements sécurisés</span>
            {['VISA', 'MC', 'PAYPAL', 'COD'].map((p) => (
              <span
                key={p}
                className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                style={{
                  backgroundColor: t.surface,
                  color: t.muted,
                  border: `1px solid ${t.border}`,
                }}
              >
                {p}
              </span>
            ))}
          </span>
        </div>
      </div>
    </footer>
  );
}

export function ThemePreviewModal({ template, onClose, onUse }: ModalProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalRoot(document.body);
  }, []);

  // Lock scroll via gestionnaire partagé + Escape pour fermer.
  useEffect(() => {
    if (!template) return;
    const releaseLock = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      releaseLock();
      window.removeEventListener('keydown', onKey);
    };
  }, [template, onClose]);

  // The wizard sits inside an animated parent (transform), so a nested
  // `fixed` modal lands in the page and the seller has to scroll to find it.
  // Reset the storefront to the top every time a theme opens.
  useEffect(() => {
    scrollerRef.current?.scrollTo(0, 0);
  }, [template?.id]);

  if (!template || !portalRoot) return null;
  const t = template.theme;
  const fontsUrl = googleFontsHref(t);
  const storeName = STORE_NAMES[template.niche] || STORE_NAMES.general;

  return createPortal(
    <>
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label={`Aperçu du thème ${template.name}`}
      >
        <div
          className="relative flex h-[min(900px,calc(100dvh-1.5rem))] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-card shadow-2xl"
          onClick={(e) => e.stopPropagation()}
          // The preview is a mock storefront in French — force LTR so the
          // toolbar and content render consistently even when the seller's
          // dashboard is in Arabic/RTL.
          dir="ltr"
        >
          {/* Modal toolbar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-card/80 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-5 sm:py-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-lg gradient-brand text-white shadow-md shadow-primary/25 sm:grid">
                <Eye className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold tracking-tight">
                  Aperçu — {template.name}
                </h2>
                <p className="truncate text-xs text-muted-foreground">{template.nicheLabel} · {template.tagline}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Button
                type="button"
                onClick={() => { onUse(template); onClose(); }}
                className="h-9 gap-1.5 rounded-lg gradient-brand px-2.5 text-white shadow-md shadow-primary/25 sm:px-4"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                <span className="hidden sm:inline">Utiliser ce thème</span>
                <span className="sm:hidden">Utiliser</span>
              </Button>
              <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Fermer" className="h-9 w-9 shrink-0">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Mock storefront body
              `overscroll-contain` isole le scroll pour éviter que sur mobile
              iOS le geste UP ne « chaîne » vers le body (verrouillé via
              `lockBodyScroll()`) — ce qui bloquait le scroll de la preview. */}
          <div
            ref={scrollerRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y"
            style={tokensToCssVars(t)}
            dir="ltr"
          >
            {/* ANNOUNCEMENT BAR — top promo strip */}
            <ModalAnnouncementBar template={template} />

            {/* HEADER */}
            <header
              className="sticky top-0 z-10 border-b backdrop-blur-xl"
              style={{ borderColor: t.border, backgroundColor: hexA(t.background, 0.85) }}
            >
              <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
                <span
                  className="text-lg font-bold tracking-tight"
                  style={{
                    fontFamily: t.fontHeading,
                    color: t.foreground,
                    letterSpacing: t.layout?.nav === 'bold' ? '0.08em' : '0',
                  }}
                >
                  {t.layout?.nav === 'bold' ? storeName.toUpperCase() : storeName}
                </span>
                <div className="flex items-center gap-5 text-xs" style={{ color: t.muted }}>
                  <span>Boutique</span>
                  <span>Nouveautés</span>
                  <span>À propos</span>
                  <span>Contact</span>
                </div>
                <span
                  className="grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold"
                  style={{ backgroundColor: t.primary, color: t.primaryFg }}
                >
                  2
                </span>
              </div>
            </header>

            {/* HERO — mirrors the storefront's per-theme layout variants */}
            <ModalHero template={template} />

            {/* TRUST STRIP */}
            <section className="border-y" style={{ borderColor: t.border, backgroundColor: t.surfaceMuted }}>
              <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 px-6 py-6 text-xs sm:grid-cols-4">
                {(template.forStoreTypes.includes('digital')
                  ? [
                      { Icon: Zap,          label: 'Accès instantané' },
                      { Icon: ShieldCheck,  label: 'Paiement sécurisé' },
                      { Icon: Clock,        label: 'Accès à vie' },
                      { Icon: Star,         label: 'Note 4.9 / 5' },
                    ]
                  : [
                      { Icon: Truck,        label: 'Livraison gratuite' },
                      { Icon: ShieldCheck,  label: 'Paiement sécurisé' },
                      { Icon: Heart,        label: 'Retours 30 jours' },
                      { Icon: Star,         label: 'Note 4.9 / 5' },
                    ]
                ).map((it, i) => (
                  <div key={i} className="flex items-center gap-2.5" style={{ color: t.muted }}>
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
                      style={{ backgroundColor: t.surface, border: `1px solid ${t.border}`, color: t.primary }}
                    >
                      <it.Icon className="h-4 w-4" />
                    </span>
                    <span className="font-medium" style={{ color: t.foreground }}>{it.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* FEATURED / BEST-SELLERS — 3 big highlighted cards */}
            <ModalFeaturedRow template={template} />

            {/* PRODUCTS GRID — layout-aware columns + card style */}
            <ModalProductGrid template={template} />

            {/* TESTIMONIALS — mock customer reviews so the seller sees what
                a populated "Avis clients" section will look like */}
            <ModalTestimonials template={template} />

            {/* VIDEO — cadre vidéo + paragraphe (section dispo sur tous les thèmes) */}
            <ModalVideo template={template} />

            {/* CTA BANNER — final conversion strip before footer */}
            <ModalCtaBanner template={template} />

            {/* FOOTER — multi-column shop footer */}
            <ModalFooter template={template} storeName={storeName} />
          </div>
        </div>
      </div>
    </>,
    portalRoot,
  );
}

// ─────────────────────────────────────────────────────────────────────
// GRID — opens the modal locally
// ─────────────────────────────────────────────────────────────────────

interface GridProps {
  templates: StoreThemeTemplate[];
  selectedId?: string;
  onSelect: (t: StoreThemeTemplate) => void;
}

export function ThemePreviewGrid({ templates, selectedId, onSelect }: GridProps) {
  const [previewing, setPreviewing] = useState<StoreThemeTemplate | null>(null);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((tpl) => (
          <ThemePreviewCard
            key={tpl.id}
            template={tpl}
            selected={selectedId === tpl.id}
            onUse={() => onSelect(tpl)}
            onPreview={() => setPreviewing(tpl)}
          />
        ))}
      </div>
      <ThemePreviewModal
        template={previewing}
        onClose={() => setPreviewing(null)}
        onUse={(tpl) => onSelect(tpl)}
      />
    </>
  );
}

export type { ThemeTokens };

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

function nicheHeadline(niche: string): string {
  switch (niche) {
    case 'electronics': return 'Tech qui fait la différence.';
    case 'fashion':     return 'L\'élégance au quotidien.';
    case 'beauty':      return 'Révèle ton éclat.';
    case 'saas':        return 'Ship faster. Build better.';
    case 'coaching':    return 'Apprends. Progresse. Transforme.';
    case 'creators':    return 'Outils premium pour créateurs.';
    case 'ebooks':      return 'Lis, applique, transforme.';
    default:            return 'Bienvenue.';
  }
}
function nicheSub(niche: string): string {
  switch (niche) {
    case 'electronics': return 'Smartphones, audio, gaming.';
    case 'fashion':     return 'Nouvelle collection automne.';
    case 'beauty':      return 'Soin · Parfum · Maquillage';
    case 'saas':        return 'Apps · API · automatisations.';
    case 'coaching':    return 'Cours · coaching · communauté.';
    case 'creators':    return 'Templates · presets · packs.';
    case 'ebooks':      return 'Ebooks · guides · PDF.';
    default:            return 'Une boutique propre.';
  }
}
function nicheLongSub(niche: string): string {
  switch (niche) {
    case 'electronics':
      return 'Des produits sélectionnés pour leurs performances. Audio, gaming, accessoires premium — livraison express partout.';
    case 'fashion':
      return 'Des pièces taillées pour durer. Coupes essentielles, tissus nobles, fabrication soignée — la nouvelle saison est arrivée.';
    case 'beauty':
      return 'Des formulations propres, des textures qui font du bien. Soin, maquillage, parfum — pensés pour ta routine quotidienne.';
    case 'saas':
      return 'Des outils pensés pour les makers : automatisations, intégrations, accès API. Mise à jour à vie, support prioritaire.';
    case 'coaching':
      return 'Des programmes structurés pour passer du blocage au résultat. Vidéos, sessions live, communauté privée — tout pour avancer.';
    case 'creators':
      return 'Des templates et packs créatifs prêts à l\'emploi. Notion, Figma, Lightroom — gain de temps garanti.';
    case 'ebooks':
      return 'Des ebooks et guides PDF concrets, conçus pour l\'action. Téléchargement instantané, accès à vie, mises à jour incluses.';
    default:
      return 'Une sélection soigneusement choisie pour t\'inspirer chaque jour.';
  }
}
function withAlpha(hex: string | undefined | null, a: number): string {
  if (!hex || typeof hex !== 'string') return 'transparent';
  const m = hex.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function hexA(hex: string, a: number): string { return withAlpha(hex, a); }
