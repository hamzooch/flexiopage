import Link from 'next/link';
import type { Metadata } from 'next';
import { formatCurrency, mediaUrl } from '@/lib/utils';
import { renderMarkdown } from '@/lib/markdown';
import {
  resolveProductPageOrder,
  defaultBadgesForStoreType,
  type ProductPageSettings,
  type ProductPageSectionId,
} from '@/lib/product-page-order';
import { ProductPageTimer } from '@/components/storefront/product-page-timer';
import { ProductPageBadges } from '@/components/storefront/product-page-badges';
import type { ProductBundle } from '@/lib/api';
import {
  RADIUS_PX,
  resolveStoreTheme,
  tokensToCssVars,
  googleFontsHref,
  type ThemeTokens,
} from '@/data/store-themes';
import { CodOrderForm, type CodFormConfig, type CodVariant } from '@/components/storefront/cod-order-form';
import { MarketingPixels, type MarketingConfig } from '@/components/storefront/MarketingPixels';
import { TrackEvent } from '@/components/storefront/TrackEvent';
import { StoreTracker } from '@/components/storefront/StoreTracker';
import { StoreNavbar, type NavbarConfig } from '@/components/storefront/StoreNavbar';
import type { PublicMarket } from '@/components/storefront/market-switcher';
import { cookies } from 'next/headers';
import { storefrontGeoHeaders } from '@/lib/storefront-geo';
import { GeoBlockedScreen } from '@/components/storefront/geo-blocked';
import { StorefrontTestimonials } from '@/components/storefront/Testimonials';
import { MobileStickyCta } from '@/components/storefront/mobile-sticky-cta';
import { CrossSells, type CrossSellItem } from '@/components/storefront/cross-sells';
import type { BumpOffer } from '@/components/storefront/bump-offers';
import { WishlistButton } from '@/components/storefront/wishlist-button';
import { ProductGallery } from '@/components/storefront/product-gallery';
import { AddToCartButton } from '@/components/storefront/add-to-cart-button';
import { ProductReviews } from '@/components/storefront/product-reviews';
import { ProductTrustBar } from '@/components/storefront/product-trust-bar';
import { ProductSocialProof } from '@/components/storefront/product-social-proof';
import type { ThemeTokens as ThemeTokensType } from '@/data/store-themes';
import {
  Sparkles, Shield, Leaf, Zap, Heart, Award, Gift, Truck, Clock, Check, Star, Recycle,
} from 'lucide-react';
import {
  pickPageVariant,
  applyVariantOverrides,
  CONTROL_VARIANT_ID,
  type PageVariantInput,
} from '@/lib/ab-variant';

interface Props {
  params: Promise<{ storeSlug: string; productSlug: string }>;
  searchParams: Promise<{ v?: string | string[] }>;
}

interface DigitalAsset {
  id: string;
  name: string;
  url: string;
  kind: 'file' | 'video' | 'image' | 'audio' | 'link';
  mimeType?: string;
  size?: number;
}

interface ProductDoc {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  price: number;
  compareAtPrice?: number;
  type: 'physical' | 'digital';
  images?: string[];
  stock?: number;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  showStock?: boolean;
  digitalKind?: 'download' | 'course' | 'license' | 'membership' | 'service';
  digitalAssets?: DigitalAsset[];
  accessType?: 'lifetime' | 'limited';
  accessDays?: number;
  licenseKeyTemplate?: string;
  seoTitle?: string;
  seoDescription?: string;
  pageSettings?: {
    showGallery?: boolean;
    showDescription?: boolean;
    showTrustBadges?: boolean;
    // ── Sections "conversion" (phase 1) ──
    features?: Array<{
      icon: 'sparkles' | 'shield' | 'leaf' | 'zap' | 'heart' | 'award' | 'gift' | 'truck' | 'clock' | 'check' | 'star' | 'recycle';
      title: string;
      subtitle?: string;
    }>;
    faq?: Array<{ question: string; answer: string }>;
    specs?: Array<{ key: string; value: string }>;
    shippingInfo?: {
      deliveryTime?: string;
      deliveryNote?: string;
      returnDays?: number;
      returnNote?: string;
    };
    video?: { url: string; title?: string };
    comparison?: {
      title?: string;
      usLabel?: string;
      themLabel?: string;
      rows: Array<{ criterion: string; us: string; them: string }>;
    };
  };
  bundle?: ProductBundle;
  variants?: CodVariant[];
  /** Variants A/B de la page produit — sélection pondérée côté SSR. */
  pageVariants?: PageVariantInput[];
}

interface StoreDoc {
  _id: string;
  name: string;
  slug: string;
  storeType?: 'physical' | 'digital';
  logo?: string;
  /** True when the store owns a verified custom domain — used by the
   *  social proof strip to show the "Boutique vérifiée" pill. */
  customDomainVerified?: boolean;
  theme?: { templateId?: string };
  markets?: PublicMarket[];
  settings?: {
    currency?: string;
    language?: string;
    direction?: 'ltr' | 'rtl';
    country?: string;
    codForm?: CodFormConfig;
    /** Seller-configurable trust bar contents — falls back to platform defaults. */
    trustBar?: {
      whatsappNumber?: string;
      returnDays?: number;
      hideCod?: boolean;
      hideReturns?: boolean;
      hideDelivery?: boolean;
    };
    storefront?: {
      navbar?: NavbarConfig;
      productPage?: ProductPageSettings;
      discountBadgeAnimation?: 'none' | 'pulse' | 'shimmer' | 'bounce' | 'flash';
    };
  };
  integrations?: { marketing?: MarketingConfig };
}

