'use client';

/**
 * Bibliothèque publique des thèmes FlexioPage.
 *
 * Layout en 3 étages :
 *   1. Header éditorial (titre + sous-titre + search)
 *   2. Barre de filtres (Tous · Physique · Digital · Nouveau)
 *   3. Grille de cartes (mini-mockup réaliste réutilisé du dashboard)
 *
 * Interactions : stagger reveal au chargement, hover lift sur les cartes,
 * active-state clair sur les filtres, recherche live (nom + tagline).
 * Les mocks viennent du composant `ThemeShowcase` (dashboard) : ce qu'un
 * vendeur voit dans le picker, c'est ce qu'il voit ici.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ExternalLink,
  Search,
  Sparkles,
  Zap,
  Smartphone,
  Package,
  Globe,
  ArrowRight,
  Filter,
  X as XIcon,
  Palette,
} from 'lucide-react';
import { STORE_THEME_TEMPLATES, RADIUS_PX, googleFontsHref } from '@/data/store-themes';
import { ThemeShowcase } from '@/components/dashboard/theme-preview-card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type FilterKey = 'all' | 'physical' | 'digital' | 'new';

/** Thèmes en vedette — libellé affiché comme chip sur la carte. */
const FEATURED: Record<string, { label: string; tone: 'new' | 'hot' }> = {
  'pulse-live': { label: 'Nouveau', tone: 'new' },
  forge: { label: 'Populaire', tone: 'hot' },
  atelier: { label: 'Populaire', tone: 'hot' },
};

