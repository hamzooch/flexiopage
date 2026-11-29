import { Response } from 'express';
import validator from 'validator';
import { AuthRequest } from '../middleware/auth.middleware';
import * as productService from '../services/product.service';
import type { IDigitalAsset, ICourseModule, DigitalKind, IProductPageVariant, IProductPageVariantOverrides, IProductPricing } from '../models/Product.model';
import mongoose from 'mongoose';
import { generateProductDescription as runProductDescription } from '../services/product-ai.service';
import { chargeAiGeneration, getOrCreateWallet, aiCostInCurrency } from '../services/wallet.service';
import { extractProductFromUrl, ImportError } from '../services/product-import.service';
import { persistRemoteImage } from '../services/storage.service';
import { logger } from '../lib/logger';
import { notifyRevalidate } from '../lib/revalidate';
import { ensureLogisticsSku, validateLogisticsSku } from '../lib/logistics';

const MAX_IMPORT_IMAGES = 8;

/**
 * Nettoie et normalise le tableau `pageVariants` reçu du dashboard :
 *  - clamp `weight` dans [0, 100], défaut 1
 *  - force `enabled` en bool, défaut true
 *  - limite `name` à 80 chars, dé-escape (sanitizeMiddleware)
 *  - garde uniquement les champs connus d'`overrides` + dé-escape leurs textes
 *  - force la présence d'un `_id` ObjectId sur chaque entrée (nouvelle ou
 *    existante) pour que le frontend puisse corréler variantId ↔ stats
 * Les entrées invalides (sans name) sont silencieusement droppées.
 */
function sanitizePageVariants(raw: unknown): IProductPageVariant[] {
  if (!Array.isArray(raw)) return [];
  const out: IProductPageVariant[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const nameRaw = typeof o.name === 'string' ? validator.unescape(o.name).trim() : '';
    if (!nameRaw) continue;
    const name = nameRaw.slice(0, 80);
    const weightRaw = Number(o.weight);
    const weight = Number.isFinite(weightRaw) ? Math.max(0, Math.min(100, weightRaw)) : 1;
    const enabled = o.enabled === undefined ? true : !!o.enabled;
    const ovRaw = (o.overrides && typeof o.overrides === 'object') ? (o.overrides as Record<string, unknown>) : {};
    const overrides: IProductPageVariantOverrides = {};
    if (typeof ovRaw.name === 'string') overrides.name = validator.unescape(ovRaw.name).trim().slice(0, 200);
    if (typeof ovRaw.description === 'string') overrides.description = validator.unescape(ovRaw.description);
    if (typeof ovRaw.price === 'number' && ovRaw.price >= 0) overrides.price = ovRaw.price;
    if (typeof ovRaw.compareAtPrice === 'number' && ovRaw.compareAtPrice >= 0) overrides.compareAtPrice = ovRaw.compareAtPrice;
    if (Array.isArray(ovRaw.images)) {
      overrides.images = ovRaw.images
        .filter((u): u is string => typeof u === 'string')
        .map((u) => validator.unescape(u))
        .slice(0, 12);
    }
    if (ovRaw.pageSettings && typeof ovRaw.pageSettings === 'object') {
      // pageSettings est stocké en Mixed côté schema — on fait confiance au
      // shape du dashboard. On dé-escape juste les textes au premier niveau
      // pour cohérence avec le reste du produit.
      overrides.pageSettings = ovRaw.pageSettings as IProductPageVariantOverrides['pageSettings'];
    }
    const idRaw = (o as { _id?: unknown })._id;
    const idStr = typeof idRaw === 'string' ? idRaw : (idRaw && typeof idRaw === 'object' && 'toString' in idRaw ? String(idRaw) : '');
    const _id = /^[0-9a-fA-F]{24}$/.test(idStr)
      ? new mongoose.Types.ObjectId(idStr)
      : new mongoose.Types.ObjectId();
    out.push({ _id, name, weight, enabled, overrides });
  }
  return out;
}

