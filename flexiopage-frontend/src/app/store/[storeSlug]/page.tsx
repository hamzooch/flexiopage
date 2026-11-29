import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { IMAGE_BLUR_DATA_URL } from '@/lib/image-placeholder';
import {
  resolveSectionOrder,
  type MovableSectionId,
} from '@/lib/section-order';
import { formatCurrency, mediaUrl, discountBadgeAnimClass, type DiscountBadgeAnimation } from '@/lib/utils';
import {
  RADIUS_PX,
  tokensToCssVars,
  googleFontsHref,
  resolveStoreTheme,
  type ThemeTokens,
} from '@/data/store-themes';
import {
  getDemoProductsByTheme,
  type DemoProduct,
} from '@/data/theme-demo-products';
import { MarketingPixels, type MarketingConfig } from '@/components/storefront/MarketingPixels';
import { StoreTracker } from '@/components/storefront/StoreTracker';
import { StorefrontSlider, type SliderConfig } from '@/components/storefront/Slider';
import { StoreNavbar, type NavbarConfig } from '@/components/storefront/StoreNavbar';
import type { PublicMarket } from '@/components/storefront/market-switcher';
import { cookies } from 'next/headers';
import { storefrontGeoHeaders } from '@/lib/storefront-geo';
import { GeoBlockedScreen } from '@/components/storefront/geo-blocked';
import { StoreFooter, type FooterConfig } from '@/components/storefront/StoreFooter';
import { StorefrontTestimonials, type TestimonialsConfig } from '@/components/storefront/Testimonials';
import { StorefrontVideo, type VideoConfig } from '@/components/storefront/Video';
import { StorefrontFAQ, type FAQConfig } from '@/components/storefront/FAQ';
import { StorefrontRichText, type RichTextConfig } from '@/components/storefront/RichText';
import { AnnouncementBar, type AnnouncementBarConfig } from '@/components/storefront/AnnouncementBar';
import { HeroMedia } from '@/components/storefront/hero-media';
import type { WhatsappConfig } from '@/components/storefront/whatsapp-button';
import { Afro3dprodLanding } from '@/components/storefront/themes/afro3dprod-landing';
import { PulseLiveLanding } from '@/components/storefront/themes/pulse-live-landing';

interface Props {
  params: Promise<{ storeSlug: string }>;
}

interface StorefrontConfig {
  announcementBar?: AnnouncementBarConfig;
  navbar?: NavbarConfig;
  showHero?: boolean;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImage?: string;
  heroImageMobile?: string;
  heroVideo?: string;
  heroVideoMobile?: string;
  showProductsGrid?: boolean;
  discountBadgeAnimation?: 'none' | 'pulse' | 'shimmer' | 'bounce' | 'flash';
  productsGridTitle?: string;
  productsGridSubtitle?: string;
  productsGridMaxItems?: number;
  productsGridColumns?: 2 | 3 | 4;
  productsGridSort?: 'recent' | 'price-asc' | 'price-desc' | 'name-asc';
  productsGridHideOutOfStock?: boolean;
  showFeatures?: boolean;
  testimonials?: TestimonialsConfig;
  showFooter?: boolean;
  footerNote?: string;
  footer?: FooterConfig;
  slider?: SliderConfig;
  video?: VideoConfig;
  faq?: FAQConfig;
  richText?: RichTextConfig;
  sectionOrder?: MovableSectionId[];
}

interface StoreDoc {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  storeType?: 'physical' | 'digital';
  logo?: string;
  favicon?: string;
  theme?: { templateId?: string } & Record<string, unknown>;
  markets?: PublicMarket[];
  settings?: {
    currency?: string;
    language?: string;
    direction?: 'ltr' | 'rtl';
    storefront?: StorefrontConfig;
    whatsapp?: WhatsappConfig;
  };
  integrations?: {
    marketing?: MarketingConfig;
  };
}

interface ResolvedMarketHint {
  country: string;
  currency: string;
  source?: string;
}

interface ProductDoc {
  _id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  slug: string;
  images?: string[];
  description?: string;
  type?: 'physical' | 'digital';
  digitalKind?: 'download' | 'course' | 'license' | 'membership' | 'service';
  digitalAssets?: Array<{ id: string; name: string; kind: string; size?: number }>;
  /** Stock côté physique (digital n'utilise pas ce champ). */
  stock?: number;
  trackInventory?: boolean;
  /** createdAt utilisé pour le tri 'recent' — peut manquer sur les anciens docs. */
  createdAt?: string;
}

/**
 * Convertit un produit demo au format ProductDoc attendu par `<ProductCard>`.
 * Le slug commence par `__demo-` pour qu'on détecte qu'il s'agit d'un exemple.
 */
function demoToProductDoc(demo: DemoProduct, isDigital: boolean): ProductDoc {
  const images = [demo.image, ...(demo.images || [])].filter(Boolean);
  const digital = isDigital || !!demo.digitalKind;
  return {
    _id: `demo-${demo.id}`,
    name: demo.name,
    price: demo.price,
    compareAtPrice: demo.originalPrice,
    slug: `__demo-${demo.id}`,
    images,
    description: demo.description,
    type: digital ? 'digital' : 'physical',
    digitalKind: digital ? demo.digitalKind || 'download' : undefined,
  };
}

/**
 * Vitrine encore vide : exemples du thème, du même type que la boutique.
 */
function getStoreDemoProducts(store: StoreDoc, isDigital: boolean): ProductDoc[] {
  const templateId = (store.theme as { templateId?: string } | undefined)?.templateId;
  const demos = getDemoProductsByTheme(templateId || '', isDigital ? 'digital' : 'physical');
  return demos.map((d) => demoToProductDoc(d, isDigital));
}

/**
 * Applique le tri / la limite / le filtre stock définis par le vendeur dans
 * /dashboard/stores/:id/sections (StorefrontSettings.productsGrid*). Pure :
 * ne mute pas l'array d'entrée. Si aucune option n'est définie, retourne
 * la liste telle quelle (rétro-compat).
 */
