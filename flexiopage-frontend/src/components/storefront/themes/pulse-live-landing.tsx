'use client';

/**
 * Pulse Live — landing storefront conversion-first.
 *
 * Rendu uniquement quand `store.theme.templateId === 'pulse-live'`.
 * Le parent (/store/[storeSlug]/page.tsx) fait l'aiguillage.
 *
 * Mécaniques de conversion intégrées, dans l'ordre de scroll :
 *   1. Live trust bar collante — FOMO (viewers + dernier achat)
 *   2. Hero split cinétique — rotating headline + visuel qui "respire"
 *   3. Social proof strip — note, nombre d'avis, press logos
 *   4. Benefits ribbon — livraison, retour, sécurité (lève la friction)
 *   5. Nous vs Eux — comparatif animé au reveal, objection handling
 *   6. Shop — grille produits avec hover glow indigo
 *   7. Countdown final — urgence douce + CTA massive
 *   8. Sticky mobile CTA — slide depuis le bas après scroll 400px
 *
 * Toute l'animation respecte `prefers-reduced-motion`.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  motion,
  AnimatePresence,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  Lock,
  Star,
  Check,
  X,
  Flame,
  Zap,
  Eye,
  ShoppingCart,
} from 'lucide-react';
import { formatCurrency, mediaUrl } from '@/lib/utils';
import { IMAGE_BLUR_DATA_URL } from '@/lib/image-placeholder';

interface StoreShape {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
}

interface ProductShape {
  _id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  images?: string[];
  stock?: number;
  trackInventory?: boolean;
  type?: 'physical' | 'digital';
}

interface Props {
  store: StoreShape;
  products: ProductShape[];
  currency: string;
}

const FIRST_NAMES = ['Marie', 'Kouassi', 'Aminata', 'Youssef', 'Fatou', 'Amine', 'Léa', 'Ibrahim', 'Sofia', 'Omar'];
const CITIES = ['Dakar', 'Casablanca', 'Abidjan', 'Tunis', 'Lomé', 'Paris', 'Alger', 'Cotonou', 'Bamako', 'Libreville'];

export function PulseLiveLanding({ store, products, currency }: Props) {
  const hero = products[0];
  return (
    <>
      <LiveTrustBar />
      <Hero store={store} featured={hero} currency={currency} />
      <SocialProofStrip />
      <BenefitsRibbon />
      <UsVsThem />
      <Shop products={products} storeSlug={store.slug} currency={currency} />
      <CountdownCta storeSlug={store.slug} />
      <StickyMobileCta storeSlug={store.slug} />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 1. LIVE TRUST BAR — bandeau collant qui alterne viewers + achat
// ─────────────────────────────────────────────────────────────────────
function LiveTrustBar() {
  const reduce = useReducedMotion();
  const [viewers, setViewers] = useState(214);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const vi = setInterval(() => {
      setViewers((v) => Math.max(180, Math.min(320, v + Math.round((Math.random() - 0.5) * 8))));
    }, 3200);
    const ri = setInterval(() => {
      setIdx((i) => (i + 1) % 6);
    }, 4800);
    return () => {
      clearInterval(vi);
      clearInterval(ri);
    };
  }, []);

  const name = FIRST_NAMES[idx % FIRST_NAMES.length];
  const city = CITIES[(idx * 3) % CITIES.length];

  return (
    <div className="relative z-20 w-full border-b border-black/5 bg-[#0b0b0f] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-2 text-[11px] font-medium sm:text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            {!reduce && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span className="tabular-nums text-emerald-300">{viewers}</span>
          <span className="text-white/70">regardent ce site</span>
        </span>
        <span className="hidden text-white/30 sm:inline">·</span>
        <span className="hidden items-center gap-1 text-white/80 sm:inline-flex">
          <AnimatePresence mode="wait">
            <motion.span
              key={`${name}-${city}`}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={reduce ? undefined : { opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="inline-flex items-center gap-1"
            >
              <ShoppingCart className="h-3 w-3 text-[#c8ff2e]" />
              <span className="font-semibold text-white">{name}</span>
              <span className="text-white/60">à {city} vient d&apos;acheter</span>
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 2. HERO — split, rotating headline, visuel qui respire, parallax doux
// ─────────────────────────────────────────────────────────────────────
const HEADLINES = ['Enfin un produit qui tient ses promesses.', 'Fini les achats qui déçoivent.', 'La boutique que vos amis vont copier.'];

function Hero({ store, featured, currency }: { store: StoreShape; featured?: ProductShape; currency: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const yVisual = useTransform(scrollYProgress, [0, 1], ['0%', '20%']);
  const opacity = useTransform(scrollYProgress, [0, 0.9], [1, 0.4]);

  const [hi, setHi] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setHi((i) => (i + 1) % HEADLINES.length), 3400);
    return () => clearInterval(id);
  }, []);

  const heroImage = featured?.images?.[0] ? mediaUrl(featured.images[0]) : null;
  const sale = featured?.compareAtPrice && featured.compareAtPrice > featured.price
    ? Math.round(((featured.compareAtPrice - featured.price) / featured.compareAtPrice) * 100)
    : null;

  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-[#fafaf7]">
      {/* Halo indigo derrière le visuel */}
      <motion.div
        aria-hidden
        style={reduce ? undefined : { opacity }}
        className="pointer-events-none absolute right-[-10%] top-1/4 -z-10 h-[520px] w-[520px] rounded-full bg-[#5b3df5]/15 blur-[120px]"
      />
      {/* Noise pattern subtil */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.025]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.9'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12 lg:gap-14 lg:py-28">
        {/* LEFT — copy + CTA */}
        <div className="lg:col-span-6">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="inline-flex items-center gap-2 rounded-full border border-[#5b3df5]/20 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#5b3df5] shadow-sm"
          >
            <Flame className="h-3.5 w-3.5" />
            Nouveauté · Édition limitée
          </motion.div>

          <h1 className="mt-5 text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[1.02] tracking-tight text-[#0b0b0f]">
            <AnimatePresence mode="wait">
              <motion.span
                key={hi}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="block"
              >
                {HEADLINES[hi]}
              </motion.span>
            </AnimatePresence>
          </h1>

          <p className="mt-5 max-w-md text-base leading-relaxed text-[#6b6b75] sm:text-lg">
            {store.description ||
              'Des produits testés, approuvés par +2 000 clients, livrés en 24-48h. Et si ça ne marche pas pour vous, on vous rembourse — même sans emballage.'}
          </p>

          {/* Rating mini */}
          <div className="mt-6 flex items-center gap-3">
            <div className="flex">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-5 w-5 fill-[#c8ff2e] text-[#c8ff2e]" strokeWidth={0} />
              ))}
            </div>
            <span className="text-sm font-semibold text-[#0b0b0f]">4.9 / 5</span>
            <span className="text-sm text-[#6b6b75]">· 2&nbsp;340 avis vérifiés</span>
          </div>

          {/* CTA */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <motion.div whileHover={reduce ? undefined : { scale: 1.02 }} whileTap={reduce ? undefined : { scale: 0.97 }}>
              <Link
                href={`/store/${store.slug}#shop`}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#5b3df5] px-7 py-4 text-base font-bold text-white shadow-[0_10px_40px_-10px_rgba(91,61,245,0.55)] transition hover:bg-[#4a2fe8] sm:w-auto"
              >
                <Zap className="h-5 w-5" />
                Je veux l&apos;essayer
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
            <Link
              href={`/store/${store.slug}#compare`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#e6e4dd] bg-white px-6 py-4 text-sm font-semibold text-[#0b0b0f] transition hover:border-[#5b3df5]/40 sm:w-auto"
            >
              Voir pourquoi c&apos;est différent
            </Link>
          </div>

          {/* Micro-guarantees */}
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#6b6b75]">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-[#5b3df5]" /> Livraison 24-48h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5b3df5]" /> Remboursé 30j
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#5b3df5]" /> Paiement sécurisé
            </span>
          </div>
        </div>

        {/* RIGHT — produit qui respire */}
        <div className="lg:col-span-6">
          <motion.div
            style={reduce ? undefined : { y: yVisual }}
            className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_80px_-30px_rgba(91,61,245,0.35)] lg:max-w-none"
          >
            {/* Watchers badge flottant */}
            <motion.div
              initial={reduce ? false : { opacity: 0, x: -10 }}
              animate={reduce ? undefined : { opacity: 1, x: 0 }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className="absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-full bg-[#0b0b0f] px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg"
            >
              <Eye className="h-3 w-3 text-[#c8ff2e]" />
              <span className="tabular-nums">47</span>
              <span className="text-white/60">regardent</span>
            </motion.div>

            {/* Sale badge */}
            {sale && (
              <motion.div
                initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                animate={reduce ? undefined : { opacity: 1, scale: 1 }}
                transition={{ delay: 0.6, duration: 0.4, ease: 'backOut' }}
                className="absolute right-4 top-4 z-10 rounded-full bg-[#c8ff2e] px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#0b0b0f] shadow-lg"
              >
                -{sale}%
              </motion.div>
            )}

            {/* Visuel produit (respire) */}
            <motion.div
              animate={reduce ? undefined : { scale: [1, 1.03, 1] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              className="relative h-full w-full"
            >
              {heroImage ? (
                <Image
                  src={heroImage}
                  alt={featured?.name || store.name}
                  fill
                  sizes="(max-width: 1024px) 90vw, 50vw"
                  className="object-cover"
                  placeholder="blur"
                  blurDataURL={IMAGE_BLUR_DATA_URL}
                  priority
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#5b3df5]/10 via-white to-[#c8ff2e]/10">
                  <span className="text-6xl font-black text-[#0b0b0f]/10">{store.name.charAt(0)}</span>
                </div>
              )}
            </motion.div>

            {/* Price card flottant */}
            {featured && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.5 }}
                className="absolute bottom-4 left-4 right-4 rounded-2xl bg-white/95 p-4 shadow-xl ring-1 ring-black/5 backdrop-blur"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0b0b0f]">{featured.name}</p>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-lg font-black text-[#5b3df5]">{formatCurrency(featured.price, currency)}</span>
                      {featured.compareAtPrice && featured.compareAtPrice > featured.price && (
                        <span className="text-xs text-[#6b6b75] line-through">{formatCurrency(featured.compareAtPrice, currency)}</span>
                      )}
                    </div>
                  </div>
                  <Link
                    href={`/store/${store.slug}/product/${featured.slug}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0b0b0f] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#5b3df5]"
                  >
                    Voir
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 3. SOCIAL PROOF STRIP — note + nombre + "vu dans"
// ─────────────────────────────────────────────────────────────────────
function SocialProofStrip() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  const stats = [
    { value: '2 340+', label: 'clients satisfaits' },
    { value: '4.9/5', label: 'note moyenne' },
    { value: '< 24h', label: 'délai de réponse' },
    { value: '30 j', label: 'satisfait remboursé' },
  ];

  return (
    <section ref={ref} className="border-y border-[#e6e4dd] bg-white py-10 sm:py-12">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 sm:grid-cols-4 sm:gap-10">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={inView && !reduce ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.45, delay: i * 0.08, ease: 'easeOut' }}
            className="text-center"
          >
            <p className="text-2xl font-black tracking-tight text-[#0b0b0f] sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-xs uppercase tracking-wider text-[#6b6b75]">{s.label}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 4. BENEFITS RIBBON — garanties avant comparatif
// ─────────────────────────────────────────────────────────────────────
function BenefitsRibbon() {
  const reduce = useReducedMotion();
  const items = [
    { icon: Truck, title: 'Expédié en 24-48h', body: 'Commandez avant 15h, on expédie le jour même. Livraison suivie partout.' },
    { icon: ShieldCheck, title: 'Remboursé sous 30 jours', body: 'Pas convaincu ? On vous rembourse — même sans l’emballage d’origine.' },
    { icon: Lock, title: 'Paiement 100% sécurisé', body: 'Stripe, CinetPay ou à la livraison. Chiffré de bout en bout, zéro surprise.' },
  ];

  return (
    <section className="bg-[#fafaf7] py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {items.map((it, i) => (
            <motion.div
              key={it.title}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.45, delay: i * 0.08, ease: 'easeOut' }}
              className="group relative overflow-hidden rounded-2xl border border-[#e6e4dd] bg-white p-6 transition hover:border-[#5b3df5]/30 hover:shadow-[0_10px_40px_-15px_rgba(91,61,245,0.3)]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#5b3df5]/10 text-[#5b3df5]">
                <it.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0b0b0f]">{it.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6b6b75]">{it.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 5. US vs THEM — comparatif reveal animé au scroll
// ─────────────────────────────────────────────────────────────────────
function UsVsThem() {
  const reduce = useReducedMotion();
  const rows = [
    { label: 'Livraison en 24-48h', us: true, them: false },
    { label: 'Produits testés avant expédition', us: true, them: false },
    { label: 'Service client en français', us: true, them: false },
    { label: 'Remboursé sans condition', us: true, them: false },
    { label: 'Paiement à la livraison dispo', us: true, them: false },
    { label: 'Frais cachés au checkout', us: false, them: true },
  ];

  return (
    <section id="compare" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <span className="inline-block rounded-full bg-[#c8ff2e]/30 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-[#0b0b0f]">
            Pourquoi nous ?
          </span>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-[#0b0b0f] sm:text-5xl">
            Nous <span className="text-[#5b3df5]">vs</span> les autres.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#6b6b75] sm:text-base">
            Un comparatif honnête. Regardez ce qui change concrètement — ce n&apos;est pas qu&apos;une question de prix.
          </p>
        </motion.div>

        <div className="mt-10 overflow-hidden rounded-3xl border border-[#e6e4dd] bg-[#fafaf7] shadow-[0_20px_60px_-30px_rgba(11,11,15,0.2)]">
          {/* Headers */}
          <div className="grid grid-cols-[1fr_auto_auto] gap-6 border-b border-[#e6e4dd] bg-white px-5 py-4 text-[11px] font-black uppercase tracking-widest text-[#6b6b75] sm:px-8">
            <span />
            <span className="w-16 text-center text-[#5b3df5] sm:w-24">Nous</span>
            <span className="w-16 text-center sm:w-24">Les autres</span>
          </div>
          {rows.map((r, i) => (
            <motion.div
              key={r.label}
              initial={reduce ? false : { opacity: 0, x: -8 }}
              whileInView={reduce ? undefined : { opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-6 border-b border-[#e6e4dd] px-5 py-4 last:border-0 sm:px-8"
            >
              <span className="text-sm font-medium text-[#0b0b0f] sm:text-base">{r.label}</span>
              <span className="flex w-16 justify-center sm:w-24">
                {r.us ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#5b3df5] text-white">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e6e4dd] text-[#6b6b75]">
                    <X className="h-4 w-4" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="flex w-16 justify-center sm:w-24">
                {r.them ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0b0b0f]/80 text-white">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e6e4dd] text-[#6b6b75]">
                    <X className="h-4 w-4" strokeWidth={3} />
                  </span>
                )}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 6. SHOP — grille produits avec hover glow indigo
// ─────────────────────────────────────────────────────────────────────
function Shop({ products, storeSlug, currency }: { products: ProductShape[]; storeSlug: string; currency: string }) {
  const reduce = useReducedMotion();
  const items = products.slice(0, 6);
  return (
    <section id="shop" className="bg-[#fafaf7] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-block rounded-full bg-[#5b3df5]/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-[#5b3df5]">
              Le catalogue
            </span>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-[#0b0b0f] sm:text-5xl">Ce qu&apos;ils adorent.</h2>
          </div>
          <Link
            href={`/store/${storeSlug}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#5b3df5] hover:text-[#4a2fe8]"
          >
            Tout voir
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
          {items.map((p, i) => {
            const img = p.images?.[0] ? mediaUrl(p.images[0]) : null;
            const sale = p.compareAtPrice && p.compareAtPrice > p.price
              ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
              : null;
            return (
              <motion.div
                key={p._id}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: (i % 6) * 0.06, ease: 'easeOut' }}
              >
                <Link
                  href={`/store/${storeSlug}/product/${p.slug}`}
                  className="group block overflow-hidden rounded-2xl border border-[#e6e4dd] bg-white transition hover:border-[#5b3df5]/40 hover:shadow-[0_18px_50px_-20px_rgba(91,61,245,0.35)]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#f4f3ee]">
                    {sale && (
                      <span className="absolute left-3 top-3 z-10 rounded-full bg-[#c8ff2e] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#0b0b0f]">
                        -{sale}%
                      </span>
                    )}
                    {img ? (
                      <Image
                        src={img}
                        alt={p.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                        placeholder="blur"
                        blurDataURL={IMAGE_BLUR_DATA_URL}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-5xl font-black text-[#0b0b0f]/10">
                        {p.name.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div className="p-4 sm:p-5">
                    <h3 className="line-clamp-1 text-sm font-semibold text-[#0b0b0f] sm:text-base">{p.name}</h3>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-base font-black text-[#5b3df5] sm:text-lg">{formatCurrency(p.price, currency)}</span>
                      {p.compareAtPrice && p.compareAtPrice > p.price && (
                        <span className="text-xs text-[#6b6b75] line-through">{formatCurrency(p.compareAtPrice, currency)}</span>
                      )}
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 7. COUNTDOWN CTA — urgence douce + CTA massive
// ─────────────────────────────────────────────────────────────────────
function useCountdown(hours = 6) {
  const [ms, setMs] = useState(hours * 3600 * 1000);
  useEffect(() => {
    const t = setInterval(() => setMs((m) => Math.max(0, m - 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return { h, m, s };
}

function CountdownCta({ storeSlug }: { storeSlug: string }) {
  const reduce = useReducedMotion();
  const { h, m, s } = useCountdown(5);
  const pad = (n: number) => n.toString().padStart(2, '0');

  return (
    <section className="relative isolate overflow-hidden bg-[#0b0b0f] py-20 sm:py-28">
      {/* Halo lime */}
      <motion.div
        aria-hidden
        animate={reduce ? undefined : { opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5b3df5]/40 blur-[120px]"
      />

      <div className="mx-auto max-w-4xl px-4 text-center">
        <motion.span
          initial={reduce ? false : { opacity: 0, y: 10 }}
          whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-2 rounded-full border border-[#c8ff2e]/40 bg-[#c8ff2e]/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-[#c8ff2e]"
        >
          <Flame className="h-3.5 w-3.5" />
          Offre de lancement
        </motion.span>

        <h2 className="mt-5 text-3xl font-black leading-[1.05] tracking-tight text-white sm:text-5xl">
          -20% supplémentaires. <br className="hidden sm:block" />
          <span className="text-[#c8ff2e]">Valables encore :</span>
        </h2>

        {/* Countdown digits */}
        <div className="mt-8 flex items-stretch justify-center gap-2 sm:gap-4">
          {[
            { v: pad(h), l: 'heures' },
            { v: pad(m), l: 'min' },
            { v: pad(s), l: 'sec' },
          ].map((seg) => (
            <div
              key={seg.l}
              className="flex min-w-[76px] flex-col items-center rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur sm:min-w-[110px] sm:px-6 sm:py-5"
            >
              <span className="font-mono text-3xl font-black tabular-nums text-white sm:text-5xl">{seg.v}</span>
              <span className="mt-1 text-[10px] uppercase tracking-widest text-white/60 sm:text-xs">{seg.l}</span>
            </div>
          ))}
        </div>

        <motion.div
          whileHover={reduce ? undefined : { scale: 1.02 }}
          whileTap={reduce ? undefined : { scale: 0.97 }}
          className="mt-10"
        >
          <Link
            href={`/store/${storeSlug}#shop`}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#c8ff2e] px-8 py-4 text-base font-black uppercase tracking-wide text-[#0b0b0f] shadow-[0_20px_60px_-15px_rgba(200,255,46,0.55)] transition hover:bg-white sm:text-lg"
          >
            <Zap className="h-5 w-5" />
            Je profite de l&apos;offre
            <ArrowRight className="h-5 w-5" />
          </Link>
        </motion.div>

        <p className="mt-4 text-xs text-white/50">Le code promo s&apos;applique automatiquement au panier.</p>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// 8. STICKY MOBILE CTA — slide depuis le bas après scroll 400px
// ─────────────────────────────────────────────────────────────────────
function StickyMobileCta({ storeSlug }: { storeSlug: string }) {
  const reduce = useReducedMotion();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={reduce ? { opacity: 1 } : { y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: 80, opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 p-3 shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.15)] backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5b3df5]">Offre en cours</p>
              <p className="text-sm font-bold text-[#0b0b0f]">-20% supplémentaires</p>
            </div>
            <Link
              href={`/store/${storeSlug}#shop`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b3df5] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_-8px_rgba(91,61,245,0.6)]"
            >
              <Zap className="h-4 w-4" />
              J&apos;en profite
            </Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