export default function ThemePreviewsPage() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');

  // Thèmes publics seulement — le picker filtre déjà les VIP fondateur.
  const all = useMemo(
    () => STORE_THEME_TEMPLATES.filter((t) => !t.restrictedToFounder),
    [],
  );

  const counts = useMemo(
    () => ({
      all: all.length,
      physical: all.filter((t) => t.forStoreTypes.includes('physical')).length,
      digital: all.filter((t) => t.forStoreTypes.includes('digital')).length,
      new: all.filter((t) => FEATURED[t.id]?.tone === 'new').length,
    }),
    [all],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((t) => {
      // Filter tab
      if (filter === 'physical' && !t.forStoreTypes.includes('physical')) return false;
      if (filter === 'digital' && !t.forStoreTypes.includes('digital')) return false;
      if (filter === 'new' && FEATURED[t.id]?.tone !== 'new') return false;
      // Search
      if (q) {
        const hay = `${t.name} ${t.tagline} ${t.nicheLabel} ${t.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [all, filter, query]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#fafaf7] to-white">
      {/* ─── HEADER ──────────────────────────────────────────────── */}
      <header className="relative isolate overflow-hidden border-b border-black/5">
        {/* Halo décoratif */}
        <div className="pointer-events-none absolute left-1/2 top-[-120px] -z-10 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-[#5b3df5]/10 blur-[120px]" />
        <div className="pointer-events-none absolute right-[-80px] top-20 -z-10 h-[240px] w-[240px] rounded-full bg-[#c8ff2e]/20 blur-[80px]" />

        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#5b3df5]/20 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#5b3df5] shadow-sm">
              <Palette className="h-3.5 w-3.5" />
              Bibliothèque de thèmes
            </span>
            <h1 className="mt-5 text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[1.02] tracking-tight text-[#0b0b0f]">
              Choisissez un thème. <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-[#5b3df5] to-[#8b6fff] bg-clip-text text-transparent">
                Lancez votre boutique.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#6b6b75] sm:text-lg">
              {all.length} thèmes pensés pour la conversion — de la boutique mode éditoriale à la
              landing DTC virale. Chacun est un système cohérent (couleurs, typo, grilles,
              animations) prêt à l&apos;emploi.
            </p>

            {/* Search */}
            <div className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-[#e6e4dd] bg-white px-4 py-3 shadow-sm transition focus-within:border-[#5b3df5]/50 focus-within:shadow-[0_8px_30px_-12px_rgba(91,61,245,0.25)]">
              <Search className="h-4 w-4 shrink-0 text-[#6b6b75]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Chercher par nom, style ou secteur…"
                className="w-full bg-transparent text-sm text-[#0b0b0f] placeholder:text-[#9a9a9f] focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="rounded-full p-1 text-[#6b6b75] transition hover:bg-[#f4f3ee] hover:text-[#0b0b0f]"
                  aria-label="Effacer"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </header>

      {/* ─── FILTERS ─────────────────────────────────────────────── */}
      <div className="sticky top-0 z-20 border-b border-black/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6">
          <span className="hidden shrink-0 items-center gap-1.5 text-xs font-semibold text-[#6b6b75] sm:inline-flex">
            <Filter className="h-3.5 w-3.5" />
            Filtrer :
          </span>
          <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} icon={Globe} count={counts.all}>
            Tous
          </FilterChip>
          <FilterChip active={filter === 'physical'} onClick={() => setFilter('physical')} icon={Package} count={counts.physical}>
            Physique
          </FilterChip>
          <FilterChip active={filter === 'digital'} onClick={() => setFilter('digital')} icon={Smartphone} count={counts.digital}>
            Digital
          </FilterChip>
          <FilterChip active={filter === 'new'} onClick={() => setFilter('new')} icon={Sparkles} count={counts.new} tone="new">
            Nouveautés
          </FilterChip>
        </div>
      </div>

      {/* ─── GRID ────────────────────────────────────────────────── */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {filtered.length === 0 ? (
          <EmptyState onReset={() => { setFilter('all'); setQuery(''); }} />
        ) : (
          <motion.div
            layout
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {filtered.map((template, i) => (
                <motion.div
                  key={template.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.3), ease: 'easeOut' }}
                >
                  <ThemeCard template={template} featured={FEATURED[template.id]} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </main>

      {/* ─── HOW IT WORKS ─────────────────────────────────────────── */}
      <section className="border-t border-black/5 bg-[#fafaf7]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#5b3df5]/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-[#5b3df5]">
              Comment ça marche
            </span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#0b0b0f] sm:text-4xl">
              De l&apos;inspiration à la boutique en 3 minutes.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {[
              { n: '01', title: 'Choisissez', body: 'Parcourez les thèmes, cliquez sur « Aperçu » pour une démo complète avec produits d’exemple.' },
              { n: '02', title: 'Personnalisez', body: 'Modifiez couleurs, logo, textes depuis l’éditeur temps-réel. Pas besoin de toucher au code.' },
              { n: '03', title: 'Lancez', body: 'Importez vos vrais produits, activez votre méthode de paiement, partagez le lien. C’est en ligne.' },
            ].map((step) => (
              <div
                key={step.n}
                className="relative overflow-hidden rounded-2xl border border-[#e6e4dd] bg-white p-6 transition hover:border-[#5b3df5]/30 hover:shadow-[0_18px_40px_-20px_rgba(91,61,245,0.25)]"
              >
                <span className="font-mono text-[11px] font-black tracking-widest text-[#5b3df5]">{step.n}</span>
                <h3 className="mt-3 text-lg font-black text-[#0b0b0f]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6b6b75]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// FilterChip
// ─────────────────────────────────────────────────────────────────────
function FilterChip({
  children,
  active,
  onClick,
  icon: Icon,
  count,
  tone,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  count: number;
  tone?: 'new';
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition',
        active
          ? tone === 'new'
            ? 'border-transparent bg-[#0b0b0f] text-white shadow-sm'
            : 'border-transparent bg-[#5b3df5] text-white shadow-sm'
          : 'border-[#e6e4dd] bg-white text-[#0b0b0f] hover:border-[#5b3df5]/40 hover:text-[#5b3df5]',
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
      <span
        className={cn(
          'rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums',
          active ? 'bg-white/20 text-white' : 'bg-[#f4f3ee] text-[#6b6b75]',
        )}
      >
        {count}
      </span>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// ThemeCard
// ─────────────────────────────────────────────────────────────────────
function ThemeCard({
  template,
  featured,
}: {
  template: typeof STORE_THEME_TEMPLATES[number];
  featured?: { label: string; tone: 'new' | 'hot' };
}) {
  const t = template.theme;
  const fontsUrl = googleFontsHref(t);
  const radius = RADIUS_PX[t.borderRadius];
  const swatches = [t.primary, t.accent, t.background, t.foreground];
  const isUniversal = template.forStoreTypes.length > 1;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[#e6e4dd] bg-white transition duration-300 hover:-translate-y-1 hover:border-[#5b3df5]/30 hover:shadow-[0_25px_60px_-25px_rgba(91,61,245,0.35)]">
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}

      {/* Featured badge */}
      {featured && (
        <div className="absolute left-4 top-4 z-10">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-widest shadow-lg',
              featured.tone === 'new'
                ? 'bg-[#c8ff2e] text-[#0b0b0f]'
                : 'bg-[#0b0b0f] text-white',
            )}
          >
            {featured.tone === 'new' ? <Sparkles className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
            {featured.label}
          </span>
        </div>
      )}

      {/* Mini-mockup réaliste (réutilisé du picker dashboard) */}
      <div
        className="relative h-56 overflow-hidden"
        style={{ backgroundColor: t.background, fontFamily: t.fontBody }}
      >
        <ThemeShowcase template={template} />
      </div>

      {/* Infos */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-black tracking-tight text-[#0b0b0f]" style={{ fontFamily: t.fontHeading }}>
              {template.name}
            </h2>
            <p className="mt-0.5 truncate text-xs font-medium uppercase tracking-wider text-[#6b6b75]">
              {template.tagline}
            </p>
          </div>
          {/* Swatches */}
          <div className="flex shrink-0 -space-x-1">
            {swatches.map((c, i) => (
              <span
                key={`${c}-${i}`}
                className="h-5 w-5 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
        </div>

        {/* Niche + store type chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-[#f4f3ee] px-2.5 py-1 text-[10px] font-semibold text-[#0b0b0f]">
            {template.nicheLabel}
          </span>
          {isUniversal ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#5b3df5]/10 px-2.5 py-1 text-[10px] font-semibold text-[#5b3df5]">
              <Globe className="h-3 w-3" />
              Universel
            </span>
          ) : template.forStoreTypes.includes('physical') ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#5b3df5]/10 px-2.5 py-1 text-[10px] font-semibold text-[#5b3df5]">
              <Package className="h-3 w-3" />
              Physique
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#5b3df5]/10 px-2.5 py-1 text-[10px] font-semibold text-[#5b3df5]">
              <Smartphone className="h-3 w-3" />
              Digital
            </span>
          )}
        </div>

        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-[#6b6b75]">{template.description}</p>

        {/* Actions */}
        <div className="mt-6 flex items-center gap-2 pt-2">
          <Button asChild variant="outline" className="flex-1 rounded-xl border-[#e6e4dd] text-xs font-semibold hover:border-[#5b3df5]/40 hover:bg-[#5b3df5]/5 hover:text-[#5b3df5]">
            <Link href={`/theme-preview/${template.id}`}>
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              Aperçu
            </Link>
          </Button>
          <Button asChild className="flex-1 rounded-xl bg-[#0b0b0f] text-xs font-semibold text-white shadow-sm hover:bg-[#5b3df5]">
            <Link href={`/register?theme=${template.id}`}>
              Créer
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────
// EmptyState
// ─────────────────────────────────────────────────────────────────────
function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#e6e4dd] bg-white px-6 py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5b3df5]/10 text-[#5b3df5]">
        <Search className="h-7 w-7" />
      </div>
      <h3 className="mt-5 text-lg font-black text-[#0b0b0f]">Aucun thème trouvé</h3>
      <p className="mt-2 max-w-sm text-sm text-[#6b6b75]">
        Essayez un autre mot-clé ou revenez à la liste complète.
      </p>
      <Button onClick={onReset} className="mt-6 rounded-xl bg-[#5b3df5] hover:bg-[#4a2fe8]">
        Voir tous les thèmes
      </Button>
    </div>
  );
}