function applyGridSettings(
  products: ProductDoc[],
  sf: {
    productsGridMaxItems?: number;
    productsGridSort?: 'recent' | 'price-asc' | 'price-desc' | 'name-asc';
    productsGridHideOutOfStock?: boolean;
  },
): ProductDoc[] {
  let out = [...products];

  if (sf.productsGridHideOutOfStock) {
    // Digital products n'ont pas de stock → on les garde toujours visibles.
    out = out.filter((p) =>
      p.type === 'digital'
      || p.trackInventory === false
      || typeof p.stock !== 'number'
      || p.stock > 0
    );
  }

  switch (sf.productsGridSort) {
    case 'price-asc':
      out.sort((a, b) => (a.price || 0) - (b.price || 0));
      break;
    case 'price-desc':
      out.sort((a, b) => (b.price || 0) - (a.price || 0));
      break;
    case 'name-asc':
      out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      break;
    case 'recent':
    default:
      // 'recent' = ordre fourni par l'API (sort {updatedAt: -1}), pas de
      // ré-tri ici. On garde le comportement par défaut.
      break;
  }

  if (sf.productsGridMaxItems && sf.productsGridMaxItems > 0) {
    out = out.slice(0, sf.productsGridMaxItems);
  }

  return out;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { storeSlug } = await params;
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  try {
    const res = await fetch(`${apiBase}/api/public/store-by-slug/${storeSlug}`, {
      next: { revalidate: 60, tags: [`store:${storeSlug}`] },
    });
    if (!res.ok) return {};
    const { store } = (await res.json()) as { store?: StoreDoc };
    if (!store) return {};
    const icon = mediaUrl(store.favicon || store.logo);
    return {
      // `absolute` court-circuite le template `%s · FlexioPage` racine —
      // sinon l'onglet affiche "boutique · FlexioPage" au lieu du nom seul.
      title: { absolute: store.name },
      description: store.description,
      ...(icon ? { icons: { icon } } : {}),
    };
  } catch {
    return {};
  }
}

function resolveTheme(store: StoreDoc): ThemeTokens {
  return resolveStoreTheme(store);
}

interface DraftStoreInfo {
  _id: string;
  name: string;
  slug: string;
  logo?: string;
  storeType?: 'physical' | 'digital';
}

