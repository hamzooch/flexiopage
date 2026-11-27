import { Response } from 'express';
import validator from 'validator';
import { AuthRequest } from '../middleware/auth.middleware';
import * as storeService from '../services/store.service';
import { getStoreAnalytics, getStoreAnalyticsRich, type RangeKey } from '../services/analytics.service';
import { calendarDaysInclusive, isYmd } from '../utils/store-timezone';
import { getTrackingStats, getLiveVisitors, getLiveGlobe, getProductAbStats, type TrackingRange } from '../services/tracking.service';
import mongoose from 'mongoose';
import { verifyAndSaveDomain, getDomainTarget, checkDomain, normalizeDomain, isValidDomain } from '../services/domain.service';
import { testSheetsWebhook } from '../services/sheets.service';
import { effectiveOwnerId, isTeamMember } from '../lib/owner';
import { logActivity } from '../services/activity-log.service';
import { notifyRevalidate } from '../lib/revalidate';

// sanitizeMiddleware escapes string values recursively (e.g. "/" → "&#x2F;",
// "&" → "&amp;"). That's fine for free-text fields but breaks config blobs
// like `settings`/`theme`/`integrations`, which carry URLs and human-readable
// titles. We deep-unescape them here before persisting so heroImage URLs,
// announcement bar text, hero titles, etc. survive a round-trip intact.
function deepUnescape(value: unknown): unknown {
  if (typeof value === 'string') return validator.unescape(value);
  if (Array.isArray(value)) return value.map(deepUnescape);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = deepUnescape(v);
    return out;
  }
  return value;
}

/**
 * Per-account store creation cap. Keeps the platform from being abused as
 * a free multi-account playground. Staff roles (admin/superadmin/owner)
 * are exempt because they may need to spin up test stores. To override
 * for a specific seller, bump their User.role or set
 * `STORE_LIMIT_PER_USER` higher via env.
 */
const STORE_LIMIT_PER_USER = Number(process.env.STORE_LIMIT_PER_USER) || 4;
const STAFF_ROLES = new Set(['admin', 'superadmin', 'owner', 'supervisor']);

export async function createStore(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  // Team members work inside an existing seller account — they can't spin up
  // new stores. Store creation stays a seller-only action.
  if (isTeamMember(req.user)) {
    res.status(403).json({ error: 'Les membres d’équipe ne peuvent pas créer de boutique.' });
    return;
  }
  // Per-account limit: a seller can own at most `storeLimit` stores. Override
  // admin par-compte (`user.storeLimit`) sinon limite globale STORE_LIMIT_PER_USER.
  // Skipped for staff (admin/superadmin) so they can manage support/test stores.
  if (!STAFF_ROLES.has(req.user.role || 'user')) {
    const effectiveLimit =
      typeof req.user.storeLimit === 'number' && req.user.storeLimit >= 0
        ? req.user.storeLimit
        : STORE_LIMIT_PER_USER;
    const existing = await storeService.getStoresByOwner(req.user._id.toString());
    if (existing.length >= effectiveLimit) {
      res.status(403).json({
        error: `Limite atteinte : tu ne peux créer que ${effectiveLimit} boutiques par compte. Contacte le support si tu as besoin de plus.`,
        code: 'store_limit_reached',
        limit: effectiveLimit,
        current: existing.length,
      });
      return;
    }
  }
  const { name, slug, description, theme, storeType, currency, language, country, timezone } = req.body as {
    name?: string;
    slug?: string;
    description?: string;
    theme?: unknown;
    storeType?: string;
    currency?: string;
    language?: string;
    country?: string;
    timezone?: string;
  };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Store name is required' });
    return;
  }
  if (storeType !== 'physical' && storeType !== 'digital') {
    res.status(400).json({ error: 'storeType must be "physical" or "digital"' });
    return;
  }
  try {
    const store = await storeService.createStore({
      ownerId: req.user._id,
      name: name.trim(),
      slug: slug?.trim(),
      storeType,
      description: description?.trim(),
      theme: theme && typeof theme === 'object' ? (deepUnescape(theme) as Record<string, unknown>) : undefined,
      currency: typeof currency === 'string' ? currency : undefined,
      language: typeof language === 'string' ? language : undefined,
      country: typeof country === 'string' ? country : undefined,
      timezone: typeof timezone === 'string' ? timezone : undefined,
    });
    res.status(201).json({ store });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode || 500).json({ error: e.message || 'Failed to create store' });
  }
}

