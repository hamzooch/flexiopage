'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Star, Truck } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { LANGUAGES, isRtl, useLangStore, type Lang } from '@/lib/i18n';
import {
  SHOWCASE_PRODUCTS,
  discountPct,
  formatCfa,
  showcaseBySlug,
  type Localized,
} from '@/data/showcase-products';

const UI: Record<string, Localized> = {
  back: { fr: 'Les trois produits', en: 'The three products', ar: 'المنتجات الثلاثة' },
  orderTitle: { fr: 'Commande à la livraison', en: 'Cash on delivery', ar: 'الطلب مع الدفع عند الاستلام' },
  name: { fr: 'Nom', en: 'Name', ar: 'الاسم' },
  phone: { fr: 'Téléphone', en: 'Phone', ar: 'الهاتف' },
  city: { fr: 'Ville', en: 'City', ar: 'المدينة' },
  order: { fr: 'Commander', en: 'Order now', ar: 'اطلب الآن' },
  pay: { fr: 'Paiement au livreur', en: 'Pay the courier', ar: 'الدفع للمندوب' },
  ship: { fr: 'Livraison sous 48 h', en: 'Delivered in 48 h', ar: 'التوصيل خلال 48 ساعة' },
  swap: { fr: 'Échange sous 7 jours', en: 'Exchange within 7 days', ar: 'استبدال خلال 7 أيام' },
  specs: { fr: 'Caractéristiques', en: 'Specs', ar: 'المواصفات' },
  also: { fr: 'Les autres produits', en: 'The other products', ar: 'المنتجات الأخرى' },
  note: {
    fr: 'Page d’exemple. Aucune commande n’est envoyée.',
    en: 'Example page. No order is sent.',
    ar: 'صفحة مثال. لا يُرسل أي طلب.',
  },
  sentTitle: { fr: 'Aperçu prêt', en: 'Preview ready', ar: 'المعاينة جاهزة' },
  sentBody: {
    fr: 'Sur une vraie boutique, cette commande part au livreur. Le client paie à la réception.',
    en: 'On a real store, this order goes to the courier. The customer pays on delivery.',
    ar: 'في متجر حقيقي، يذهب هذا الطلب إلى المندوب. ويدفع الزبون عند الاستلام.',
  },
  create: { fr: 'Créer ma boutique', en: 'Create my store', ar: 'أنشئ متجري' },
  reviews: { fr: 'avis', en: 'reviews', ar: 'تقييم' },
  photos: { fr: 'Photos', en: 'Photos', ar: 'الصور' },
};

function txt(key: string, lang: Lang) {
  return UI[key][lang];
}