export default async function PublicStorePage({ params }: Props) {
  const { storeSlug } = await params;
  const apiBase = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  let store: StoreDoc | null = null;
  let products: ProductDoc[] = [];
  let market: ResolvedMarketHint | null = null;
  let draftStore: DraftStoreInfo | null = null;
  let geoBlock: { name?: string; logo?: string; visitorCountry?: string | null; allowedCountries?: string[] } | null = null;

  // Forward the cookie pays + cf-ipcountry au backend pour qu'il résolve le
  // bon market. Sans ça, le SSR perd la préférence buyer (cookie posé client).
  // ISR désactivée sur ces deux routes : la réponse dépend de la requête.
  const cookieStore = await cookies();
  const fwdCookie = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  // Preview mode : cookie `preview_auth` posé par l'éditeur → on ajoute
  // ?preview=1 + Authorization Bearer pour que le backend fusionne le
  // previewDraft dans la réponse. Aucune influence si le cookie n'existe pas.
  const previewToken = cookieStore.get('preview_auth')?.value;
  const previewQuery = previewToken ? '?preview=1' : '';
  const geoHeaders = await storefrontGeoHeaders();
  const previewAuthHeader: HeadersInit = previewToken
    ? { Authorization: `Bearer ${previewToken}` }
    : {};

  try {
    const [storeRes, productsRes] = await Promise.all([
      fetch(`${apiBase}/api/public/store-by-slug/${storeSlug}${previewQuery}`, {
        cache: 'no-store',
        headers: {
          ...(fwdCookie ? { Cookie: fwdCookie } : {}),
          ...previewAuthHeader,
          ...geoHeaders,
        },
      }),
      fetch(`${apiBase}/api/public/stores/${storeSlug}/products`, {
        cache: 'no-store',
        headers: {
          ...(fwdCookie ? { Cookie: fwdCookie } : {}),
          ...previewAuthHeader,
          ...geoHeaders,
        },
      }),
    ]);
    if (storeRes.ok) {
      const d = (await storeRes.json()) as {
        store?: StoreDoc | DraftStoreInfo;
        market?: ResolvedMarketHint;
        unpublished?: boolean;
        geoBlocked?: boolean;
        visitorCountry?: string | null;
        allowedCountries?: string[];
      };
      if (d.unpublished && d.store) {
        // Backend a explicitement signalé une boutique en brouillon — on
        // n'a reçu qu'un payload minimal sûr (pas de settings, pas de theme).
        draftStore = d.store as DraftStoreInfo;
      } else if (d.geoBlocked) {
        geoBlock = {
          name: d.store?.name,
          logo: (d.store as { logo?: string } | undefined)?.logo,
          visitorCountry: d.visitorCountry,
          allowedCountries: d.allowedCountries,
        };
      } else {
        store = (d.store as StoreDoc) ?? null;
        market = d.market ?? null;
      }
    }
    if (productsRes.ok && store) {
      const d = (await productsRes.json()) as { products?: ProductDoc[]; market?: ResolvedMarketHint };
      products = d.products || [];
      // Le payload products contient aussi un market — on prend celui-là en
      // priorité car il vient avec la résolution la plus fraîche.
      if (d.market) market = d.market;
    }
  } catch {
    // fallback
  }

  if (draftStore) {
    return <UnpublishedStoreView store={draftStore} />;
  }

  if (geoBlock) {
    return (
      <GeoBlockedScreen
        name={geoBlock.name}
        logo={geoBlock.logo}
        visitorCountry={geoBlock.visitorCountry}
        allowedCountries={geoBlock.allowedCountries}
      />
    );
  }

  if (!store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-rose-50 px-4">
        <div className="max-w-md rounded-3xl border border-border/60 bg-card p-10 text-center shadow-xl">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/30">
            <span className="text-2xl">?</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Boutique introuvable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Aucune boutique ne porte ce nom — l&apos;adresse est peut-être incorrecte ou la boutique a été supprimée.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-500/30 transition-transform hover:scale-105"
          >
            Retour à FlexioPage
          </Link>
        </div>
      </div>
    );
  }

  const theme = resolveTheme(store);
  const direction = store.settings?.direction || 'ltr';
  const language = store.settings?.language;
  // Devise pilotée par le market résolu (cookie ou géoloc) — settings.currency
  // ne sert plus que de fallback ultime pour les boutiques pré-migration.
  const currency = market?.currency || store.settings?.currency || 'USD';
  const enabledMarkets = (store.markets || []).filter((m) => m.enabled !== false);
  const fontsUrl = googleFontsHref(theme);
  const radius = RADIUS_PX[theme.borderRadius];

  const isDigital = store.storeType === 'digital';
  const sf = store.settings?.storefront || {};
  const showHero = sf.showHero !== false;
  const showGrid = sf.showProductsGrid !== false;
  const showFeatures = sf.showFeatures !== false;
  const showFooter = sf.showFooter !== false;

  // Thème VIP fondateur : la home rend une landing dédiée (Hero → Shop →
  // Features → Testimonials → CTA) au lieu du showcase section-based
  // standard. Navbar/AnnouncementBar/Footer restent inchangés pour que
  // cart/wishlist/product héritent d'une nav cohérente.
  if (theme.templateId === 'afro3dprod') {
    return (
      <>
        {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
        <MarketingPixels config={store.integrations?.marketing} />
        <StoreTracker storeId={store._id} type="page_view" />
        <div
          dir={direction}
          lang={language}
          className="min-h-screen"
          style={tokensToCssVars(theme)}
        >
          <AnnouncementBar config={sf.announcementBar} theme={theme} />
          <StoreNavbar
            storeName={store.name}
            storeSlug={store.slug}
            storeLogo={store.logo}
            theme={theme}
            config={sf.navbar}
            markets={enabledMarkets}
            currentMarketCountry={market?.country}
          />
          <Afro3dprodLanding store={store} products={products} currency={currency} />
          {showFooter && (
            <StoreFooter
              storeName={store.name}
              storeSlug={store.slug}
              storeLogo={store.logo}
              footerNote={sf.footerNote}
              config={sf.footer}
              theme={theme}
            />
          )}
        </div>
      </>
    );
  }

  // Thème conversion-first : landing DTC avec live trust bar, hero
  // cinétique, comparatif Nous vs Eux, countdown, sticky CTA mobile.
  // Navbar/AnnouncementBar/Footer restent partagés avec cart/product.
  if (theme.templateId === 'pulse-live') {
    return (
      <>
        {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
        <MarketingPixels config={store.integrations?.marketing} />
        <StoreTracker storeId={store._id} type="page_view" />
        <div
          dir={direction}
          lang={language}
          className="min-h-screen"
          style={tokensToCssVars(theme)}
        >
          <AnnouncementBar config={sf.announcementBar} theme={theme} />
          <StoreNavbar
            storeName={store.name}
            storeSlug={store.slug}
            storeLogo={store.logo}
            theme={theme}
            config={sf.navbar}
            markets={enabledMarkets}
            currentMarketCountry={market?.country}
          />
          <PulseLiveLanding store={store} products={products} currency={currency} />
          {showFooter && (
            <StoreFooter
              storeName={store.name}
              storeSlug={store.slug}
              storeLogo={store.logo}
              footerNote={sf.footerNote}
              config={sf.footer}
              theme={theme}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
      <MarketingPixels config={store.integrations?.marketing} />
      <StoreTracker storeId={store._id} type="page_view" />
      <div
        dir={direction}
        lang={language}
        className="min-h-screen"
        style={tokensToCssVars(theme)}
      >
        <AnnouncementBar config={sf.announcementBar} theme={theme} />
        <StoreNavbar
          storeName={store.name}
          storeSlug={store.slug}
          storeLogo={store.logo}
          theme={theme}
          config={sf.navbar}
          markets={enabledMarkets}
          currentMarketCountry={market?.country}
        />
        {/* Sections du corps rendues dans l'ordre choisi par le vendeur.
            Chaque entrée vérifie son propre flag `enabled` — une section
            vide reste hors du DOM. Nouveaux : video/faq/richText peuvent
            désormais être réordonnés depuis le dashboard. */}
        {(() => {
          const order = resolveSectionOrder(sf.sectionOrder);
          const blocks: Record<MovableSectionId, React.ReactNode> = {
            hero: showHero ? (
              <Hero
                store={store}
                theme={theme}
                isDigital={isDigital}
                currency={currency}
                featuredProduct={products.find((p) => p.images?.[0])}
              />
            ) : null,
            slider: (
              <StorefrontSlider
                config={sf.slider}
                primary={theme.primary}
                primaryFg={theme.primaryFg}
                borderRadius={theme.borderRadius === 'none' ? 0 : 9999}
              />
            ),
            products: showGrid ? (
              <ProductsGrid
                theme={theme}
                products={applyGridSettings(products, sf)}
                storeSlug={store.slug}
                currency={currency}
                isDigital={isDigital}
                title={sf.productsGridTitle}
                subtitle={sf.productsGridSubtitle}
                columnsOverride={sf.productsGridColumns}
                discountAnim={sf.discountBadgeAnimation}
                store={store}
              />
            ) : null,
            testimonials: <StorefrontTestimonials config={sf.testimonials} theme={theme} />,
            video: <StorefrontVideo config={sf.video} theme={theme} />,
            faq: <StorefrontFAQ config={sf.faq} theme={theme} />,
            richText: <StorefrontRichText config={sf.richText} theme={theme} />,
            // « featuredProduct » — le type est réservé pour le futur block
            // vitrine mono-produit ; rien à rendre tant qu'il n'existe pas.
            featuredProduct: null,
          };
          return (
            <>
              {order.map((id) => (
                <React.Fragment key={id}>{blocks[id]}</React.Fragment>
              ))}
            </>
          );
        })()}
        {isDigital && showFeatures && <DigitalTrustStrip theme={theme} />}
        {isDigital && showFeatures && <DigitalGuarantee theme={theme} />}
        {showFooter && (
          <StoreFooter
            storeName={store.name}
            storeSlug={store.slug}
            storeLogo={store.logo}
            footerNote={sf.footerNote}
            config={sf.footer}
            theme={theme}
          />
        )}
        {/* WhatsApp button is mounted by the parent /store/[slug]/layout.tsx
            so it appears on every storefront route, not just the homepage. */}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// HEADER
// ─────────────────────────────────────────────────────────────────────
function Header({ store, theme }: { store: StoreDoc; theme: ThemeTokens }) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-xl"
      style={{
        borderColor: theme.border,
        backgroundColor: hexA(theme.background, 0.85),
      }}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:h-16 sm:px-6">
        <Link
          href={`/${store.slug}`}
          className="truncate text-base font-bold tracking-tight sm:text-xl"
          style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
        >
          {store.name}
        </Link>
        <Link
          href="/login"
          className="shrink-0 text-xs transition-colors sm:text-sm"
          style={{ color: theme.muted }}
        >
          <span className="hidden sm:inline">Espace marchand</span>
          <span className="sm:hidden">Marchand</span>
        </Link>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────
// HERO — five structurally distinct layouts driven by theme.layout.hero
// ─────────────────────────────────────────────────────────────────────
function HeroPattern({ theme }: { theme: ThemeTokens }) {
  if (theme.pattern === 'grid') {
    return (
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `linear-gradient(${theme.border} 1px, transparent 1px), linear-gradient(90deg, ${theme.border} 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 70%)',
        }}
        aria-hidden
      />
    );
  }
  if (theme.pattern === 'mesh') {
    return (
      <>
        <div
          className="pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full blur-3xl opacity-50"
          style={{ backgroundColor: theme.gradientFrom }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-24 top-20 h-[360px] w-[360px] rounded-full blur-3xl opacity-40"
          style={{ backgroundColor: theme.gradientTo }}
          aria-hidden
        />
      </>
    );
  }
  return null;
}

function HeroCta({ theme, label }: { theme: ThemeTokens; label: string }) {
  const isTech = theme.style === 'tech';
  return (
    <a
      href="#products"
      className="inline-flex h-12 items-center gap-2 px-7 text-sm font-semibold transition-all hover:scale-[1.02]"
      style={{
        background: isTech
          ? `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`
          : theme.primary,
        color: theme.primaryFg,
        borderRadius: theme.borderRadius === 'none' ? '0' : '999px',
        boxShadow:
          theme.shadow === 'glow'
            ? `0 8px 32px ${hexA(theme.primary, 0.45)}`
            : theme.shadow === 'soft'
              ? `0 12px 28px ${hexA(theme.primary, 0.25)}`
              : `0 2px 0 ${theme.primary}`,
      }}
    >
      {label}
      <span aria-hidden>→</span>
    </a>
  );
}

function Hero({
  store,
  theme,
  isDigital = false,
  featuredProduct,
  currency = 'USD',
}: {
  store: StoreDoc;
  theme: ThemeTokens;
  isDigital?: boolean;
  featuredProduct?: ProductDoc;
  currency?: string;
}) {
  const layout = theme.layout?.hero || 'centered';
  const title = store.settings?.storefront?.heroTitle || store.name;
  const subtitle = store.settings?.storefront?.heroSubtitle || store.description;
  const heroImageRaw = store.settings?.storefront?.heroImage;
  const heroImageMobileRaw = store.settings?.storefront?.heroImageMobile;
  const heroVideoRaw = store.settings?.storefront?.heroVideo;
  const heroVideoMobileRaw = store.settings?.storefront?.heroVideoMobile;
  const hasMedia = !!(heroImageRaw || heroVideoRaw || heroImageMobileRaw || heroVideoMobileRaw);
  const eyebrow = isDigital ? 'Téléchargement instantané' : 'Nouvelle collection';
  const radius = RADIUS_PX[theme.borderRadius];

  const titleSize =
    theme.fontDisplaySize === 'xlarge' ? 'text-4xl sm:text-6xl lg:text-7xl' :
    theme.fontDisplaySize === 'large'  ? 'text-3xl sm:text-5xl lg:text-6xl' : 'text-3xl sm:text-4xl lg:text-5xl';
  const featuredImage = featuredProduct?.images?.[0];
  const featuredSrc = featuredImage ? (mediaUrl(featuredImage) || featuredImage) : '';
  const trust = ['Paiement à la livraison', 'Livraison à domicile', 'Service client'];

  // When the seller uploads hero media (image OR video) we render a dedicated
  // media-cover layout (background + dark scrim + white text) instead of one of
  // the 5 layout variants — the picked media is a strong creative choice
  // that should drive the hero, not compete with a placeholder visual.
  if (hasMedia) {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: theme.surfaceMuted, minHeight: 420 }}>
        <HeroMedia
          videoUrl={heroVideoRaw}
          imageUrl={heroImageRaw}
          videoUrlMobile={heroVideoMobileRaw}
          imageUrlMobile={heroImageMobileRaw}
          overlay="dark"
          alt=""
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:py-36">
          <div className="mx-auto max-w-3xl text-center">
            <div
              className="mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur"
              style={{ borderColor: 'rgba(255,255,255,0.35)', color: '#fff', backgroundColor: 'rgba(255,255,255,0.12)' }}
            >
              <span className="relative grid h-1.5 w-1.5 place-items-center">
                <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ backgroundColor: theme.primary }} />
                <span className="relative h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.primary }} />
              </span>
              {eyebrow}
            </div>
            <h1
              className={`${titleSize} font-bold leading-[1.05] tracking-tight text-white`}
              style={{ fontFamily: theme.fontHeading, textShadow: '0 2px 16px rgba(0,0,0,0.35)' }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg"
                style={{ fontFamily: theme.fontBody, textShadow: '0 1px 8px rgba(0,0,0,0.35)' }}
              >
                {subtitle}
              </p>
            )}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <HeroCta theme={theme} label="Découvrir nos produits" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ── FULLBLEED — edge-to-edge color block, oversized uppercase type ──
  if (layout === 'fullbleed') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: theme.surfaceMuted }}>
        <HeroPattern theme={theme} />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:py-32">
          <div
            className="mb-6 inline-flex items-center gap-2 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em]"
            style={{ backgroundColor: theme.primary, color: theme.primaryFg }}
          >
            {eyebrow}
          </div>
          <h1
            className={`${titleSize} max-w-4xl font-black uppercase leading-[0.92] tracking-tight`}
            style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="mt-6 max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ color: theme.muted, fontFamily: theme.fontBody }}
            >
              {subtitle}
            </p>
          )}
          <div className="mt-9">
            <HeroCta theme={theme} label="Voir les produits" />
          </div>
        </div>
      </section>
    );
  }

  // ── EDITORIAL — magazine : grand sérif à gauche, photo produit à droite ──
  if (layout === 'editorial') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: theme.background }}>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1.05fr_0.95fr] md:py-16">
          <div>
            <div
              className="mb-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.3em]"
              style={{ color: theme.accent }}
            >
              <span className="h-px w-10" style={{ backgroundColor: theme.accent }} />
              {isDigital ? 'Sélection digitale' : 'Collection'}
            </div>
            <h1
              className={`${titleSize} font-bold leading-[0.95] tracking-tight`}
              style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                className="mt-6 max-w-md text-base leading-relaxed"
                style={{ color: theme.muted, fontFamily: theme.fontBody }}
              >
                {subtitle}
              </p>
            )}
            <div className="mt-8">
              <HeroCta theme={theme} label="Voir la collection" />
            </div>
          </div>
          {featuredSrc && (
            <div className="relative aspect-[4/5] overflow-hidden" style={{ backgroundColor: theme.surfaceMuted }}>
              <Image src={featuredSrc} alt="" fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 46vw" />
            </div>
          )}
        </div>
      </section>
    );
  }

  // ── SPLIT — copy left, decorative visual panel right ──
  if (layout === 'split') {
    return (
      <section className="relative overflow-hidden" style={{ backgroundColor: theme.background }}>
        <HeroPattern theme={theme} />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-center lg:py-28">
          <div>
            <div
              className="mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur"
              style={{ borderColor: theme.border, color: theme.primary, backgroundColor: hexA(theme.surface, 0.6) }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.primary }} />
              {eyebrow}
            </div>
            <h1
              className={`${titleSize} font-bold leading-[1.05] tracking-tight`}
              style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-6 max-w-lg text-base leading-relaxed" style={{ color: theme.muted, fontFamily: theme.fontBody }}>
                {subtitle}
              </p>
            )}
            <div className="mt-8">
              <HeroCta theme={theme} label="Découvrir nos produits" />
            </div>
          </div>
          <div
            className="relative aspect-[4/5] overflow-hidden lg:aspect-[4/5]"
            style={{
              borderRadius: radius,
              background: featuredSrc ? theme.surfaceMuted : `linear-gradient(160deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
            }}
          >
            {featuredSrc && (
              <Image src={featuredSrc} alt="" fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 50vw" />
            )}
          </div>
        </div>
      </section>
    );
  }

  // ── MINIMAL — stark, type-only, generous whitespace ──
  if (layout === 'minimal') {
    return (
      <section className="relative" style={{ backgroundColor: theme.background }}>
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:py-36">
          <div
            className="mb-6 text-[11px] font-bold uppercase tracking-[0.35em]"
            style={{ color: theme.muted }}
          >
            {eyebrow}
          </div>
          <h1
            className={`${titleSize} max-w-3xl font-extrabold leading-[1] tracking-tight`}
            style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-6 max-w-lg text-base leading-relaxed" style={{ color: theme.muted, fontFamily: theme.fontBody }}>
              {subtitle}
            </p>
          )}
          <div className="mt-9 flex items-center gap-5">
            <HeroCta theme={theme} label="Parcourir" />
          </div>
          <div className="mt-14 h-px w-full" style={{ backgroundColor: theme.border }} />
        </div>
      </section>
    );
  }

  // ── CATALOG — bandeau court : la grille produit arrive tout de suite ──
  if (layout === 'catalog') {
    return (
      <section style={{ backgroundColor: theme.background }}>
        <div className="border-b" style={{ borderColor: theme.border, backgroundColor: theme.surfaceMuted }}>
          <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: theme.muted }}>
            {trust.map((item, i) => (
              <li key={item} className="inline-flex items-center gap-3">
                {i > 0 && <span aria-hidden style={{ color: theme.primary }}>·</span>}
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:py-10">
          <div className="max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: theme.primary }}>
              {eyebrow}
            </p>
            <h1
              className={`${titleSize} mt-2 font-bold leading-[1.05] tracking-tight`}
              style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-3 max-w-lg text-sm leading-relaxed sm:text-base" style={{ color: theme.muted, fontFamily: theme.fontBody }}>
                {subtitle}
              </p>
            )}
          </div>
          <HeroCta theme={theme} label="Voir le catalogue" />
        </div>
      </section>
    );
  }

  // ── OFFER — produit phare à côté de l'offre, preuves sous le bouton ──
  if (layout === 'offer') {
    return (
      <section style={{ backgroundColor: theme.background }}>
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 sm:py-12 md:grid-cols-2 md:py-14">
          <div className="order-2 md:order-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
              {eyebrow}
            </p>
            <h1
              className={`${titleSize} mt-3 font-extrabold leading-[1.02] tracking-tight`}
              style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: theme.muted, fontFamily: theme.fontBody }}>
                {subtitle}
              </p>
            )}
            <div className="mt-6">
              <HeroCta theme={theme} label="Commander" />
            </div>
            <ul className="mt-5 flex flex-wrap gap-2">
              {trust.map((item) => (
                <li
                  key={item}
                  className="border px-3 py-1 text-[11px] font-semibold"
                  style={{
                    borderColor: theme.border,
                    color: theme.foreground,
                    backgroundColor: theme.surface,
                    borderRadius: radius,
                  }}
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
          {featuredProduct && featuredSrc ? (
            <a
              href={`/${store.slug}/product/${featuredProduct.slug}`}
              className="order-1 block overflow-hidden border md:order-2"
              style={{ borderColor: theme.border, borderRadius: radius, backgroundColor: theme.surface }}
            >
              <div className="relative aspect-[4/5]" style={{ backgroundColor: theme.surfaceMuted }}>
                <Image src={featuredSrc} alt={featuredProduct.name} fill priority className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
              </div>
              <div className="flex items-end justify-between gap-3 p-4">
                <div>
                  <p className="text-base font-semibold leading-snug" style={{ fontFamily: theme.fontHeading, color: theme.foreground }}>
                    {featuredProduct.name}
                  </p>
                  <p className="mt-1 text-sm font-medium" style={{ color: theme.primary }}>
                    {formatCurrency(featuredProduct.price, currency)}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold" style={{ color: theme.foreground }}>Voir →</span>
              </div>
            </a>
          ) : (
            <div
              className="order-1 aspect-[4/5] md:order-2"
              style={{ borderRadius: radius, background: `linear-gradient(160deg, ${theme.gradientFrom}, ${theme.gradientTo})` }}
            />
          )}
        </div>
      </section>
    );
  }

  // ── CENTERED — default: badge + centered stack ──
  return (
    <section className="relative overflow-hidden" style={{ backgroundColor: theme.background }}>
      <HeroPattern theme={theme} />
      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-28">
        <div className="mx-auto max-w-3xl text-center">
          <div
            className="mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur"
            style={{ borderColor: theme.border, color: theme.foreground, backgroundColor: hexA(theme.surface, 0.6) }}
          >
            <span className="relative grid h-1.5 w-1.5 place-items-center">
              <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ backgroundColor: theme.primary }} />
              <span className="relative h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.primary }} />
            </span>
            {eyebrow}
          </div>
          <h1
            className={`${titleSize} font-bold leading-[1.05] tracking-tight`}
            style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mx-auto mt-6 max-w-2xl leading-relaxed" style={{ color: theme.muted, fontFamily: theme.fontBody }}>
              {subtitle}
            </p>
          )}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <HeroCta theme={theme} label="Découvrir nos produits" />
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// PRODUCTS GRID
// ─────────────────────────────────────────────────────────────────────
const KIND_LABEL: Record<string, string> = {
  download: 'Téléchargement',
  course: 'Cours',
  license: 'Licence',
  membership: 'Accès membre',
  service: 'Prestation',
};