export async function listStores(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  const stores = await storeService.getStoresByOwner(effectiveOwnerId(req.user));
  const hubs = await storeService.getStoreHubSummaries(stores);
  res.json({
    stores: stores.map((store) => ({
      ...store,
      hub: hubs.get(store._id.toString()) ?? { productCount: 0, openOrders: 0, monthSales: 0 },
    })),
  });
}

export async function getStore(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store;
  if (!store) {
    res.status(404).json({ error: 'Store not found' });
    return;
  }
  res.json({ store });
}

export async function updateStore(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const { name, description, logo, favicon, customDomain, theme, settings, integrations, isPublished } = req.body;
  const updates: Record<string, unknown> = {};
  if (typeof name === 'string') updates.name = name.trim();
  if (description !== undefined) updates.description = description;
  // sanitizeMiddleware escapes "/" -> "&#x2F;"; reverse it for URL fields
  if (typeof logo === 'string') updates.logo = validator.unescape(logo);
  if (typeof favicon === 'string') updates.favicon = validator.unescape(favicon);
  // customDomain handling:
  //   - undefined           → don't touch
  //   - null / empty string → clear domain + reset verification
  //   - non-empty string    → normalize, validate, reset verification only if it changed
  if (customDomain === null || customDomain === '') {
    updates.customDomain = null;
    updates.customDomainVerified = false;
    updates.customDomainVerifiedAt = null;
    updates.customDomainTarget = null;
  } else if (typeof customDomain === 'string') {
    const next = normalizeDomain(customDomain);
    if (!isValidDomain(next)) {
      res.status(400).json({ error: 'invalid_domain', message: 'Domaine invalide. Format attendu : shop.tonsite.com' });
      return;
    }
    if (next !== (store.customDomain || '')) {
      updates.customDomain = next;
      updates.customDomainVerified = false;
      updates.customDomainVerifiedAt = null;
    }
  }
  if (theme && typeof theme === 'object') updates.theme = deepUnescape(theme);
  if (settings && typeof settings === 'object') updates.settings = deepUnescape(settings);
  if (integrations && typeof integrations === 'object') updates.integrations = deepUnescape(integrations);
  if (typeof isPublished === 'boolean') updates.isPublished = isPublished;
  const wasPublished = !!store.isPublished;
  const updated = await storeService.updateStore(store._id.toString(), updates as Parameters<typeof storeService.updateStore>[1]);
  if (!wasPublished && isPublished === true) {
    void logActivity({
      type: 'store.published',
      message: `Boutique publiée : ${store.name} (/${store.slug})`,
      storeId: store._id,
      userId: store.ownerId,
      metadata: { slug: store.slug },
    });
  }
  notifyRevalidate(`store:${store.slug}`);
  res.json({ store: updated });
}

/**
 * PATCH /api/stores/:storeId/preview-draft — snapshot les modifs en cours.
 * Même schéma d'entrée que updateStore ; la différence est qu'on n'écrit
 * PAS dans le live, on remplace le sous-doc `previewDraft`. L'iframe
 * d'aperçu (mode ?preview=1) lira ce doc mergé par-dessus le live pour
 * refléter les changements en temps réel avant que le vendeur clique Save.
 */