export default function ShowcaseProductView({ slug }: { slug: string }) {
  const lang = useLangStore((s) => s.lang);
  const setLang = useLangStore((s) => s.setLang);
  const product = showcaseBySlug(slug);
  const [photo, setPhoto] = useState(0);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    setPhoto(0);
    setSent(false);
  }, [slug]);

  if (!product) return null;

  const rtl = isRtl(lang);
  const Back = rtl ? ArrowRight : ArrowLeft;
  const off = discountPct(product.price, product.compareAt);
  const others = SHOWCASE_PRODUCTS.filter((item) => item.slug !== product.slug);
  const activePhoto = product.images[photo] ?? product.images[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="FlexioPage" className="shrink-0">
            <BrandLogo variant="color" width={132} />
          </Link>
          <div className="flex items-center gap-1">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                aria-label={item.label}
                className={`rounded-lg px-2 py-1 text-sm ${lang === item.code ? 'bg-muted' : 'opacity-60 hover:opacity-100'}`}
              >
                {item.flag}
              </button>
            ))}
            <Link
              href="/register"
              className="ms-2 hidden h-9 items-center rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-3 text-sm font-semibold text-white sm:inline-flex"
            >
              {txt('create', lang)}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <Link
          href="/#exemples"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <Back className="h-4 w-4" />
          {txt('back', lang)}
        </Link>

        <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.9fr)] lg:gap-12">
          <div>
            <div className={`relative overflow-hidden rounded-[28px] bg-gradient-to-br ${product.glow} to-transparent`}>
              <div className="aspect-square overflow-hidden bg-slate-950 sm:aspect-[5/4]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={activePhoto} alt={product.name} className="h-full w-full object-cover" />
              </div>
            </div>
            <div className="mt-3 flex gap-2" role="list" aria-label={txt('photos', lang)}>
              {product.images.map((src, index) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setPhoto(index)}
                  aria-label={`${txt('photos', lang)} ${index + 1}`}
                  className={`h-16 w-16 overflow-hidden rounded-2xl ring-2 ring-offset-2 ring-offset-background ${
                    index === photo ? 'ring-orange-500' : 'ring-transparent'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div className="lg:sticky lg:top-24">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-orange-600">
              {product.category[lang]}
            </div>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{product.name}</h1>
            <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-flex text-amber-500" aria-hidden>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} className={`h-4 w-4 ${index < Math.round(product.rating) ? 'fill-current' : 'opacity-30'}`} />
                ))}
              </span>
              <span className="font-medium text-foreground">
                {lang === 'en' ? product.rating.toFixed(1) : product.rating.toFixed(1).replace('.', ',')}
              </span>
              <span>· {product.reviewCount} {txt('reviews', lang)}</span>
            </div>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">{product.tagline[lang]}</p>

            <div className="mt-5 flex items-end gap-3">
              <div className="text-3xl font-semibold tracking-tight">{formatCfa(product.price)}</div>
              <div className="pb-1 text-sm text-muted-foreground line-through">{formatCfa(product.compareAt)} F CFA</div>
              <div className="mb-1 rounded-full bg-orange-500/10 px-2 py-0.5 text-xs font-semibold text-orange-600">−{off}%</div>
            </div>

            <ul className="mt-5 space-y-2">
              {product.highlights.map((item) => (
                <li key={item.fr} className="flex items-center gap-2 text-sm">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  {item[lang]}
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-[24px] border border-border/70 bg-card p-4 shadow-[0_24px_50px_-36px_rgba(15,23,42,0.45)] sm:p-5">
              {sent ? (
                <div className="space-y-3">
                  <div className="text-lg font-semibold">{txt('sentTitle', lang)}</div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{txt('sentBody', lang)}</p>
                  <Link
                    href="/register"
                    className="grid h-11 place-items-center rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-sm font-semibold text-white"
                  >
                    {txt('create', lang)}
                  </Link>
                </div>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setSent(true);
                  }}
                >
                  <div className="text-sm font-semibold">{txt('orderTitle', lang)}</div>
                  <label className="block">
                    <span className="sr-only">{txt('name', lang)}</span>
                    <input required name="name" placeholder={txt('name', lang)} className="h-11 w-full rounded-xl bg-muted/50 px-3 text-sm outline-none ring-1 ring-border focus:ring-orange-500" />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="sr-only">{txt('phone', lang)}</span>
                      <input required type="tel" name="phone" placeholder={txt('phone', lang)} className="h-11 w-full rounded-xl bg-muted/50 px-3 text-sm outline-none ring-1 ring-border focus:ring-orange-500" />
                    </label>
                    <label className="block">
                      <span className="sr-only">{txt('city', lang)}</span>
                      <input required name="city" placeholder={txt('city', lang)} className="h-11 w-full rounded-xl bg-muted/50 px-3 text-sm outline-none ring-1 ring-border focus:ring-orange-500" />
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="grid h-12 w-full place-items-center rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-sm font-semibold text-white shadow-lg shadow-orange-500/25"
                  >
                    {txt('order', lang)} · {formatCfa(product.price)} F CFA
                  </button>
                  <p className="text-center text-[11px] leading-relaxed text-muted-foreground">{txt('note', lang)}</p>
                </form>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-medium leading-tight text-muted-foreground">
              <div className="rounded-2xl bg-muted/50 px-2 py-3">
                <Truck className="mx-auto mb-1 h-4 w-4 text-foreground" />
                {txt('ship', lang)}
              </div>
              <div className="rounded-2xl bg-muted/50 px-2 py-3">
                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-foreground" />
                {txt('pay', lang)}
              </div>
              <div className="rounded-2xl bg-muted/50 px-2 py-3">
                <Check className="mx-auto mb-1 h-4 w-4 text-foreground" />
                {txt('swap', lang)}
              </div>
            </div>
          </div>
        </div>

        <section className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.8fr)]">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{product.name}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{product.description[lang]}</p>
            <div className="mt-6 space-y-2">
              {product.faq.map((item) => (
                <details key={item.q.fr} className="group rounded-2xl border border-border/60 bg-card px-4 py-3">
                  <summary className="cursor-pointer list-none text-sm font-semibold">
                    <span className="flex items-center justify-between gap-3">
                      {item.q[lang]}
                      <span className="text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a[lang]}</p>
                </details>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{txt('specs', lang)}</h2>
            <dl className="mt-4 overflow-hidden rounded-2xl border border-border/60">
              {product.specs.map((spec) => (
                <div key={spec.label.fr} className="grid grid-cols-2 gap-3 border-b border-border/50 px-4 py-3 text-sm last:border-b-0">
                  <dt className="text-muted-foreground">{spec.label[lang]}</dt>
                  <dd className="text-end font-medium">{spec.value[lang]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight">{txt('also', lang)}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {others.map((item) => (
              <Link
                key={item.slug}
                href={`/exemples/${item.slug}`}
                className="group flex items-center gap-4 overflow-hidden rounded-[24px] border border-border/70 bg-card p-3 transition-transform hover:-translate-y-0.5"
              >
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.images[0]} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{item.category[lang]}</div>
                  <div className="mt-1 truncate text-lg font-semibold">{item.name}</div>
                  <div className="mt-1 text-sm font-semibold">{formatCfa(item.price)} <span className="text-xs font-normal text-muted-foreground line-through">{formatCfa(item.compareAt)}</span></div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