const GRID_COLS_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
};

function ProductCard({
  product: p,
  theme,
  storeSlug,
  currency,
  isDigital,
  index = 0,
  discountAnim,
}: {
  product: ProductDoc;
  theme: ThemeTokens;
  storeSlug: string;
  currency: string;
  isDigital: boolean;
  /** Position in the grid — drives the stagger animation delay. */
  index?: number;
  discountAnim?: DiscountBadgeAnimation;
}) {
  const cardStyle = theme.layout?.productCard || 'classic';
  const radius = RADIUS_PX[theme.borderRadius];
  const hasDiscount = p.compareAtPrice && p.compareAtPrice > p.price;
  const discountPct = hasDiscount
    ? Math.round(((p.compareAtPrice! - p.price) / p.compareAtPrice!) * 100)
    : 0;
  const href = `/${storeSlug}/product/${p.slug}`;
  const pillRadius = theme.borderRadius === 'none' ? '0' : '999px';
  // Stagger delay capped so big grids stay snappy. Inline so SSR matches.
  const revealDelay = `${Math.min(index, 11) * 60}ms`;

  const image = (
    <>
      {p.images?.[0] ? (
        <Image
          src={mediaUrl(p.images[0]) || p.images[0]}
          alt={p.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          // First 4 cards above the fold get priority — boosts LCP on
          // mobile where the grid is 2-up. The rest lazy-load by default.
          priority={index < 4}
          unoptimized={mediaUrl(p.images[0])?.includes('cloudinary') ?? false}
          placeholder="blur"
          blurDataURL={IMAGE_BLUR_DATA_URL}
          className={
            cardStyle === 'editorial' || cardStyle === 'minimal'
              ? 'object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]'
              : 'object-cover transition-transform duration-700 ease-out group-hover:scale-105'
          }
        />
      ) : (
        <div className="grid h-full place-items-center text-xs" style={{ color: theme.muted }}>
          No image
        </div>
      )}
      {/* Diagonal gloss sweep on hover — same trick used in luxury e-commerce */}
      <span className="pc-shimmer pointer-events-none absolute inset-0" aria-hidden />
    </>
  );

  const discountBadge = hasDiscount && (
    <span
      className={`${discountBadgeAnimClass(discountAnim)} absolute left-3 top-3 px-2 py-1 text-[10px] font-bold uppercase tracking-wider`}
      style={{ backgroundColor: theme.primary, color: theme.primaryFg, borderRadius: pillRadius }}
    >
      −{discountPct}%
    </span>
  );

  // "Voir" pill that slides in from the bottom on hover — modern micro CTA.
  const quickViewPill = (
    <span
      className="pc-quickview pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center pb-3 opacity-0 transition-all duration-300"
      aria-hidden
    >
      <span
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold backdrop-blur"
        style={{
          backgroundColor: hexA(theme.surface, 0.92),
          color: theme.foreground,
          border: `1px solid ${theme.border}`,
          borderRadius: pillRadius,
          boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
        }}
      >
        Voir le produit
        <span aria-hidden>→</span>
      </span>
    </span>
  );
  const kindBadge = isDigital && p.digitalKind && (
    <span
      className="absolute right-3 top-3 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur"
      style={{
        backgroundColor: hexA(theme.surface, 0.85),
        color: theme.foreground,
        border: `1px solid ${theme.border}`,
        borderRadius: pillRadius,
      }}
    >
      {KIND_LABEL[p.digitalKind] || 'Digital'}
    </span>
  );
  // Wrap allows the compare price to drop to a 2nd line on very narrow
  // mobile cards instead of overflowing; whitespace-nowrap keeps each
  // formatted amount atomic so "45 000 XOF" never splits mid-number.
  const priceRow = (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
      <span
        className="whitespace-nowrap text-sm font-bold sm:text-base"
        style={{ color: theme.primary }}
      >
        {formatCurrency(p.price, currency)}
      </span>
      {hasDiscount && (
        <span
          className="whitespace-nowrap text-xs font-medium line-through opacity-80 sm:text-[13px]"
          style={{ color: theme.muted }}
        >
          {formatCurrency(p.compareAtPrice!, currency)}
        </span>
      )}
    </div>
  );

  // ── OVERLAY — text on top of the image with a dark scrim ──
  if (cardStyle === 'overlay') {
    return (
      <Link
        key={p._id}
        href={href}
        className="pc-reveal group relative block aspect-[4/5] overflow-hidden transition-transform duration-500 hover:-translate-y-1"
        style={{ borderRadius: radius, backgroundColor: theme.surfaceMuted, animationDelay: revealDelay }}
      >
        {image}
        <div className="absolute inset-x-0 bottom-0 h-2/5" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.82), rgba(0,0,0,0))' }} aria-hidden />
        {discountBadge}
        {kindBadge}
        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-4">
          <h3 className="line-clamp-2 break-words text-[13px] font-bold uppercase leading-snug tracking-tight text-white sm:text-base" style={{ fontFamily: theme.fontHeading }}>
            {p.name}
          </h3>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span
              className="whitespace-nowrap text-sm font-bold sm:text-base"
              style={{ color: theme.primary }}
            >
              {formatCurrency(p.price, currency)}
            </span>
            {hasDiscount && (
              <span className="whitespace-nowrap text-xs font-medium text-white/70 line-through sm:text-[13px]">
                {formatCurrency(p.compareAtPrice!, currency)}
              </span>
            )}
          </div>
        </div>
      </Link>
    );
  }

  // ── EDITORIAL — borderless, flat image, serif name below ──
  if (cardStyle === 'editorial') {
    return (
      <Link
        key={p._id}
        href={href}
        className="pc-reveal group block"
        style={{ animationDelay: revealDelay }}
      >
        <div className="relative aspect-[3/4] overflow-hidden" style={{ backgroundColor: theme.surfaceMuted }}>
          {image}
          {discountBadge}
          {kindBadge}
          {quickViewPill}
        </div>
        <div className="pt-3 transition-colors">
          <h3
            className="text-lg font-medium leading-snug transition-colors group-hover:opacity-80 sm:text-xl"
            style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
          >
            {p.name}
          </h3>
          <div className="mt-1">{priceRow}</div>
        </div>
      </Link>
    );
  }

  // ── MINIMAL — tight, thin hairline, text hugs the image ──
  if (cardStyle === 'minimal') {
    return (
      <Link
        key={p._id}
        href={href}
        className="pc-reveal group block overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
        style={{
          borderRadius: radius,
          border: `1px solid ${theme.border}`,
          backgroundColor: theme.surface,
          animationDelay: revealDelay,
        }}
      >
        <div className="relative aspect-square overflow-hidden" style={{ backgroundColor: theme.surfaceMuted }}>
          {image}
          {discountBadge}
          {kindBadge}
          {quickViewPill}
        </div>
        <div className="px-3 py-2.5">
          <h3 className="truncate text-sm font-semibold tracking-tight" style={{ color: theme.foreground }}>
            {p.name}
          </h3>
          <div className="mt-1">{priceRow}</div>
        </div>
      </Link>
    );
  }

  // ── CLASSIC — default: bordered card, image then padded text block ──
  return (
    <Link
      key={p._id}
      href={href}
      className="pc-reveal group block overflow-hidden border transition-all duration-500 hover:-translate-y-1.5"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        borderRadius: radius,
        boxShadow:
          theme.shadow === 'glow'
            ? `0 4px 20px ${hexA(theme.primary, 0.12)}`
            : theme.shadow === 'soft'
              ? '0 4px 12px rgba(0,0,0,0.05)'
              : '0 1px 0 rgba(0,0,0,0.04)',
        // Make the hover shadow heavier — set via CSS var so the override sticks
        // across themes without needing per-shadow JS branches.
        ['--pc-hover-shadow' as string]:
          theme.shadow === 'glow'
            ? `0 16px 38px ${hexA(theme.primary, 0.22)}`
            : '0 16px 32px rgba(0,0,0,0.12)',
        animationDelay: revealDelay,
      }}
    >
      <div className="relative aspect-square overflow-hidden" style={{ backgroundColor: theme.surfaceMuted }}>
        {image}
        {discountBadge}
        {kindBadge}
        {quickViewPill}
      </div>
      <div className="p-3 sm:p-5">
        <h3
          className="line-clamp-2 text-sm font-semibold leading-snug tracking-tight transition-colors group-hover:opacity-90 sm:text-base"
          style={{ fontFamily: theme.fontBody, color: theme.foreground }}
        >
          {p.name}
        </h3>
        <div className="mt-1.5 sm:mt-2">{priceRow}</div>
      </div>
    </Link>
  );
}