export async function savePreviewDraft(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const { name, description, logo, favicon, customDomain, theme, settings, integrations, isPublished } = req.body;
  const draft: Record<string, unknown> = {};
  if (typeof name === 'string') draft.name = name.trim();
  if (description !== undefined) draft.description = description;
  if (typeof logo === 'string') draft.logo = validator.unescape(logo);
  if (typeof favicon === 'string') draft.favicon = validator.unescape(favicon);
  if (typeof customDomain === 'string') draft.customDomain = customDomain;
  if (theme && typeof theme === 'object') draft.theme = deepUnescape(theme);
  if (settings && typeof settings === 'object') draft.settings = deepUnescape(settings);
  if (integrations && typeof integrations === 'object') draft.integrations = deepUnescape(integrations);
  if (typeof isPublished === 'boolean') draft.isPublished = isPublished;
  const updated = await storeService.savePreviewDraft(store._id.toString(), draft);
  res.json({ ok: true, updatedAt: updated?.previewDraft?.updatedAt });
}

/** DELETE /api/stores/:storeId/preview-draft — jette les modifs en cours. */
export async function discardPreviewDraft(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  await storeService.clearPreviewDraft(store._id.toString());
  res.json({ ok: true });
}

export async function getStoreAnalyticsController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const analytics = await getStoreAnalytics(store._id.toString());
  res.json(analytics);
}

/** GET /api/stores/:storeId/analytics/rich?range=7d|30d|90d|12m|all|custom[&from=YYYY-MM-DD&to=YYYY-MM-DD] — full dashboard payload. */
export async function getStoreAnalyticsRichController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const allowed: RangeKey[] = ['today', 'yesterday', '7d', '30d', '90d', '12m', 'all', 'custom'];
  const raw = String(req.query.range || '30d');
  const range = (allowed as string[]).includes(raw) ? (raw as RangeKey) : '30d';
  let custom: { from: string; to: string } | undefined;
  if (range === 'custom') {
    const fromRaw = String(req.query.from || '');
    const toRaw = String(req.query.to || '');
    if (!isYmd(fromRaw) || !isYmd(toRaw)) {
      res.status(400).json({ error: 'custom range requires valid from + to (YYYY-MM-DD)' });
      return;
    }
    if (fromRaw > toRaw) {
      res.status(400).json({ error: '`from` must be on or before `to`' });
      return;
    }
    // Cap the window at 366 calendar days so a seller can't accidentally request a
    // multi-year scan that hammers Mongo. 366 covers any 12-month picker.
    if (calendarDaysInclusive(fromRaw, toRaw) > 366) {
      res.status(400).json({ error: 'custom range too wide (max 366 days)' });
      return;
    }
    custom = { from: fromRaw, to: toRaw };
  }
  const analytics = await getStoreAnalyticsRich(store._id.toString(), range, custom);
  res.json(analytics);
}

/** GET /api/stores/:storeId/tracking?range=7d|30d|90d — storefront funnel stats. */
export async function getStoreTrackingController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const allowed: TrackingRange[] = ['7d', '30d', '90d'];
  const raw = String(req.query.range || '30d');
  const range = (allowed as string[]).includes(raw) ? (raw as TrackingRange) : '30d';
  const stats = await getTrackingStats(store._id.toString(), range);
  res.json(stats);
}

/** GET /api/stores/:storeId/visitors/live — distinct anonymous sessions active in the last few minutes. */
export async function getLiveVisitorsController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const raw = Number(req.query.window);
  const windowMin = Number.isFinite(raw) && raw >= 1 && raw <= 60 ? Math.round(raw) : 5;
  const stats = await getLiveVisitors(store._id.toString(), windowMin);
  res.json(stats);
}

/**
 * GET /api/stores/:storeId/visitors/live-globe — points géolocalisés pour le
 * widget "globe live" du dashboard : visiteurs orange (last 5 min) + commandes
 * vertes (last 30 min). Sûr à poller toutes les 15-30s.
 */