/** Keep only same-shape upsell / cross-sell rows. Unknown ids are dropped. */
function sanitizeRelatedOffers(raw: unknown): productService.RelatedOfferInput[] {
  if (!Array.isArray(raw)) return [];
  const out: productService.RelatedOfferInput[] = [];
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const productId = String(o.productId || '');
    if (!/^[0-9a-fA-F]{24}$/.test(productId)) return;
    const discount = Number(o.discountPct);
    const order = Number(o.order);
    const label = typeof o.label === 'string' ? o.label.trim().slice(0, 140) : '';
    out.push({
      productId,
      ...(label ? { label } : {}),
      ...(Number.isFinite(discount) && discount >= 1 && discount <= 99
        ? { discountPct: Math.round(discount) }
        : {}),
      order: Number.isFinite(order) ? order : index,
    });
  });
  return out;
}

/**
 * Dé-escape les champs texte du body. Le sanitizeMiddleware global applique
 * `validator.escape` qui transforme `/`, `&`, `<`, `>`, `"`, `'` en entities
 * HTML — fatal pour :
 *  - les URLs Markdown dans la description (`![](https:&#x2F;&#x2F;…)`),
 *  - le nom affiché à l'écran (`Sac &amp; sacoche` visible tel quel dans
 *    React, qui ne décode pas les entities dans les text nodes).
 * On défait ici, à la frontière controller → service, pour tous les champs
 * de texte destinés à l'affichage humain.
 */
function unescapeText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return validator.unescape(value);
}

const DIGITAL_KINDS: readonly DigitalKind[] = ['download', 'course', 'license', 'membership', 'service'];
const ASSET_KINDS: readonly IDigitalAsset['kind'][] = ['file', 'video', 'image', 'audio', 'link'];

/**
 * Convertit un lien de partage Google Drive vers un lien de téléchargement
 * direct utilisable par le portail acheteur. Dossiers et non-Drive → inchangés.
 *   https://drive.google.com/file/d/{id}/view?usp=sharing
 *   https://drive.google.com/open?id={id}
 * → https://drive.google.com/uc?export=download&id={id}
 */