function ProductsGrid({
  theme,
  products,
  storeSlug,
  currency,
  isDigital = false,
  title,
  subtitle,
  columnsOverride,
  discountAnim,
  store,
}: {
  theme: ThemeTokens;
  products: ProductDoc[];
  storeSlug: string;
  currency: string;
  isDigital?: boolean;
  title?: string;
  /** Sous-titre custom (override le texte 'Tous nos produits, choisis avec soin'). */
  subtitle?: string;
  /** Override du nombre de colonnes (sinon, valeur du thème). */
  columnsOverride?: 2 | 3 | 4;
  /** Motion class for the "-XX%" discount pill. Undefined → default pulse. */
  discountAnim?: DiscountBadgeAnimation;
  /** Store — sert à charger les produits demo du thème quand `products` est vide. */
  store?: StoreDoc;
}) {
  const radius = RADIUS_PX[theme.borderRadius];
  // "Bold" nav themes (Volt, Studio) also use loud uppercase section heads.
  const uppercase = theme.layout?.nav === 'bold';
  // Editorial / left-aligned section heads vs centered ones.
  const shopHead = theme.layout?.hero === 'catalog' || theme.layout?.hero === 'offer';
  const leftAlign = theme.layout?.hero === 'editorial' || theme.layout?.hero === 'minimal' || shopHead;
  // Le vendeur peut forcer le nombre de colonnes — sinon, fallback sur le thème.
  const cols = columnsOverride || theme.layout?.gridColumns || 3;
  const gridClass = GRID_COLS_CLASS[cols] || GRID_COLS_CLASS[3];

  return (
    <section
      id="products"
      className="border-t"
      style={{ borderColor: theme.border, backgroundColor: theme.background }}
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:py-20">
        <div className={`mb-7 sm:mb-10 ${leftAlign ? '' : 'text-center'}`}>
          {leftAlign && !shopHead && (
            <div
              className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] sm:text-xs"
              style={{ color: theme.accent }}
            >
              — Sélection
            </div>
          )}
          <h2
            className={`text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl ${uppercase ? 'uppercase' : ''}`}
            style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
          >
            {title || 'Nos produits'}
          </h2>
          {!leftAlign && (
            <p className="mt-2 text-xs sm:text-sm" style={{ color: theme.muted }}>
              {subtitle?.trim() || 'Tous nos produits, choisis avec soin.'}
            </p>
          )}
          {leftAlign && subtitle?.trim() && (
            <p className="mt-2 text-xs sm:text-sm" style={{ color: theme.muted }}>
              {subtitle.trim()}
            </p>
          )}
        </div>

        {(() => {
          // Store vide + thème couvert par les demos → on affiche des exemples
          // pour que le vendeur voie son storefront « vivant » dès la 1ʳᵉ minute.
          // Bandeau explicite en tête pour ne pas tromper d'éventuels visiteurs
          // arrivés tôt, et pointer-events:none sur les cartes pour empêcher
          // les clics vers des pages produit qui n'existent pas.
          const demoProducts = products.length === 0 && store
            ? getStoreDemoProducts(store, isDigital)
            : [];
          if (products.length === 0 && demoProducts.length === 0) {
            return (
              <div
                className="grid place-items-center border border-dashed p-10 text-sm sm:p-16"
                style={{
                  borderColor: theme.border,
                  color: theme.muted,
                  backgroundColor: theme.surfaceMuted,
                  borderRadius: radius,
                }}
              >
                Aucun produit pour l&apos;instant.
              </div>
            );
          }
          const showDemos = products.length === 0 && demoProducts.length > 0;
          const displayed = showDemos ? demoProducts : products;
          return (
            <>
              {showDemos && (
                <div
                  className="mb-4 flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs sm:text-sm"
                  style={{
                    borderColor: theme.border,
                    color: theme.muted,
                    backgroundColor: theme.surfaceMuted,
                  }}
                >
                  <span aria-hidden className="text-base">🛠️</span>
                  <span>
                    <strong style={{ color: theme.foreground }}>Boutique en cours de configuration.</strong>{' '}
                    Ces produits sont des <em>exemples</em> pour prévisualiser le thème — ils ne sont pas
                    disponibles à l&apos;achat. Ajoute tes vrais produits depuis ton dashboard.
                  </span>
                </div>
              )}
              <div
                className={`grid gap-3 sm:gap-6 ${gridClass}`}
                // Cartes non-cliquables en mode démo : évite toute navigation
                // vers une page produit inexistante. Le hover CSS reste actif.
                style={showDemos ? { pointerEvents: 'none' } : undefined}
              >
                {displayed.map((p, i) => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    theme={theme}
                    storeSlug={storeSlug}
                    currency={currency}
                    isDigital={isDigital}
                    index={i}
                    discountAnim={discountAnim}
                  />
                ))}
              </div>
            </>
          );
        })()}
        {/* Product-card animations — colocated so the section is self-contained.
            `pc-reveal` runs once on mount; per-card delay comes from inline
            style. Hover-only effects degrade gracefully without JS. */}
        <style>{`
          @keyframes pcReveal {
            from { opacity: 0; transform: translateY(14px); }
            to   { opacity: 1; transform: translateY(0); }
          }
          .pc-reveal {
            opacity: 0;
            animation: pcReveal 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }

          @keyframes pcBadgePulse {
            0%, 100% { transform: scale(1);    box-shadow: 0 0 0 0 rgba(0,0,0,0.12); }
            50%      { transform: scale(1.06); box-shadow: 0 0 0 6px rgba(0,0,0,0); }
          }
          .pc-badge-pulse { animation: pcBadgePulse 2.2s ease-in-out infinite; }

          /* Diagonal gloss that sweeps the image on hover — pure CSS, GPU only. */
          .pc-shimmer {
            background: linear-gradient(115deg,
              transparent 0%,
              transparent 40%,
              rgba(255,255,255,0.20) 50%,
              transparent 60%,
              transparent 100%);
            background-size: 200% 100%;
            background-position: 200% 0;
            opacity: 0;
            transition: opacity 0.4s ease, background-position 0.9s ease;
          }
          .group:hover .pc-shimmer {
            opacity: 1;
            background-position: -100% 0;
          }

          /* Quick-view pill — slides up + fades in on hover */
          .group:hover .pc-quickview {
            opacity: 1;
            transform: translateY(-4px);
          }

          /* Heavier shadow on hover for classic cards (override the inline shadow). */
          .group:hover {
            box-shadow: var(--pc-hover-shadow, inherit);
          }

          @media (prefers-reduced-motion: reduce) {
            .pc-reveal,
            .pc-badge-pulse,
            .pc-shimmer,
            .pc-quickview { animation: none !important; transition: none !important; opacity: 1 !important; transform: none !important; }
          }
        `}</style>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// FOOTER