export async function getLiveGlobeController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const vRaw = Number(req.query.visitorsWindow);
  const oRaw = Number(req.query.ordersWindow);
  const visitorsWindowMin = Number.isFinite(vRaw) && vRaw >= 1 && vRaw <= 60 ? Math.round(vRaw) : 5;
  const ordersWindowMin = Number.isFinite(oRaw) && oRaw >= 5 && oRaw <= 240 ? Math.round(oRaw) : 30;
  const payload = await getLiveGlobe(store._id.toString(), { visitorsWindowMin, ordersWindowMin });
  res.json(payload);
}

/**
 * GET /api/stores/:storeId/products/:productId/ab-stats?range=7d|30d|90d
 * Funnel A/B du produit : contrôle + chaque pageVariant avec compteurs,
 * uplift vs contrôle et z-test. 404 si le produit n'appartient pas au store.
 */
export async function getProductAbStatsController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const productId = String(req.params.productId || '');
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    res.status(400).json({ error: 'Invalid productId' });
    return;
  }
  const allowed: TrackingRange[] = ['7d', '30d', '90d'];
  const raw = String(req.query.range || '30d');
  const range = (allowed as string[]).includes(raw) ? (raw as TrackingRange) : '30d';
  const payload = await getProductAbStats(store._id.toString(), productId, range);
  if (!payload) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  res.json(payload);
}

/** GET /api/stores/:storeId/domain-target — DNS values the seller must configure. */
export async function getDomainTargetController(_req: AuthRequest, res: Response): Promise<void> {
  res.json(getDomainTarget());
}

/** POST /api/stores/:storeId/verify-domain — re-check DNS for the saved customDomain. */
export async function verifyDomainController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const result = await verifyAndSaveDomain(store._id!.toString());
  res.json(result);
}

/** POST /api/stores/:storeId/check-domain — preview a domain check without saving. */
export async function previewDomainController(req: AuthRequest, res: Response): Promise<void> {
  const { domain } = req.body as { domain?: string };
  if (!domain?.trim()) {
    res.status(400).json({ error: 'domain required' });
    return;
  }
  const result = await checkDomain(domain);
  res.json(result);
}

function sellerMogaError(raw: string): string {
  const text = raw.trim();
  if (!text) return 'Le dernier envoi a échoué.';
  if (/secret|hmac|401|403|token|api key/i.test(text)) {
    return 'MogaDelivery a refusé la commande. Réessaie dans un moment.';
  }
  if (text.length > 180) return 'La connexion à MogaDelivery n’a pas abouti. Réessaie dans un moment.';
  return text;
}

function platformSecretReady(): boolean {
  return !!(process.env.FLEXIOPAGE_WEBHOOK_SECRET || process.env.BOUTSHOP_WEBHOOK_SECRET);
}

/**
 * POST /api/stores/:storeId/delivery/connect-mogadelivery
 *
 * Le vendeur active la livraison. FlexioPage enregistre la boutique chez
 * MogaDelivery avec la clé partenaire quand elle est posée. Sinon la
 * boutique passe « en attente » : le vendeur n'a aucune clé à coller.
 */