interface ResolvedMarketHint {
  country: string;
  currency: string;
  source?: string;
}

function resolveTheme(store: StoreDoc | null): ThemeTokens {
  return resolveStoreTheme(store);
}

const KIND_META: Record<NonNullable<ProductDoc['digitalKind']>, { label: string; icon: string; what: string }> = {
  download:   { label: 'Téléchargement',  icon: '⬇️',  what: 'Tu reçois les fichiers immédiatement après l\'achat.' },
  course:     { label: 'Cours en ligne',  icon: '🎓',  what: 'Tu reçois un accès à toutes les vidéos et ressources du cours.' },
  license:    { label: 'Clé de licence',  icon: '🔑',  what: 'Tu reçois une clé de licence unique par email après l\'achat.' },
  membership: { label: 'Espace membre',   icon: '👥',  what: 'Tu accèdes à l\'espace membre dès la confirmation du paiement.' },
  service:    { label: 'Prestation',      icon: '🤝',  what: 'On te contacte par email dans les 24h pour planifier la prestation.' },
};

function bytesHuman(b?: number): string {
  if (!b || b <= 0) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function assetIcon(kind: DigitalAsset['kind']): string {
  switch (kind) {
    case 'video': return '🎬';
    case 'audio': return '🎧';
    case 'image': return '🖼️';
    case 'link':  return '🔗';
    default:      return '📄';
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { storeSlug, productSlug } = await params;
  const apiBase = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  try {
    const [pRes, sRes] = await Promise.all([
      fetch(`${apiBase}/api/public/stores/${storeSlug}/products/${productSlug}`, { cache: 'no-store' }),
      fetch(`${apiBase}/api/public/store-by-slug/${storeSlug}`, { next: { revalidate: 60, tags: [`store:${storeSlug}`] } }),
    ]);
    if (!pRes.ok) return {};
    const { product } = (await pRes.json()) as { product?: ProductDoc };
    if (!product) return {};
    const storeBody = sRes.ok ? ((await sRes.json()) as { store?: StoreDoc }) : null;
    const store = storeBody?.store;

    const title = product.seoTitle || product.name;
    const description =
      product.seoDescription ||
      (product.description ? product.description.replace(/<[^>]+>/g, '').slice(0, 160) : undefined) ||
      (store?.name ? `${product.name} — disponible sur ${store.name}` : product.name);
    const image = mediaUrl(product.images?.[0]);
    const currency = store?.settings?.currency || 'USD';

    return {
      title: { absolute: `${product.name}${store?.name ? ` — ${store.name}` : ''}` },
      description,
      openGraph: {
        type: 'website',
        title: product.name,
        description,
        siteName: store?.name,
        ...(image ? { images: [{ url: image, alt: product.name }] } : {}),
      },
      twitter: {
        card: image ? 'summary_large_image' : 'summary',
        title: product.name,
        description,
        ...(image ? { images: [image] } : {}),
      },
      // OG product-specific tags — picked up by WhatsApp/iMessage rich preview
      // and by Pinterest Rich Pins when the image is set.
      other: {
        'product:price:amount': String(product.price),
        'product:price:currency': currency,
        'og:price:amount': String(product.price),
        'og:price:currency': currency,
      },
    };
  } catch {
    return {};
  }
}

export default async function PublicProductPage({ params, searchParams }: Props) {
  const { storeSlug, productSlug } = await params;
  const sp = await searchParams;
  const urlVariantRaw = Array.isArray(sp.v) ? sp.v[0] : sp.v;
  const apiUrl = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  let product: ProductDoc | null = null;
  let store: StoreDoc | null = null;
  let crossSells: CrossSellItem[] = [];
  let upsells: BumpOffer[] = [];
  let market: ResolvedMarketHint | null = null;
  let geoBlock: { name?: string; logo?: string; visitorCountry?: string | null; allowedCountries?: string[] } | null = null;

  // Forward le cookie pour que le backend résolve le market par buyer.
  // ISR désactivée : la réponse dépend du cookie + de CF-IPCountry.
  const cookieStore = await cookies();
  const fwdCookie = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  const previewToken = cookieStore.get('preview_auth')?.value;
  const geoHeaders = await storefrontGeoHeaders();
  const sharedHeaders: HeadersInit = {
    ...(fwdCookie ? { Cookie: fwdCookie } : {}),
    ...(previewToken ? { Authorization: `Bearer ${previewToken}` } : {}),
    ...geoHeaders,
  };

  try {
    const [pRes, sRes] = await Promise.all([
      fetch(`${apiUrl}/api/public/stores/${storeSlug}/products/${productSlug}`, {
        cache: 'no-store',
        headers: sharedHeaders,
      }),
      fetch(`${apiUrl}/api/public/store-by-slug/${storeSlug}${previewToken ? '?preview=1' : ''}`, {
        cache: 'no-store',
        headers: sharedHeaders,
      }),
    ]);
    if (sRes.ok) {
      const body = (await sRes.json()) as {
        store?: StoreDoc;
        market?: ResolvedMarketHint;
        geoBlocked?: boolean;
        visitorCountry?: string | null;
        allowedCountries?: string[];
      };
      if (body.geoBlocked) {
        geoBlock = {
          name: body.store?.name,
          logo: body.store?.logo,
          visitorCountry: body.visitorCountry,
          allowedCountries: body.allowedCountries,
        };
      } else {
        store = body.store ?? null;
        if (!market && body.market) market = body.market;
      }
    }
    if (pRes.ok && !geoBlock) {
      const body = (await pRes.json()) as {
        product?: ProductDoc;
        crossSells?: CrossSellItem[];
        upsells?: BumpOffer[];
        market?: ResolvedMarketHint;
      };
      product = body.product ?? null;
      crossSells = Array.isArray(body.crossSells) ? body.crossSells : [];
      upsells = Array.isArray(body.upsells) ? body.upsells : [];
      market = body.market ?? null;
    }
  } catch {
    // fallback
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

  if (!product) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Produit introuvable</h1>
          <Link href={`/${storeSlug}`} className="mt-4 inline-block text-primary hover:underline">
            Retour à la boutique
          </Link>
        </div>
      </div>
    );
  }

  // ── Sélection A/B : ?v=<id> prioritaire, sinon tirage pondéré déterministe
  //    à partir du cookie `flexio_split` posé par le middleware. Toutes les
  //    propriétés produit lues plus bas (name/price/images/pageSettings…)
  //    passent par la version "effective" une fois l'override appliqué.
  const splitCookie = cookieStore.get('flexio_split')?.value || null;
  const picked = pickPageVariant(product.pageVariants, {
    urlVariantId: urlVariantRaw || null,
    splitCookie,
  });
  // On ré-affecte `product` à sa version overridée pour que la suite du render
  // (gallery, pricing, pageSettings, etc.) lise automatiquement les champs du
  // variant. Le non-null assertion est safe : le guard `!product` ci-dessus
  // vient d'être exécuté, mais `let` perd la narrowing après assignement.
  const effectiveProduct: ProductDoc = applyVariantOverrides(product, picked.overrides);
  product = effectiveProduct;
  const activeVariantId = picked.variantId || CONTROL_VARIANT_ID;

  const theme = resolveTheme(store);
  const direction = store?.settings?.direction || 'ltr';
  const language = store?.settings?.language;
  // Devise du market résolu — settings.currency reste fallback.
  const currency = market?.currency || store?.settings?.currency || 'USD';
  const enabledMarkets = (store?.markets || []).filter((m) => m.enabled !== false);
  const fontsUrl = googleFontsHref(theme);
  const radius = RADIUS_PX[theme.borderRadius];

  const isDigital = product.type === 'digital';
  const hasDiscount = !!product.compareAtPrice && product.compareAtPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;
  const kindMeta = product.digitalKind ? KIND_META[product.digitalKind] : null;
  const assets = (product.digitalAssets || []).filter((a) => a && a.name);

  // Per-product page customization — every toggle defaults to "shown".
  const ps = product.pageSettings || {};
  const showGallery = ps.showGallery !== false;
  const showDescription = ps.showDescription !== false;
  const showTrustBadges = ps.showTrustBadges !== false;
  // Store-wide product page palette (productPage.style). Every palette
  // field is gated behind useCustomPalette — when off, the storefront
  // ignores all custom colors and renders with the active theme tokens.
  // Lets the seller flip personalization on/off without losing their
  // saved colors. Layout choices (gallery, rating strip) stay through.
  const ppStyleRaw = store?.settings?.storefront?.productPage?.style || {};
  const useCustom = !!ppStyleRaw.useCustomPalette;
  const ppStyle = useCustom
    ? ppStyleRaw
    : ({ galleryLayout: ppStyleRaw.galleryLayout, showRatingStrip: ppStyleRaw.showRatingStrip } as typeof ppStyleRaw);
  // Single source of truth: the seller edits the COD form once in
  // dashboard → Store settings → COD form. Product page and landing
  // sections both render that exact config. Product-page palette can
  // still override button visuals as part of the product-page theming.
  const codConfig: CodFormConfig = {
    ...(store?.settings?.codForm || {}),
    ...(ppStyle.buttonColor ? { buttonColor: ppStyle.buttonColor } : {}),
    ...(ppStyle.buttonTextColor ? { buttonTextColor: ppStyle.buttonTextColor } : {}),
    ...(ppStyle.buttonShape ? { buttonShape: ppStyle.buttonShape } : {}),
    ...(typeof ppStyle.buttonAnimated === 'boolean' ? { buttonAnimated: ppStyle.buttonAnimated } : {}),
    ...(ppStyle.buttonAnimation ? { buttonAnimation: ppStyle.buttonAnimation } : {}),
  };
  const pageBg = ppStyle.backgroundColor;

  return (
    <>
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
      <MarketingPixels config={store?.integrations?.marketing} />
      <StoreTracker storeId={store?._id} type="page_view" />
      <StoreTracker
        storeId={store?._id}
        productId={product._id}
        variantId={activeVariantId}
        type="product_view"
      />
      <TrackEvent
        payload={{
          event: 'ViewContent',
          contentIds: [product._id],
          contentName: product.name,
          contentType: 'product',
          value: product.price,
          currency,
          items: [{ id: product._id, name: product.name, price: product.price, quantity: 1 }],
        }}
      />
      <div
        dir={direction}
        lang={language}
        className="min-h-screen min-w-0 overflow-x-clip"
        style={{
          ...tokensToCssVars(theme),
          // Apply the palette's page background when set — wins over the theme bg
          // so a dark palette flips the whole product page convincingly.
          ...(pageBg ? { backgroundColor: pageBg } : {}),
        }}
      >
        <StoreNavbar
          storeName={store?.name || storeSlug}
          storeSlug={storeSlug}
          storeLogo={store?.logo}
          theme={theme}
          config={store?.settings?.storefront?.navbar}
          bgOverride={ppStyle.navbarColor}
          fgOverride={ppStyle.navbarTextColor}
          markets={enabledMarkets}
          currentMarketCountry={market?.country}
        />

        {/* Main split — tight padding on mobile so the gallery + form fit in
            one screen scroll, generous on desktop where the layout has room. */}
        <main className="mx-auto min-w-0 max-w-6xl overflow-x-clip px-3 py-4 pb-24 sm:px-6 sm:py-14 sm:pb-14">
          <div className="grid min-w-0 gap-4 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {/* LEFT — gallery (client island: thumbnails swap the main image) */}
            <ProductGallery
              images={product.images || []}
              productName={product.name}
              theme={theme}
              radius={radius}
              hasDiscount={hasDiscount}
              discountPct={discountPct}
              discountAnim={store?.settings?.storefront?.discountBadgeAnimation}
              showGallery={showGallery}
              isDigital={isDigital}
              kindMeta={kindMeta ? { icon: kindMeta.icon, label: kindMeta.label } : null}
              storeSlug={storeSlug}
              storeName={store?.name}
              wishlistItem={{
                id: product._id,
                slug: product.slug,
                name: product.name,
                image: product.images?.[0],
                price: product.price,
                currency,
              }}
            />

            {/* RIGHT — sticky details */}
            <div className="min-w-0 space-y-4 sm:space-y-6 lg:sticky lg:top-24 lg:self-start">
              <div className="min-w-0">
                <h1
                  className="break-words text-xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl"
                  style={{
                    fontFamily: theme.fontHeading,
                    color: store?.settings?.storefront?.productPage?.style?.titleColor || theme.foreground,
                  }}
                >
                  {product.name}
                </h1>
                <ProductSocialProof
                  storeVerified={store?.customDomainVerified}
                  storeName={store?.name || storeSlug}
                  theme={theme}
                />
                {store?.settings?.storefront?.productPage?.style?.showRatingStrip && (() => {
                  const ppStyle2 = store.settings!.storefront!.productPage!.style!;
                  const stars = Math.max(0, Math.min(5, ppStyle2.ratingStripStars ?? 5));
                  const reviews = Math.max(0, ppStyle2.ratingStripReviews ?? 127);
                  const accent = ppStyle2.accentColor || theme.primary;
                  return (
                    <div className="mt-1.5 flex items-center gap-1">
                      {[0, 1, 2, 3, 4].map((i) => {
                        const fill = Math.max(0, Math.min(1, stars - i));
                        return (
                          <span
                            key={i}
                            aria-hidden
                            className="relative text-sm leading-none"
                            style={{ color: theme.border }}
                          >
                            ★
                            {/* Etoile pleine (clip-path adapté à la fraction)
                               pour gérer les demi/quart d'étoile proprement. */}
                            {fill > 0 && (
                              <span
                                className="absolute inset-0 overflow-hidden"
                                style={{ color: accent, width: `${fill * 100}%` }}
                              >
                                ★
                              </span>
                            )}
                          </span>
                        );
                      })}
                      <span className="ml-1 text-xs" style={{ color: theme.muted }}>
                        ({reviews.toLocaleString('fr-FR')} avis)
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Pricing block — compact prices on mobile so the CTA stays above the fold. */}
              <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
                <span
                  className="text-2xl font-extrabold tracking-tight sm:text-4xl"
                  style={{ color: store?.settings?.storefront?.productPage?.style?.priceColor || theme.primary }}
                >
                  {formatCurrency(product.price, currency)}
                </span>
                {hasDiscount && (
                  <>
                    <span
                      className="text-base line-through sm:text-xl"
                      style={{
                        color: store?.settings?.storefront?.productPage?.style?.priceColor || theme.muted,
                        opacity: 0.5,
                      }}
                    >
                      {formatCurrency(product.compareAtPrice!, currency)}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold sm:px-2.5 sm:py-1 sm:text-xs"
                      style={{ backgroundColor: '#10b98115', color: '#047857' }}
                    >
                      −{formatCurrency(product.compareAtPrice! - product.price, currency)}
                    </span>
                  </>
                )}
              </div>

              {/* Buy action — digital products redirect to online checkout;
                  physical products get the inline COD form right after the
                  price so customers can order without scrolling. */}
              {isDigital ? (
                <Link
                  href={`/${storeSlug}/checkout/${product.slug}`}
                  className="inline-flex min-h-14 w-full min-w-0 max-w-full items-center justify-center gap-2 whitespace-normal px-5 py-3 text-center text-base font-semibold leading-tight transition-all hover:scale-[1.01]"
                  style={{
                    background: theme.style === 'tech'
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
                  ⚡ Acheter — accès immédiat
                </Link>
              ) : (
                <>
                  {/* Add-to-cart — secondary path for buyers who want to grab
                      several items before checking out. The primary "Commander"
                      flow stays in the COD form below. Sellers can hide this CTA
                      to run a pure-COD funnel (productPage.showAddToCart). */}
                  {store?.settings?.storefront?.productPage?.showAddToCart !== false && (
                    <AddToCartButton
                      storeSlug={storeSlug}
                      product={{
                        id: product._id,
                        slug: product.slug,
                        name: product.name,
                        image: product.images?.[0],
                        price: product.price,
                        currency,
                      }}
                      theme={theme}
                      radius={radius}
                    />
                  )}
                  <ProductTrustBar
                    theme={theme}
                    radius={radius}
                    returnDays={ps.shippingInfo?.returnDays ?? store?.settings?.trustBar?.returnDays ?? 14}
                    whatsappNumber={store?.settings?.trustBar?.whatsappNumber}
                    showCod={store?.settings?.trustBar?.hideCod !== true}
                    showReturns={store?.settings?.trustBar?.hideReturns !== true}
                    showDelivery={store?.settings?.trustBar?.hideDelivery !== true}
                  />
                  <div className="scroll-mt-24" id="cod-form">
                    <CodOrderForm
                      storeSlug={storeSlug}
                      storeId={store?._id}
                      productId={product._id}
                      abVariantId={activeVariantId}
                      productSlug={product.slug}
                      productName={product.name}
                      productPrice={product.price}
                      productStock={product.stock ?? 0}
                      trackInventory={!!product.trackInventory}
                      allowBackorder={!!product.allowBackorder}
                      showStock={product.showStock !== false}
                      currency={currency}
                      defaultCountry={store?.settings?.country}
                      storeType={isDigital ? 'digital' : 'physical'}
                      config={codConfig}
                      bundle={product.bundle}
                      variants={product.variants}
                      upsells={upsells}
                      theme={theme}
                      radius={radius}
                      priceColor={store?.settings?.storefront?.productPage?.style?.priceColor}
                    />
                  </div>
                </>
              )}

              {/* Stock indicator (physical only) */}
              {!isDigital && product.showStock !== false && (product.stock || 0) > 0 && (
                <p className="text-xs" style={{ color: '#047857' }}>
                  ✓ {product.stock} en stock — livraison dans 24h
                </p>
              )}
              {!isDigital && product.trackInventory && !product.allowBackorder && (product.stock || 0) <= 0 && (
                <p className="text-xs" style={{ color: '#dc2626' }}>
                  Rupture de stock
                </p>
              )}

              {/* Digital "What you get" panel */}
              {isDigital && kindMeta && (
                <div
                  className="space-y-4 border p-5"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    borderColor: theme.border,
                    borderRadius: radius,
                  }}
                >
                  <div>
                    <h3
                      className="text-base font-bold tracking-tight"
                      style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
                    >
                      Ce que tu obtiens
                    </h3>
                    <p className="mt-1 text-sm" style={{ color: theme.muted }}>
                      {kindMeta.what}
                    </p>
                  </div>

                  {assets.length > 0 && (
                    <ul className="space-y-2">
                      {assets.map((a) => (
                        <li
                          key={a.id}
                          className="flex items-center gap-3 rounded-lg border bg-background/50 p-3 text-sm"
                          style={{ borderColor: theme.border }}
                        >
                          <span className="text-lg">{assetIcon(a.kind)}</span>
                          <span className="min-w-0 flex-1 truncate font-medium" style={{ color: theme.foreground }}>
                            {a.name}
                          </span>
                          <span className="shrink-0 text-xs" style={{ color: theme.muted }}>
                            {bytesHuman(a.size)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* License / access info */}
                  <div className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2" style={{ borderColor: theme.border }}>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
                        Accès
                      </div>
                      <div className="mt-0.5 font-medium" style={{ color: theme.foreground }}>
                        {product.accessType === 'limited'
                          ? `${product.accessDays || 30} jours`
                          : 'À vie'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
                        Licence
                      </div>
                      <div className="mt-0.5 font-medium" style={{ color: theme.foreground }}>
                        {product.digitalKind === 'license' ? 'Clé unique par achat' : 'Usage personnel'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Trust badges */}
              {isDigital && showTrustBadges && (
                <div className="flex flex-wrap gap-2">
                  {[
                    { icon: '⚡', label: 'Livraison instantanée' },
                    { icon: '🔒', label: 'Paiement sécurisé' },
                    { icon: '✅', label: 'Garantie 14 jours' },
                  ].map((b, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: theme.border,
                        color: theme.foreground,
                        backgroundColor: theme.surfaceMuted,
                        borderRadius: theme.borderRadius === 'none' ? '0' : '999px',
                      }}
                    >
                      {b.icon} {b.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Reorderable body sections (badges / timer / description / testimonials)
                Driven by store.settings.storefront.productPage configured by the
                seller in /dashboard/stores/[id]/sections (Page produit tab). ── */}
          {(() => {
            const pp = store?.settings?.storefront?.productPage || {};
            const order = resolveProductPageOrder(pp.sectionOrder);
            const showBadgesSection = pp.showBadges !== false;
            const badges = (pp.badges && pp.badges.length > 0)
              ? pp.badges
              : defaultBadgesForStoreType(store?.storeType);
            const showTimerSection = !!pp.showTimer && !!pp.timer?.endsAt;
            const showProductDesc = (pp.showDescription !== false) && showDescription && !!product.description;
            const showTestimonialsSection = !!pp.showTestimonials;

            const blocks: Record<ProductPageSectionId, React.ReactNode> = {
              badges: showBadgesSection ? (
                <section key="badges" className="mt-6 sm:mt-10">
                  <ProductPageBadges badges={badges} theme={theme} />
                </section>
              ) : null,
              timer: showTimerSection ? (
                <section key="timer" className="mt-6 sm:mt-10">
                  <ProductPageTimer
                    endsAt={pp.timer!.endsAt!}
                    headline={pp.timer?.headline}
                    accentColor={pp.timer?.accentColor || pp.style?.accentColor || theme.primary}
                  />
                </section>
              ) : null,
              description: showProductDesc ? (
                <ProductDescriptionSection
                  key="description"
                  description={product.description!}
                  theme={theme}
                  bodyColor={ppStyle.descriptionColor}
                />
              ) : null,
              testimonials: showTestimonialsSection ? (
                <section key="testimonials" className="mt-8 sm:mt-12">
                  <StorefrontTestimonials
                    config={(store?.settings as { storefront?: { testimonials?: unknown } } | undefined)?.storefront?.testimonials as never}
                    theme={theme}
                  />
                </section>
              ) : null,
            };
            return <>{order.map((id) => blocks[id])}</>;
          })()}

          {/* ── Sections "conversion" par-produit (phase 1) ───────────
              Chaque bloc ne s'affiche que si le vendeur l'a renseigné.
              Tous lisent les tokens du thème actif → cohérence visuelle
              quel que soit le template choisi (Nova, Carthago, Volt…). */}
          {ps.features && ps.features.length > 0 && (
            <ProductFeaturesSection features={ps.features} theme={theme} />
          )}
          {ps.specs && ps.specs.length > 0 && (
            <ProductSpecsSection specs={ps.specs} theme={theme} />
          )}
          {ps.faq && ps.faq.length > 0 && (
            <ProductFaqSection items={ps.faq} theme={theme} />
          )}
          {ps.shippingInfo && (
            <ProductShippingSection info={ps.shippingInfo} theme={theme} />
          )}
          {ps.video?.url && (
            <ProductVideoSection video={ps.video} theme={theme} />
          )}
          {ps.comparison?.rows && ps.comparison.rows.length > 0 && (
            <ProductComparisonSection comparison={ps.comparison} theme={theme} />
          )}

          {/* Cross-sells — "Tu aimeras aussi". Hidden on digital products
              since the buyer already left the funnel after the instant
              purchase CTA — extra grid would feel like noise. */}
          {!isDigital && crossSells.length > 0 && (
            <CrossSells
              items={crossSells}
              storeSlug={storeSlug}
              currency={currency}
              theme={theme}
            />
          )}

          {/* Product reviews — fetched client-side so seller moderation
              changes show up without a full SSR rebuild. */}
          <ProductReviews storeSlug={storeSlug} productSlug={product.slug} theme={theme} />

        </main>

        {/* Mobile sticky CTA — surfaces once the COD form scrolls off-screen.
            Skipped on digital products (no inline form, the Buy button is
            already always near the top of the viewport). */}
        {!isDigital && (
          <MobileStickyCta
            productName={product.name}
            productImage={product.images?.[0]}
            price={product.price}
            currency={currency}
            targetId="cod-order-form"
            accentColor={store?.settings?.codForm?.buttonColor || theme.primary}
            accentForeground={store?.settings?.codForm?.buttonTextColor || theme.primaryFg}
            ctaLabel={store?.settings?.codForm?.submitLabel || 'Commander'}
          />
        )}
      </div>
    </>
  );
}

function hexA(hex: string | undefined | null, a: number): string {
  if (!hex || typeof hex !== 'string') return 'transparent';
  const m = hex.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/**
 * Full description section — extracted from the inline render so it can be
 * slotted into the productPage sectionOrder loop. Keeps the original
 * bullet-vs-paragraph parsing behavior.
 */
function ProductDescriptionSection({
  description,
  theme,
  bodyColor,
}: {
  description: string;
  theme: ThemeTokensType;
  /** Palette override for the description body. Falls back to theme.foreground. */
  bodyColor?: string;
}) {
  const color = bodyColor || theme.foreground;
  return (
    <section className="mt-8 max-w-3xl sm:mt-14">
      <div className="mb-5 flex items-center gap-3">
        <span className="inline-block h-px flex-1" style={{ backgroundColor: theme.border }} aria-hidden />
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl" style={{ fontFamily: theme.fontHeading, color: theme.foreground }}>
          Description
        </h2>
        <span className="inline-block h-px flex-1" style={{ backgroundColor: theme.border }} aria-hidden />
      </div>
      {/* Render the description via the shared markdown helper — gives the
          seller paragraphs, bullets, bold/italic, links AND inline images
          (incl. GIFs via ![alt](url)). The prose-storefront class styles
          headings/p/ul/li/img; we set the body color via inline style so
          the palette descriptionColor still applies. */}
      <div
        className="prose-storefront min-w-0 break-words text-base leading-relaxed sm:text-lg"
        style={{ color }}
        dangerouslySetInnerHTML={{ __html: renderMarkdown(description) }}
      />
    </section>
  );
}

// ════════════════════════════════════════════════════════════════════
// Sections « conversion » par-produit (phase 1)
//
// Toutes lisent les tokens du thème actif (fontHeading, foreground, muted,
// primary, surfaceMuted, border, borderRadius) — un thème qui change =
// les sections se restylent automatiquement, aucun fork par thème.
// ════════════════════════════════════════════════════════════════════

type FeatureIconId =
  | 'sparkles' | 'shield' | 'leaf' | 'zap' | 'heart' | 'award'
  | 'gift' | 'truck' | 'clock' | 'check' | 'star' | 'recycle';

const FEATURE_ICON_MAP: Record<FeatureIconId, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  sparkles: Sparkles, shield: Shield, leaf: Leaf, zap: Zap, heart: Heart,
  award: Award, gift: Gift, truck: Truck, clock: Clock, check: Check,
  star: Star, recycle: Recycle,
};

function sectionRadius(theme: ThemeTokensType): string {
  return RADIUS_PX[theme.borderRadius] || '12px';
}

function SectionHeading({ title, theme }: { title: string; theme: ThemeTokensType }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="inline-block h-px flex-1" style={{ backgroundColor: theme.border }} aria-hidden />
      <h2
        className="text-2xl font-bold tracking-tight sm:text-3xl"
        style={{ fontFamily: theme.fontHeading, color: theme.foreground }}
      >
        {title}
      </h2>
      <span className="inline-block h-px flex-1" style={{ backgroundColor: theme.border }} aria-hidden />
    </div>
  );
}

function ProductFeaturesSection({
  features,
  theme,
}: {
  features: Array<{ icon: FeatureIconId; title: string; subtitle?: string }>;
  theme: ThemeTokensType;
}) {
  const radius = sectionRadius(theme);
  return (
    <section className="mt-8 max-w-5xl sm:mt-14">
      <SectionHeading title="Points forts" theme={theme} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => {
          const Icon = FEATURE_ICON_MAP[f.icon] || Sparkles;
          return (
            <li
              key={i}
              className="flex items-start gap-3 p-4 transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                borderRadius: radius,
              }}
            >
              <span
                className="grid h-10 w-10 shrink-0 place-items-center"
                style={{
                  backgroundColor: hexA(theme.primary, 0.1),
                  color: theme.primary,
                  borderRadius: theme.borderRadius === 'none' ? '0' : '999px',
                }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold leading-snug" style={{ color: theme.foreground }}>
                  {f.title}
                </p>
                {f.subtitle && (
                  <p className="mt-0.5 text-sm leading-snug" style={{ color: theme.muted }}>
                    {f.subtitle}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProductSpecsSection({
  specs,
  theme,
}: {
  specs: Array<{ key: string; value: string }>;
  theme: ThemeTokensType;
}) {
  const radius = sectionRadius(theme);
  return (
    <section className="mt-8 max-w-3xl sm:mt-14">
      <SectionHeading title="Spécifications" theme={theme} />
      <dl
        className="divide-y overflow-hidden"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: radius,
          ['--divide-color' as string]: theme.border,
        }}
      >
        {specs.map((s, i) => (
          <div
            key={i}
            className="grid grid-cols-[40%_60%] items-baseline gap-4 px-4 py-3 sm:px-6"
            style={{ borderTop: i === 0 ? 'none' : `1px solid ${theme.border}` }}
          >
            <dt className="text-sm font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
              {s.key}
            </dt>
            <dd className="text-sm sm:text-base" style={{ color: theme.foreground }}>
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProductFaqSection({
  items,
  theme,
}: {
  items: Array<{ question: string; answer: string }>;
  theme: ThemeTokensType;
}) {
  const radius = sectionRadius(theme);
  return (
    <section className="mt-8 max-w-3xl sm:mt-14">
      <SectionHeading title="Questions fréquentes" theme={theme} />
      <div className="space-y-2">
        {items.map((q, i) => (
          <details
            key={i}
            className="group overflow-hidden p-4 sm:p-5"
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: radius,
            }}
          >
            <summary
              className="flex cursor-pointer list-none items-start justify-between gap-4 text-base font-semibold sm:text-lg"
              style={{ color: theme.foreground, fontFamily: theme.fontHeading }}
            >
              <span>{q.question}</span>
              <span
                className="grid h-7 w-7 shrink-0 place-items-center text-xl leading-none transition-transform group-open:rotate-45"
                style={{ color: theme.primary }}
                aria-hidden
              >
                +
              </span>
            </summary>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed sm:text-base" style={{ color: theme.muted }}>
              {q.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function ProductShippingSection({
  info,
  theme,
}: {
  info: { deliveryTime?: string; deliveryNote?: string; returnDays?: number; returnNote?: string };
  theme: ThemeTokensType;
}) {
  const radius = sectionRadius(theme);
  const hasDelivery = info.deliveryTime || info.deliveryNote;
  const hasReturn = info.returnDays != null || info.returnNote;
  if (!hasDelivery && !hasReturn) return null;
  return (
    <section className="mt-8 max-w-4xl sm:mt-14">
      <SectionHeading title="Livraison & retours" theme={theme} />
      <div className="grid gap-3 sm:grid-cols-2">
        {hasDelivery && (
          <div
            className="p-5"
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: radius,
            }}
          >
            <div className="mb-2 flex items-center gap-2">
              <span
                className="grid h-9 w-9 place-items-center"
                style={{
                  backgroundColor: hexA(theme.primary, 0.1),
                  color: theme.primary,
                  borderRadius: theme.borderRadius === 'none' ? '0' : '999px',
                }}
              >
                <Truck className="h-4 w-4" />
              </span>
              <h3 className="text-base font-semibold" style={{ color: theme.foreground, fontFamily: theme.fontHeading }}>
                Livraison
              </h3>
            </div>
            {info.deliveryTime && (
              <p className="text-sm" style={{ color: theme.foreground }}>
                <span className="font-medium">Délai :</span> {info.deliveryTime}
              </p>
            )}
            {info.deliveryNote && (
              <p className="mt-1 text-sm" style={{ color: theme.muted }}>
                {info.deliveryNote}
              </p>
            )}
          </div>
        )}
        {hasReturn && (
          <div
            className="p-5"
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: radius,
            }}
          >
            <div className="mb-2 flex items-center gap-2">
              <span
                className="grid h-9 w-9 place-items-center"
                style={{
                  backgroundColor: hexA(theme.primary, 0.1),
                  color: theme.primary,
                  borderRadius: theme.borderRadius === 'none' ? '0' : '999px',
                }}
              >
                <Shield className="h-4 w-4" />
              </span>
              <h3 className="text-base font-semibold" style={{ color: theme.foreground, fontFamily: theme.fontHeading }}>
                Retours
              </h3>
            </div>
            {info.returnDays != null && (
              <p className="text-sm" style={{ color: theme.foreground }}>
                <span className="font-medium">Fenêtre :</span> {info.returnDays} jour{info.returnDays > 1 ? 's' : ''}
              </p>
            )}
            {info.returnNote && (
              <p className="mt-1 text-sm" style={{ color: theme.muted }}>
                {info.returnNote}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Vidéo produit — YouTube/Vimeo embed ou MP4 direct ─────────────
function parseVideoEmbed(url: string): { kind: 'youtube' | 'vimeo' | 'mp4' | 'iframe'; src: string } | null {
  if (!url) return null;
  const u = url.trim();
  // YouTube — formats supportés : watch?v=, youtu.be/, shorts/, embed/
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return { kind: 'youtube', src: `https://www.youtube.com/embed/${yt[1]}?rel=0` };
  // Vimeo
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { kind: 'vimeo', src: `https://player.vimeo.com/video/${vm[1]}` };
  // MP4 direct
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(u)) return { kind: 'mp4', src: u };
  // Fallback : on tente un iframe brut (laisse au vendeur la responsabilité)
  return { kind: 'iframe', src: u };
}

function ProductVideoSection({
  video,
  theme,
}: {
  video: { url: string; title?: string };
  theme: ThemeTokensType;
}) {
  const embed = parseVideoEmbed(video.url);
  if (!embed) return null;
  const radius = sectionRadius(theme);
  return (
    <section className="mt-8 max-w-4xl sm:mt-14">
      <SectionHeading title={video.title || 'En vidéo'} theme={theme} />
      <div
        className="relative w-full overflow-hidden"
        style={{
          aspectRatio: '16 / 9',
          backgroundColor: theme.surfaceMuted,
          border: `1px solid ${theme.border}`,
          borderRadius: radius,
        }}
      >
        {embed.kind === 'mp4' ? (
          <video
            controls
            preload="metadata"
            playsInline
            className="absolute inset-0 h-full w-full"
            src={embed.src}
          />
        ) : (
          <iframe
            src={embed.src}
            title={video.title || 'Vidéo produit'}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        )}
      </div>
    </section>
  );
}

// ─── Comparatif — table 3 colonnes (critère / nous / autres) ──────
function ProductComparisonSection({
  comparison,
  theme,
}: {
  comparison: {
    title?: string;
    usLabel?: string;
    themLabel?: string;
    rows: Array<{ criterion: string; us: string; them: string }>;
  };
  theme: ThemeTokensType;
}) {
  const radius = sectionRadius(theme);
  const us = comparison.usLabel || 'Nous';
  const them = comparison.themLabel || 'Autres';
  return (
    <section className="mt-8 max-w-4xl sm:mt-14">
      <SectionHeading title={comparison.title || 'Pourquoi nous choisir'} theme={theme} />
      <div
        className="overflow-hidden"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: radius,
        }}
      >
        {/* Header */}
        <div
          className="grid grid-cols-[1fr_1fr_1fr] gap-2 px-3 py-3 text-xs font-semibold uppercase tracking-wider sm:gap-4 sm:px-5 sm:text-sm"
          style={{ backgroundColor: theme.surfaceMuted, color: theme.muted }}
        >
          <span>Critère</span>
          <span className="text-center" style={{ color: theme.primary }}>{us}</span>
          <span className="text-center">{them}</span>
        </div>
        {/* Rows */}
        {comparison.rows.map((r, i) => (
          <div
            key={i}
            className="grid grid-cols-[1fr_1fr_1fr] gap-2 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4"
            style={{ borderTop: `1px solid ${theme.border}` }}
          >
            <div className="text-sm font-medium" style={{ color: theme.foreground }}>
              {r.criterion}
            </div>
            <div
              className="flex items-center justify-center gap-1.5 text-center text-sm font-medium"
              style={{ color: theme.primary }}
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{r.us}</span>
            </div>
            <div className="text-center text-sm" style={{ color: theme.muted }}>
              {r.them}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