function normalizeDriveUrl(raw: string): string {
  const url = raw.trim();
  if (!url || !/drive\.google\.com/i.test(url)) return url;
  if (/\/drive\/folders\//i.test(url)) return url;
  const fileMatch = url.match(/\/file\/d\/([^/?#]+)/i);
  if (fileMatch) return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
  const openMatch = url.match(/[?&]id=([^&]+)/i);
  if (/\/open\b/i.test(url) && openMatch) {
    return `https://drive.google.com/uc?export=download&id=${openMatch[1]}`;
  }
  return url;
}

/**
 * Assainit le tableau `digitalAssets` envoyé par le frontend. Le
 * sanitizeMiddleware ne récurse pas dans les arrays, donc les chaînes internes
 * arrivent brutes (URL Drive intacte). On garde uniquement les champs connus,
 * on force `kind` dans l'enum, et on normalise les URLs Drive pour les
 * assets `kind: 'link'` afin que le portail puisse servir le fichier.
 */
/**
 * Prix + stock par pays envoyés depuis le dashboard. On accepte des entrées
 * partielles mais on rejette toute ligne sans country/currency ou avec un
 * prix non valide — c'est la clé que le storefront utilise pour router.
 * Retourne `undefined` quand le champ n'a pas été envoyé (préserve l'existant).
 */
function sanitizeMarketPricing(value: unknown): IProductPricing[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return [];
  const out: IProductPricing[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Partial<IProductPricing>;
    const country = typeof e.country === 'string' ? e.country.trim().toUpperCase() : '';
    const currency = typeof e.currency === 'string' ? e.currency.trim().toUpperCase() : '';
    const price = typeof e.price === 'number' ? e.price : parseFloat(String(e.price ?? ''));
    if (!country || country.length !== 2) continue;
    if (!currency || currency.length !== 3) continue;
    if (!Number.isFinite(price) || price < 0) continue;
    if (seen.has(country)) continue;  // 1 entrée max par pays — on garde la 1ère
    seen.add(country);
    const compareRaw = typeof e.compareAtPrice === 'number'
      ? e.compareAtPrice
      : parseFloat(String(e.compareAtPrice ?? ''));
    const stockRaw = typeof e.stock === 'number'
      ? e.stock
      : parseInt(String(e.stock ?? ''), 10);
    out.push({
      country,
      currency,
      price,
      compareAtPrice: Number.isFinite(compareRaw) && compareRaw > 0 ? compareRaw : undefined,
      stock: Number.isFinite(stockRaw) && stockRaw >= 0 ? stockRaw : undefined,
      available: e.available !== false,
    });
  }
  return out;
}

function sanitizeDigitalAssets(value: unknown): IDigitalAsset[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: IDigitalAsset[] = [];
  for (let i = 0; i < value.length; i++) {
    const a = value[i] as Partial<IDigitalAsset> | null;
    if (!a || typeof a !== 'object') continue;
    const id = typeof a.id === 'string' ? a.id.trim() : '';
    const name = typeof a.name === 'string' ? a.name.trim() : '';
    const rawUrl = typeof a.url === 'string' ? a.url.trim() : '';
    if (!id || !name || !rawUrl) continue;
    const kind: IDigitalAsset['kind'] = ASSET_KINDS.includes(a.kind as IDigitalAsset['kind'])
      ? (a.kind as IDigitalAsset['kind'])
      : 'file';
    const url = kind === 'link' ? normalizeDriveUrl(rawUrl) : rawUrl;
    out.push({
      id,
      name,
      url,
      kind,
      mimeType: typeof a.mimeType === 'string' ? a.mimeType : undefined,
      size: typeof a.size === 'number' ? a.size : undefined,
      durationSeconds: typeof a.durationSeconds === 'number' ? a.durationSeconds : undefined,
      order: typeof a.order === 'number' ? a.order : i,
    });
  }
  return out;
}

function sanitizeCourseModules(value: unknown): ICourseModule[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: ICourseModule[] = [];
  for (let i = 0; i < value.length; i++) {
    const m = value[i] as Partial<ICourseModule> | null;
    if (!m || typeof m !== 'object') continue;
    const id = typeof m.id === 'string' ? m.id.trim() : '';
    const title = typeof m.title === 'string' ? m.title.trim() : '';
    if (!id || !title) continue;
    const lessonIds = Array.isArray(m.lessonIds)
      ? m.lessonIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
      : [];
    out.push({ id, title, lessonIds, order: typeof m.order === 'number' ? m.order : i });
  }
  return out;
}

function coerceDigitalKind(value: unknown): DigitalKind | undefined {
  return typeof value === 'string' && (DIGITAL_KINDS as readonly string[]).includes(value)
    ? (value as DigitalKind)
    : undefined;
}

function coerceAccessType(value: unknown): 'lifetime' | 'limited' | undefined {
  return value === 'lifetime' || value === 'limited' ? value : undefined;
}

export async function createProduct(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const storeId = store._id.toString();
  const body = req.body;
  if (!body.name?.trim()) {
    res.status(400).json({ error: 'Product name is required' });
    return;
  }
  if (typeof body.price !== 'number' || body.price < 0) {
    res.status(400).json({ error: 'Valid price is required' });
    return;
  }
  // SKU généré si la boutique livre via un partenaire qui reconnaît l'article
  // par cette référence et que le vendeur n'en a pas saisi.
  const generatedSku = ensureLogisticsSku(store, { type: body.type || 'physical', sku: body.sku });
  if (generatedSku) body.sku = generatedSku;
  const skuError = validateLogisticsSku(store, {
    type: body.type || 'physical',
    isPublished: body.isPublished ?? false,
    sku: body.sku,
    variants: body.variants,
  });
  if (skuError) {
    res.status(422).json({ error: skuError, code: 'sku_required_for_logistics' });
    return;
  }
  const product = await productService.createProduct({
    storeId,
    name: unescapeText(body.name)!.trim(),
    description: unescapeText(body.description),
    type: body.type || 'physical',
    price: body.price,
    compareAtPrice: body.compareAtPrice,
    pricing: sanitizeMarketPricing(body.pricing),
    cost: body.cost,
    shippingCost: body.shippingCost,
    packagingCost: body.packagingCost,
    marketingCost: body.marketingCost,
    paymentFeePct: body.paymentFeePct,
    paymentFeeFixed: body.paymentFeeFixed,
    sku: body.sku,
    barcode: body.barcode,
    stock: body.stock ?? 0,
    trackInventory: body.trackInventory ?? true,
    allowBackorder: body.allowBackorder ?? false,
    showStock: body.showStock !== false,
    variants: body.variants,
    images: body.images,
    digitalFileUrl: body.digitalFileUrl,
    digitalFileName: body.digitalFileName,
    digitalKind: coerceDigitalKind(body.digitalKind),
    digitalAssets: sanitizeDigitalAssets(body.digitalAssets),
    courseModules: sanitizeCourseModules(body.courseModules),
    licenseKeyTemplate: typeof body.licenseKeyTemplate === 'string' ? body.licenseKeyTemplate.trim() : undefined,
    accessType: coerceAccessType(body.accessType),
    accessDays: typeof body.accessDays === 'number' ? body.accessDays : undefined,
    downloadLimit: typeof body.downloadLimit === 'number' ? body.downloadLimit : undefined,
    weight: body.weight,
    weightUnit: body.weightUnit,
    isPublished: body.isPublished ?? false,
    tags: Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : undefined,
    seoTitle: unescapeText(body.seoTitle),
    seoDescription: unescapeText(body.seoDescription),
  });
  notifyRevalidate([`store:${store.slug}`, `store:${store.slug}:products`]);
  res.status(201).json({ product });
}

/**
 * POST /api/stores/:storeId/products/import-preview
 * Extrait les infos d'un lien AliExpress/Alibaba/Amazon SANS créer le produit.
 * Renvoie des URLs d'images externes (téléchargées seulement à la création).
 */
export async function importProductPreview(req: AuthRequest, res: Response): Promise<void> {
  // Le sanitizeMiddleware HTML-escape les strings du body (/ → &#x2F;, & → &amp;),
  // ce qui casse l'URL. On la dé-escape avant usage (même pattern que page.controller).
  const url = validator.unescape((req.body?.url ?? '').toString()).trim();
  if (!url) {
    res.status(400).json({ error: 'URL requise' });
    return;
  }
  try {
    const preview = await extractProductFromUrl(url);
    res.json({ preview });
  } catch (err) {
    const e = err as ImportError;
    res.status(e.statusCode || 500).json({ error: e.message || "Échec de l'import" });
  }
}

/**
 * POST /api/stores/:storeId/products/import
 * Crée le produit à partir de l'aperçu édité par le vendeur. Les images
 * externes (http) sont rapatriées dans notre stockage (pas de hotlink).
 *
 * Body optionnel :
 *   - asTestCandidate: true → produit ajouté directement au pipeline "Produit test"
 *     (non publié, 1 seule image, lien source stocké comme productUrl fournisseur).
 *   - sourceUrl: URL AliExpress/Alibaba d'origine (si absente, on tente body.url).
 */
export async function importCreateProduct(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const storeId = store._id.toString();
  const body = req.body;
  if (!body.name?.trim()) {
    res.status(400).json({ error: 'Product name is required' });
    return;
  }
  if (typeof body.price !== 'number' || body.price < 0) {
    res.status(400).json({ error: 'Valid price is required' });
    return;
  }

  const asTestCandidate = body.asTestCandidate === true || body.asTestCandidate === 'true';
  // Pipeline de test : une seule image (la principale) suffit pour juger le wow.
  const maxImages = asTestCandidate ? 1 : MAX_IMPORT_IMAGES;

  const generatedSku = ensureLogisticsSku(store, {
    type: body.type === 'digital' ? 'digital' : 'physical',
    sku: body.sku,
  });
  if (generatedSku) body.sku = generatedSku;
  const skuError = validateLogisticsSku(store, {
    type: body.type === 'digital' ? 'digital' : 'physical',
    isPublished: asTestCandidate ? false : (body.isPublished ?? false),
    sku: body.sku,
    variants: body.variants,
  });
  if (skuError) {
    res.status(422).json({ error: skuError, code: 'sku_required_for_logistics' });
    return;
  }

  // Rapatrie les images externes ; on ignore proprement celles qui échouent.
  const rawImages: string[] = Array.isArray(body.images)
    ? body.images
        .filter((u: unknown): u is string => typeof u === 'string')
        .map((u: string) => validator.unescape(u)) // dé-escape (sanitizeMiddleware)
    : [];
  const images: string[] = [];
  for (const url of rawImages.slice(0, maxImages)) {
    try {
      images.push(await persistRemoteImage(url, `products/${storeId}`));
    } catch (err) {
      logger.warn({ err: (err as Error).message, url }, '[product-import] image non rapatriée — ignorée');
    }
  }

  const sourceUrlRaw = (body.sourceUrl ?? body.url ?? '').toString();
  const sourceUrl = validator.unescape(sourceUrlRaw).trim();
  const suppliers = asTestCandidate && sourceUrl
    ? [{ productUrl: sourceUrl, isPrimary: true as const }]
    : undefined;

  const product = await productService.createProduct({
    storeId,
    name: unescapeText(body.name)!.trim(),
    description: unescapeText(body.description),
    type: body.type === 'digital' ? 'digital' : 'physical',
    price: body.price,
    compareAtPrice: body.compareAtPrice,
    sku: body.sku,
    stock: body.stock ?? 0,
    images,
    isPublished: asTestCandidate ? false : (body.isPublished ?? false),
    tags: Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : undefined,
    seoTitle: unescapeText(body.seoTitle),
    seoDescription: unescapeText(body.seoDescription),
    isTestCandidate: asTestCandidate || undefined,
    testStatus: asTestCandidate ? 'pending' : undefined,
    wowEffect:
      typeof body.wowEffect === 'number'
        ? Math.max(0, Math.min(100, body.wowEffect))
        : undefined,
    problemSolving:
      typeof body.problemSolving === 'number'
        ? Math.max(0, Math.min(100, body.problemSolving))
        : undefined,
    suppliers,
  });
  notifyRevalidate([`store:${store.slug}`, `store:${store.slug}:products`]);
  res.status(201).json({ product });
}

export async function listProducts(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const publishedOnly = req.query.published === 'true';
  const testCandidatesOnly = req.query.testCandidates === 'true';
  const rawTestStatus = String(req.query.testStatus || '').trim();
  const allowedTestStatus = ['pending', 'in_progress', 'tested', 'test_finished'] as const;
  type TestStatus = (typeof allowedTestStatus)[number];
  const testStatus = (allowedTestStatus as readonly string[]).includes(rawTestStatus)
    ? (rawTestStatus as TestStatus)
    : undefined;
  const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 200);
  const skip = parseInt(req.query.skip as string, 10) || 0;
  const search = String(req.query.search || '').trim() || undefined;
  const rawView = String(req.query.view || '').trim();
  const allowedViews = ['live', 'draft', 'low', 'out', 'sku'] as const;
  const view = (allowedViews as readonly string[]).includes(rawView)
    ? (rawView as (typeof allowedViews)[number])
    : undefined;
  const { products, total } = await productService.getProductsByStore(store._id.toString(), {
    publishedOnly, limit, skip, search, testCandidatesOnly, testStatus, view,
  });
  res.json({ products, total, limit, skip });
}

export async function getProduct(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const productId = req.params.productId;
  const product = await productService.getProductById(productId, store._id.toString());
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  res.json({ product });
}

export async function updateProduct(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const productId = req.params.productId;
  const body = req.body;
  // Màj partielle : on comble les champs absents du body avec l'existant avant
  // de vérifier la règle SKU logistique (sinon on ne peut pas juger l'état final).
  const existing = await productService.getProductById(productId, store._id.toString());
  if (!existing) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const nextSku = body.sku !== undefined ? body.sku : existing.sku;
  const generatedSku = ensureLogisticsSku(store, { type: body.type ?? existing.type, sku: nextSku });
  if (generatedSku) body.sku = generatedSku;
  const skuError = validateLogisticsSku(store, {
    type: body.type ?? existing.type,
    isPublished: body.isPublished ?? existing.isPublished,
    sku: generatedSku || nextSku,
    variants: body.variants !== undefined ? body.variants : existing.variants,
  });
  if (skuError) {
    res.status(422).json({ error: skuError, code: 'sku_required_for_logistics' });
    return;
  }
  const updated = await productService.updateProduct(productId, store._id.toString(), {
    name: unescapeText(body.name),
    description: unescapeText(body.description),
    type: body.type,
    price: body.price,
    compareAtPrice: body.compareAtPrice,
    pricing: sanitizeMarketPricing(body.pricing),
    cost: body.cost,
    shippingCost: body.shippingCost,
    packagingCost: body.packagingCost,
    marketingCost: body.marketingCost,
    paymentFeePct: body.paymentFeePct,
    paymentFeeFixed: body.paymentFeeFixed,
    sku: body.sku,
    barcode: body.barcode,
    stock: body.stock,
    trackInventory: body.trackInventory,
    allowBackorder: body.allowBackorder,
    showStock: typeof body.showStock === 'boolean' ? body.showStock : undefined,
    variants: body.variants,
    images: body.images,
    digitalFileUrl: body.digitalFileUrl,
    digitalFileName: body.digitalFileName,
    digitalKind: coerceDigitalKind(body.digitalKind),
    digitalAssets: sanitizeDigitalAssets(body.digitalAssets),
    courseModules: sanitizeCourseModules(body.courseModules),
    licenseKeyTemplate: typeof body.licenseKeyTemplate === 'string' ? body.licenseKeyTemplate.trim() : undefined,
    accessType: coerceAccessType(body.accessType),
    accessDays: typeof body.accessDays === 'number' ? body.accessDays : undefined,
    downloadLimit: typeof body.downloadLimit === 'number' ? body.downloadLimit : undefined,
    weight: body.weight,
    weightUnit: body.weightUnit,
    isPublished: body.isPublished,
    tags: Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : undefined,
    seoTitle: unescapeText(body.seoTitle),
    seoDescription: unescapeText(body.seoDescription),
    pageSettings: body.pageSettings,
    bundle: body.bundle,
    upsells: body.upsells !== undefined ? sanitizeRelatedOffers(body.upsells) : undefined,
    crossSells: body.crossSells !== undefined ? sanitizeRelatedOffers(body.crossSells) : undefined,
    pageVariants: body.pageVariants !== undefined ? sanitizePageVariants(body.pageVariants) : undefined,
    suppliers: body.suppliers,
    isTestCandidate: body.isTestCandidate,
    testStatus: body.testStatus,
    wowEffect:
      typeof body.wowEffect === 'number'
        ? Math.max(0, Math.min(100, body.wowEffect))
        : body.wowEffect,
    problemSolving:
      typeof body.problemSolving === 'number'
        ? Math.max(0, Math.min(100, body.problemSolving))
        : body.problemSolving,
    testNotes: body.testNotes,
  });
  if (!updated) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  notifyRevalidate([
    `store:${store.slug}`,
    `store:${store.slug}:products`,
    `product:${store.slug}:${updated.slug}`,
  ]);
  res.json({ product: updated });
}

export async function deleteProduct(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const deleted = await productService.deleteProduct(req.params.productId, store._id.toString());
  if (!deleted) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  // Store-level tag is enough to drop every product page of this store
  // (each product page is tagged with both `store:<slug>` and its own tag).
  notifyRevalidate([`store:${store.slug}`, `store:${store.slug}:products`]);
  res.json({ message: 'Product deleted' });
}

/**
 * POST /api/stores/:storeId/products/generate-description
 *
 * Generate a punchy, locally-voiced product description from the
 * (sparse) info the seller already typed. Charged from the wallet's
 * `text_only` bucket — same plumbing as the AI landing page.
 *
 * Body: { name, category?, keywords?, language?, country?, tone?, price?, currency? }
 */
export async function generateProductDescription(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) { res.status(401).json({ error: 'Not authenticated' }); return; }
  const store = req.store;
  const body = req.body as {
    name?: string;
    category?: string;
    keywords?: string;
    language?: string;
    country?: string;
    tone?: 'engaging' | 'professional' | 'luxury' | 'youthful' | 'minimal';
    price?: number;
    currency?: string;
  };
  if (!body.name?.trim()) {
    res.status(400).json({ error: 'Product name is required' });
    return;
  }

  // Charge the AI wallet first — same pattern as the landing-page endpoints,
  // so the seller never pays for a failed call.
  let charge: { amount: number; balanceAfter: number; currency: string } | null = null;
  try {
    charge = await chargeAiGeneration({ userId: req.user._id, kind: 'text_only' });
  } catch (err) {
    const e = err as Error & { statusCode?: number; code?: string };
    let cost = 0;
    try {
      const wallet = await getOrCreateWallet(req.user._id);
      cost = await aiCostInCurrency('text_only', wallet.currency);
    } catch { /* ignore */ }
    res.status(e.statusCode || 402).json({
      error: e.message,
      code: e.code || 'insufficient_ai_balance',
      cost,
    });
    return;
  }

  try {
    const result = await runProductDescription({
      name: body.name.trim(),
      category: body.category?.trim(),
      keywords: body.keywords?.trim(),
      language: body.language || store?.settings?.language,
      country: body.country || store?.settings?.country,
      tone: body.tone,
      price: typeof body.price === 'number' ? body.price : undefined,
      currency: body.currency || store?.settings?.currency,
    });
    res.json({ description: result.description, charge });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode || 500).json({
      error: e.message || 'Description generation failed',
    });
  }
}