export async function connectMogaDeliveryController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const body = (req.body || {}) as {
    country?: string;
    marketCountry?: string;
    sellerToken?: string;
    existingBoutiqueId?: string;
  };
  const country = (body.marketCountry || body.country || store.settings?.country || '').toUpperCase();
  if (!country || country.length !== 2) {
    res.status(400).json({ error: 'Indique le pays de la boutique (2 lettres) dans Identité.' });
    return;
  }

  const { Store } = await import('../models/Store.model');
  const {
    onboardStoreOnMogaDelivery,
    isOnboardingAvailable,
  } = await import('../services/mogadelivery-onboarding.service');

  const baseSet = {
    'integrations.delivery.provider': 'mogadelivery' as const,
    'integrations.delivery.enabled': true,
    'integrations.delivery.autoDispatch': store.integrations?.delivery?.autoDispatch !== false,
    'integrations.delivery.storeIdMD': store.integrations?.delivery?.storeIdMD || String(store._id),
    'integrations.logistics.provider': 'mogadelivery' as const,
    'integrations.logistics.enabled': true,
    'integrations.logistics.autoForward': true,
  };

  if (!isOnboardingAvailable(body.sellerToken)) {
    const linkStatus = platformSecretReady() ? 'ready' as const : 'pending' as const;
    await Store.updateOne(
      { _id: store._id },
      {
        $set: { ...baseSet, 'integrations.delivery.linkStatus': linkStatus },
        $unset: { 'integrations.delivery.lastError': '' },
      },
    );
    res.json({
      mode: linkStatus === 'ready' ? 'auto' : 'pending',
      linkStatus,
      storeIdMD: baseSet['integrations.delivery.storeIdMD'],
      country,
      message: linkStatus === 'ready'
        ? 'Livraison activée. Les nouvelles commandes partent chez MogaDelivery.'
        : 'Livraison demandée. Elle s’activera dès que la connexion avec MogaDelivery sera finalisée.',
    });
    return;
  }

  try {
    const result = await onboardStoreOnMogaDelivery({
      storeId: String(store._id),
      storeName: store.name,
      country,
      description: `FlexioPage · ${store.name}`,
      sellerToken: body.sellerToken,
      existingBoutiqueId: body.existingBoutiqueId,
    });

    if (body.marketCountry) {
      const fresh = await Store.findById(store._id);
      if (!fresh) { res.status(404).json({ error: 'Boutique introuvable.' }); return; }
      const markets = fresh.markets || [];
      const idx = markets.findIndex((m) => m.country?.toUpperCase() === country);
      const marketDelivery = {
        provider: 'mogadelivery' as const,
        enabled: true,
        storeIdMD: result.storeIdMD,
        boutiqueIdMD: result.boutiqueIdMD,
      };
      if (idx >= 0) {
        markets[idx].delivery = { ...(markets[idx].delivery || {}), ...marketDelivery };
      } else {
        markets.push({
          country,
          currency: fresh.settings?.currency || 'USD',
          enabled: true,
          delivery: marketDelivery,
        });
      }
      fresh.markets = markets;
      fresh.set('integrations.delivery.provider', 'mogadelivery');
      fresh.set('integrations.delivery.enabled', true);
      fresh.set('integrations.delivery.linkStatus', 'ready');
      fresh.set('integrations.delivery.storeIdMD', result.storeIdMD);
      fresh.set('integrations.delivery.boutiqueIdMD', result.boutiqueIdMD);
      fresh.set('integrations.delivery.connectedAt', new Date());
      fresh.set('integrations.delivery.lastError', undefined);
      fresh.set('integrations.logistics.provider', 'mogadelivery');
      fresh.set('integrations.logistics.enabled', true);
      fresh.set('integrations.logistics.autoForward', true);
      await fresh.save();
    } else {
      await Store.updateOne(
        { _id: store._id },
        {
          $set: {
            ...baseSet,
            'integrations.delivery.linkStatus': 'ready',
            'integrations.delivery.storeIdMD': result.storeIdMD,
            'integrations.delivery.boutiqueIdMD': result.boutiqueIdMD,
            'integrations.delivery.connectedAt': new Date(),
          },
          $unset: { 'integrations.delivery.lastError': '' },
        },
      );
    }

    res.json({
      mode: 'auto',
      linkStatus: 'ready',
      boutiqueIdMD: result.boutiqueIdMD,
      storeIdMD: result.storeIdMD,
      country,
      message: 'Livraison prête. Les nouvelles commandes partent chez MogaDelivery.',
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'Onboarding MogaDelivery échoué.';
    console.error('[mogadelivery] onboard failed:', raw);
    const message = sellerMogaError(raw);
    await Store.updateOne(
      { _id: store._id },
      {
        $set: {
          ...baseSet,
          'integrations.delivery.linkStatus': 'error',
          'integrations.delivery.lastError': message,
        },
      },
    );
    res.json({ mode: 'error', linkStatus: 'error', country, message });
  }
}

/** GET /api/stores/:storeId/delivery/status — état lisible, sans secret. */
export async function getDeliveryStatusController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const { describeMogaLink } = await import('../services/delivery.service');
  const described = describeMogaLink(store);
  const { Order } = await import('../models/Order.model');
  const failed = await Order.findOne({
    storeId: store._id,
    'delivery.provider': 'mogadelivery',
    'delivery.error': { $exists: true, $nin: [null, ''] },
    $or: [
      { 'delivery.externalId': { $exists: false } },
      { 'delivery.externalId': null },
      { 'delivery.externalId': '' },
    ],
  }).sort({ updatedAt: -1 }).select('orderNumber delivery.error').lean();

  const delivery = store.integrations?.delivery;
  res.json({
    linkStatus: described.linkStatus,
    platformReady: described.platformReady,
    enabled: delivery?.provider === 'mogadelivery' && !!delivery.enabled,
    lastError: described.linkStatus === 'error' ? (delivery?.lastError || null) : null,
    failedOrder: failed ? {
      orderId: String(failed._id),
      orderNumber: failed.orderNumber,
      error: sellerMogaError(String(failed.delivery?.error || '')),
    } : null,
  });
}