// ─────────────────────────────────────────────────────────────────────
function Footer({ store, theme }: { store: StoreDoc; theme: ThemeTokens }) {
  return (
    <footer
      className="border-t"
      style={{
        borderColor: theme.border,
        backgroundColor: theme.surfaceMuted,
        color: theme.muted,
      }}
    >
      <div className="mx-auto max-w-6xl px-4 py-8 text-center text-sm sm:px-6 sm:py-10">
        <span
          className="font-bold tracking-tight"
          style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
        >
          {store.name}
        </span>
        <p className="mt-2 text-[11px] sm:text-xs">
          © {new Date().getFullYear()} {store.name}. Tous droits réservés.
          {' · Créé par '}
          <a
            href="https://flexiopage.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold hover:underline"
            style={{ color: theme.foreground }}
          >
            FlexioPage
          </a>
        </p>
      </div>
    </footer>
  );
}

// hex (#rrggbb) → rgba helper for tinted backgrounds and shadows
function hexA(hex: string | undefined | null, a: number): string {
  if (!hex || typeof hex !== 'string') return 'transparent';
  const m = hex.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// ─────────────────────────────────────────────────────────────────────
// DIGITAL — trust strip & guarantee (chariow-style)
// ─────────────────────────────────────────────────────────────────────
function DigitalTrustStrip({ theme }: { theme: ThemeTokens }) {
  const items: { icon: string; label: string }[] = [
    { icon: '⚡', label: 'Téléchargement instantané' },
    { icon: '🔒', label: 'Paiement 100% sécurisé' },
    { icon: '♾️', label: 'Accès à vie' },
    { icon: '✅', label: 'Garantie 14 jours' },
  ];
  return (
    <section
      className="border-y"
      style={{ borderColor: theme.border, backgroundColor: theme.surfaceMuted }}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 py-5 text-xs sm:gap-6 sm:px-6 sm:py-7 sm:text-sm lg:grid-cols-4">
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-2 sm:gap-3" style={{ color: theme.muted }}>
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm sm:h-9 sm:w-9 sm:text-base"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              {it.icon}
            </span>
            <span className="min-w-0 font-medium leading-tight" style={{ color: theme.foreground }}>
              {it.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DigitalGuarantee({ theme }: { theme: ThemeTokens }) {
  return (
    <section
      className="border-t"
      style={{ borderColor: theme.border, backgroundColor: theme.background }}
    >
      <div className="mx-auto max-w-3xl px-4 py-10 text-center sm:px-6 sm:py-16">
        <div
          className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl text-2xl"
          style={{
            background: `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
            color: theme.primaryFg,
          }}
        >
          ✓
        </div>
        <h2
          className="text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
        >
          Satisfait ou remboursé sous 14 jours
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed" style={{ color: theme.muted }}>
          Tu reçois ton accès immédiatement par email après l&apos;achat.
          Si tu n&apos;es pas satisfait dans les 14 jours, on te rembourse — sans question, sans formulaire compliqué.
        </p>
      </div>
    </section>
  );
}

/**
 * Affichage spécial quand la boutique existe en DB mais n'est pas encore
 * publiée. Évite le faux "Store not found" qui faisait penser que la
 * boutique avait été supprimée. Le viewer voit un message clair, et un CTA
 * "Ouvrir mon dashboard" est mis en avant pour le propriétaire.
 */
function UnpublishedStoreView({ store }: { store: DraftStoreInfo }) {
  const logoSrc = mediaUrl(store.logo);
  const isDigital = store.storeType === 'digital';
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-white to-amber-50">
      <div className="pointer-events-none absolute -right-32 -top-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 -left-32 h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-rose-500/10 to-transparent blur-3xl" aria-hidden />

      <div className="relative mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-4 py-12 text-center">
        <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-3xl border border-border/60 bg-card shadow-xl">
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoSrc} alt={store.name} className="h-full w-full object-cover" />
          ) : (
            <div className={`grid h-full w-full place-items-center bg-gradient-to-br text-white ${
              isDigital ? 'from-fuchsia-500 to-pink-600' : 'from-indigo-500 to-violet-600'
            }`}>
              <span className="text-3xl font-bold">{store.name.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>

        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-800">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
          En préparation
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">
            {store.name}
          </span>
        </h1>
        <p className="mt-3 max-w-md text-base text-muted-foreground">
          Cette boutique n&apos;est pas encore en ligne. Le propriétaire termine sa mise en place — reviens bientôt pour découvrir ses produits.
        </p>

        <div className="mt-10 w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 text-left shadow-lg">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-orange-500/30">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold tracking-tight">C&apos;est ta boutique&nbsp;?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Active la publication depuis ton dashboard pour la rendre visible à tes clients.
              </p>
              <Link
                href={`/dashboard/stores/${store.slug || store._id}`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-orange-500/30 transition-transform hover:scale-105"
              >
                Ouvrir mon dashboard
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
              </Link>
            </div>
          </div>
        </div>

        <Link
          href="/"
          className="mt-8 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Retour à FlexioPage
        </Link>
      </div>
    </div>
  );
}