/**
 * POST /api/stores/:storeId/delivery/connection — body : { enabled: boolean }
 *
 * Déconnexion douce / reconnexion de l'intégration MogaDelivery. On bascule
 * UNIQUEMENT le master switch `integrations.delivery.enabled` (que dispatchOrder
 * teste pour autoriser un envoi) ; on ne touche ni au `webhookSecret`, ni au
 * `storeIdMD`/`boutiqueIdMD` des markets. Une reconnexion est donc instantanée
 * et sans risque de 401 — le secret reste synchronisé avec MD.
 */
export async function setMogaDeliveryConnectionController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const enabled = (req.body || {}).enabled;
  if (typeof enabled !== 'boolean') {
    res.status(400).json({ error: 'enabled (boolean) requis' });
    return;
  }
  const { Store } = await import('../models/Store.model');

  if (enabled) {
    // Reconnexion : on exige que l'intégration MD ait déjà été configurée
    // (provider posé, ou un market MD avec storeIdMD). Modèle secret plateforme :
    // plus besoin d'un secret par-boutique — l'auth passe par le secret env global.
    const fresh = await Store.findById(store._id).select('markets integrations.delivery').lean();
    const hasLegacy = fresh?.integrations?.delivery?.provider === 'mogadelivery';
    const hasMarket = (fresh?.markets || []).some(
      (m) => m.delivery?.provider === 'mogadelivery' && m.delivery?.storeIdMD,
    );
    if (!hasLegacy && !hasMarket) {
      res.status(400).json({
        error: 'Aucune intégration MogaDelivery configurée — connecte la boutique avant de pouvoir reconnecter.',
      });
      return;
    }
  }

  await Store.updateOne(
    { _id: store._id },
    {
      $set: {
        'integrations.delivery.enabled': enabled,
        'integrations.delivery.provider': 'mogadelivery',
        'integrations.delivery.linkStatus': enabled ? (platformSecretReady() ? 'ready' : 'pending') : 'off',
        ...(store.integrations?.logistics?.provider === 'mogadelivery' || !store.integrations?.logistics?.provider
          ? { 'integrations.logistics.enabled': enabled, 'integrations.logistics.provider': 'mogadelivery' as const }
          : {}),
      },
    },
  );
  res.json({ ok: true, connected: enabled });
}

/** POST /api/stores/:storeId/integrations/sheets/test — ping the Apps Script webhook. */
export async function testSheetsController(req: AuthRequest, res: Response): Promise<void> {
  const store = req.store!;
  const { webhookUrl } = req.body as { webhookUrl?: string };
  const url = webhookUrl?.trim() || store.integrations?.googleSheets?.webhookUrl?.trim() || '';
  if (!url) {
    res.status(400).json({ error: 'webhookUrl required' });
    return;
  }
  const result = await testSheetsWebhook(url, store.name);
  res.json(result);
}
