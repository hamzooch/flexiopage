/**
 * Store analytics — computes the full set of metrics shown on /dashboard/analytics.
 *
 * Everything is derived from the Order collection (no separate events table yet).
 * Two shapes are exported:
 *   - StoreAnalytics       — legacy 4-KPI shape kept for backward compatibility
 *   - StoreAnalyticsRich   — full payload (KPIs + timeseries + top products + breakdowns)
 *
 * Callers that want the rich payload pass
 * `?range=today|yesterday|7d|30d|90d|12m|all|custom` to the controller.
 */
import mongoose from 'mongoose';
import { Order } from '../models/Order.model';
import { Product } from '../models/Product.model';
import { Store } from '../models/Store.model';
import { StoreEvent } from '../models/StoreEvent.model';
import { fillTimeseries, monthlyGoalWindow, resolveRange, type CustomRange, type RangeKey, type RangeWindow } from './analytics-range';
import { resolveStoreTimeZone, utcToZonedYmd, calendarDaysInclusive } from '../utils/store-timezone';
import { DEFAULT_AI_PRICING, getSettings } from '../models/Settings.model';

export type { CustomRange, RangeKey };

export interface StoreAnalytics {
  totalOrders: number;
  /** Sum of `total` across paid orders only — the actual money received. */
  totalRevenue: number;
  /**
   * Sum of `total` across ALL orders regardless of payment status — the
   * "valeur des commandes passées" most sellers expect to see on their
   * dashboard, especially in COD-heavy markets where `paymentStatus` only
   * flips to `paid` once the delivery is confirmed.
   */
  totalOrderValue: number;
  conversionRate?: number;
  storeViews?: number;
  ordersThisMonth: number;
  revenueThisMonth: number;
  /** Same definition as `totalOrderValue`, scoped to the current calendar month. */
  orderValueThisMonth: number;
  /** Store's display currency (e.g. "XOF"), so callers can format values. */
  currency?: string;
  /** All-time anonymous storefront page views. */
  pageViews?: number;
  /** Page views in the current calendar month. */
  pageViewsThisMonth?: number;
  /** All-time anonymous product detail page views. */
  productViews?: number;
  /** Product views in the current calendar month. */
  productViewsThisMonth?: number;
}

export interface StoreAnalyticsRich {
  range: RangeKey;
  currency: string;
  /**
   * Équivalent USD du chiffre d'affaires, uniquement pour une boutique
   * digitale dont la devise n'est pas déjà le dollar.
   */
  usd?: {
    sales: number;
    revenue: number;
    averageOrderValue: number;
    totalSales: number;
    totalRevenue: number;
  };
  window: { from: string; to: string; timezone: string; fromYmd: string; toYmd: string };
  /** Headline KPIs over [from, to], each with a delta vs the previous window. */
  kpis: {
    /**
     * Sum of `total` across ALL orders in the window, regardless of paymentStatus.
     * The "ventes" figure most sellers want to see — especially in COD-heavy
     * markets where `revenue` (paid-only) stays behind reality.
     */
    sales: { value: number; previous: number; deltaPct: number | null };
    revenue: { value: number; previous: number; deltaPct: number | null };
    orders: { value: number; previous: number; deltaPct: number | null };
    paidOrders: { value: number; previous: number; deltaPct: number | null };
    averageOrderValue: { value: number; previous: number; deltaPct: number | null };
    refundRate: { value: number; previous: number; deltaPct: number | null };
    fulfillmentRate: { value: number; previous: number; deltaPct: number | null };
    uniqueCustomers: { value: number; previous: number; deltaPct: number | null };
    pendingOrders: { value: number };
    /** Any storefront page hit (landing + info pages + product pages). */
    pageViews: { value: number; previous: number; deltaPct: number | null };
    /** Subset of pageViews — only the public product detail page. */
    productViews: { value: number; previous: number; deltaPct: number | null };
    /** Taux de conversion = commandes créées / visites (page_view) × 100. */
    conversionRate: { value: number; previous: number; deltaPct: number | null };
    /**
     * Taux de confirmation COD = commandes confirmées (via appel télé-vente)
     * / commandes créées. Métrique clé du dropshipping MENA/Maghreb :
     * une bonne fiche produit + un bon script d'appel devraient dépasser 50%.
     */
    codConfirmationRate: { value: number; previous: number; deltaPct: number | null };
    /**
     * Taux de livraison = commandes livrées / commandes confirmées. Reflète
     * la qualité du coursier + la véracité des adresses. Sous 70% = signal
     * fort qu'il faut changer de transporteur ou ré-appeler pour valider.
     */
    codDeliveryRate: { value: number; previous: number; deltaPct: number | null };
  };
  /**
   * File opérationnelle, hors fenêtre de dates : ce que le vendeur doit
   * encore traiter, quelle que soit la période affichée sur les KPIs.
   */
  queue: {
    /** Jamais appelées, ni livrées, ni annulées. */
    toConfirm: number;
    /** Confirmées, pas encore livrées ni annulées. */
    toShip: number;
  };
  /** All-time aggregates (no window filter). */
  totals: {
    totalRevenue: number;
    /** Sum of `total` across ALL orders ever placed (regardless of payment status). */
    totalSales: number;
    totalOrders: number;
    totalCustomers: number;
  };
  /**
   * Objectif du mois configuré par le seller + progression réelle depuis le
   * 1er du mois courant. Absent quand aucun objectif n'est défini — le
   * frontend n'affiche alors pas de widget objectif.
   */
  monthlyGoal?: {
    target: number;
    current: number;
    /** Pourcentage 0..∞ (peut dépasser 100 quand l'objectif est atteint). */
    progressPct: number;
    /** Nombre de jours restants dans le mois courant (jour courant inclus). */
    daysLeft: number;
  };
  /** Revenue (paid) + sales (all orders) + orders bucketed by day (or month for 12m). */
  timeseries: Array<{ date: string; revenue: number; sales: number; orders: number; paid: number }>;
  /**
   * Même shape que `timeseries` mais sur la fenêtre PRÉCÉDENTE (utile pour
   * afficher une courbe pointillée « période précédente » en overlay Shopify-style).
   * La longueur est identique à `timeseries` — chaque index correspond au même
   * jour relatif dans les deux fenêtres.
   */
  previousTimeseries: Array<{ date: string; revenue: number; sales: number; orders: number; paid: number }>;
  /** Top products by sales (all orders in window, any payment status). */
  topProducts: Array<{
    productId: string;
    name: string;
    image?: string;
    unitsSold: number;
    revenue: number;
  }>;
  /** Top 3 product pages opened in the window, with orders / views. */
  topViewed: Array<{
    productId: string;
    name: string;
    image?: string;
    views: number;
    orders: number;
    /** Commandes contenant le produit / visites de la fiche, en %. */
    conversionRate: number;
  }>;
  /** Paid-orders breakdown by payment provider (Wave/OM/MTN/Moov/Card). */
  paymentBreakdown: Array<{ provider: string; orders: number; revenue: number }>;
  /**
   * Visiteurs distincts (sessions) par appareil sur la fenêtre. `unknown` =
   * events antérieurs à la capture du device (ou User-Agent illisible).
   */
  devices: { mobile: number; desktop: number; unknown: number };
  /**
   * Sources de trafic (sessions distinctes) sur la fenêtre. Classées à
   * l'ingestion depuis utm_source ou le Referer. `unknown` = events
   * antérieurs à la capture de source.
   */
  trafficSources: Array<{ source: string; visitors: number }>;
  /**
   * Ventes agrégées par heure du jour (0..23), toutes commandes de la
   * fenêtre confondues. Sert au widget "à quelle heure vends-tu ?" — permet
   * au seller de programmer ses pubs Meta / TikTok sur les heures fortes.
   */
  hourlySales: Array<{ hour: number; orders: number; sales: number }>;
  /** Fulfillment funnel for the window — enrichi COD-first :
   *  Créées → Contactées (agent a répondu) → Confirmées → Dispatchées (envoyées
   *  au coursier) → Livrées → Payées. Chaque étape est un compteur brut ; le
   *  frontend calcule les taux de conversion / drop-off. */
  funnel: {
    created: number;
    /** Toute commande dont l'agent a touché la confirmation (≠ 'pending'). */
    contacted: number;
    /** Confirmations positives uniquement. */
    confirmed: number;
    /** Dispatch réussi vers coursier (externalId présent). */
    dispatched: number;
    /** Marquée livrée par webhook coursier ou seller. */
    delivered: number;
    /** Encaissée. */
    paid: number;
    /** Terminées (livrée + payée si COD). */
    fulfilled: number;
    /** Refund / decliné. */
    refunded: number;
  };
  /**
   * Clients qui ont ouvert le paiement en ligne sans le terminer (échec
   * passerelle ou abandon). Comptés à part : ce ne sont pas des ventes.
   */
  unpaidCheckouts: number;
  /** Recent activity for the side panel. Real orders only — paid, COD pending, refunded. */
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customer: string;
    email: string;
    total: number;
    currency: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    createdAt: string;
  }>;
  /** Top motifs de refus/annulation sur la fenêtre — les 5 les plus fréquents
   *  parmi les commandes cancelled qui ont un `cancelReasonCode`. Permet au
   *  vendeur de voir « 40% de mes annulations c'est mauvaise adresse » et de
   *  corriger sa cause racine (améliorer le form d'adresse, filtrer les
   *  doublons, etc.). Vide tant qu'aucun code n'a été saisi. */
  cancelReasons: Array<{ code: string; count: number }>;
  /** Chiffre par pays (marketCountry snapshot au checkout). Aide à décider
   *  où pousser la pub / où le funnel COD est le plus rentable. */
  byCountry: Array<{ country: string; orders: number; revenue: number; delivered: number }>;
  /**
   * Chiffre par ville (top 15). `city` = valeur normalisée (trim + lower +
   * majuscule initiale par mot). `orders` = nb de commandes toutes statuts,
   * `revenue` = payé, `delivered` = livrées (MogaDelivery). `pct` = part des
   * commandes vs total de la fenêtre (0..100).
   *
   * Une entrée spéciale `city='__unknown__'` regroupe les commandes sans
   * ville renseignée — utile pour détecter un défaut de collecte côté form.
   * Une entrée `city='__others__'` regroupe les villes en dehors du top 15.
   */
  byCity: Array<{
    city: string;
    orders: number;
    revenue: number;
    delivered: number;
    pct: number;
  }>;
}

function pctDelta(curr: number, prev: number): number | null {
  if (prev === 0) return curr === 0 ? 0 : null;
  return ((curr - prev) / prev) * 100;
}

/**
 * Progression du chiffre d'affaires du mois courant vs l'objectif fixé par
 * le seller dans `store.settings.goals.monthlyRevenue`. Utilise `sales`
 * (toutes commandes, tout statut) car en COD, le "payé" arrive après
 * livraison — sinon la jauge sous-évalue la vraie activité du mois.
 * Retourne `undefined` quand aucun objectif n'est défini.
 */
async function computeMonthlyGoal(
  storeObjectId: mongoose.Types.ObjectId,
  timeZone: string,
  target: number,
) {
  if (!target || target <= 0) return undefined;

  const now = new Date();
  const month = monthlyGoalWindow(now, timeZone);
  const agg = await Order.aggregate([
    { $match: { storeId: storeObjectId, createdAt: { $gte: month.from }, paymentStatus: { $nin: ['abandoned', 'failed'] } } },
    { $group: { _id: null, sales: { $sum: '$total' } } },
  ]);
  const current = agg[0]?.sales || 0;

  const daysLeft = Math.max(1, calendarDaysInclusive(month.todayYmd, month.lastYmd));

  return {
    target,
    current,
    progressPct: (current / target) * 100,
    daysLeft,
  };
}

/** Aggregate order stats for a store. Legacy 4-KPI shape kept for old callers. */
export async function getStoreAnalytics(storeId: string): Promise<StoreAnalytics> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const storeObjectId = new mongoose.Types.ObjectId(storeId);

  const [total, thisMonth, store, viewsTotal, viewsMonth] = await Promise.all([
    Order.aggregate([
      { $match: { storeId: storeObjectId, paymentStatus: { $nin: ['abandoned', 'failed'] } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          orderValue: { $sum: '$total' },
        },
      },
    ]),
    Order.aggregate([
      { $match: { storeId: storeObjectId, createdAt: { $gte: startOfMonth }, paymentStatus: { $nin: ['abandoned', 'failed'] } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          orderValue: { $sum: '$total' },
        },
      },
    ]),
    Store.findById(storeObjectId, { 'settings.currency': 1 }).lean(),
    StoreEvent.aggregate<{ _id: 'page_view' | 'product_view'; count: number }>([
      { $match: { storeId: storeObjectId, type: { $in: ['page_view', 'product_view'] } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    StoreEvent.aggregate<{ _id: 'page_view' | 'product_view'; count: number }>([
      { $match: { storeId: storeObjectId, type: { $in: ['page_view', 'product_view'] }, createdAt: { $gte: startOfMonth } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
  ]);

  const countBy = (rows: Array<{ _id: 'page_view' | 'product_view'; count: number }>, type: 'page_view' | 'product_view') =>
    rows.find((r) => r._id === type)?.count ?? 0;

  return {
    totalOrders: total[0]?.count ?? 0,
    totalRevenue: total[0]?.revenue ?? 0,
    totalOrderValue: total[0]?.orderValue ?? 0,
    ordersThisMonth: thisMonth[0]?.count ?? 0,
    revenueThisMonth: thisMonth[0]?.revenue ?? 0,
    orderValueThisMonth: thisMonth[0]?.orderValue ?? 0,
    conversionRate: undefined,
    storeViews: undefined,
    currency: (store as { settings?: { currency?: string } } | null)?.settings?.currency,
    pageViews: countBy(viewsTotal, 'page_view'),
    pageViewsThisMonth: countBy(viewsMonth, 'page_view'),
    productViews: countBy(viewsTotal, 'product_view'),
    productViewsThisMonth: countBy(viewsMonth, 'product_view'),
  };
}

/** Full analytics payload powering the new dashboard. */
export async function getStoreAnalyticsRich(
  storeId: string,
  range: RangeKey = '30d',
  custom?: CustomRange
): Promise<StoreAnalyticsRich> {
  const storeObjectId = new mongoose.Types.ObjectId(storeId);
  const storeDoc = await Store.findById(storeObjectId).select('storeType settings.currency settings.timezone goals').lean();
  const timeZone = resolveStoreTimeZone(storeDoc?.settings?.timezone);
  const storeCurrency: string = storeDoc?.settings?.currency || 'USD';

  let w: RangeWindow;
  if (range === 'all') {
    // « Tous les temps » : de la 1re commande de la boutique à aujourd'hui,
    // borné sur le calendrier de la boutique (pas UTC process).
    const firstOrder = await Order.findOne({ storeId: storeObjectId })
      .sort({ createdAt: 1 })
      .select('createdAt')
      .lean();
    const now = new Date();
    const fromYmd = firstOrder?.createdAt
      ? utcToZonedYmd(new Date(firstOrder.createdAt), timeZone)
      : utcToZonedYmd(now, timeZone);
    w = resolveRange('custom', now, { from: fromYmd, to: utcToZonedYmd(now, timeZone) }, timeZone);
  } else {
    w = resolveRange(range, new Date(), range === 'custom' ? custom : undefined, timeZone);
  }

  // A buyer who opens Wave / Orange Money and then cancels, or whose
  // payment is refused (no balance), is not a sale. `abandoned` (left the
  // page) and `failed` (gateway refused) stay out of every seller KPI and
  // out of "commandes récentes". They are counted once as unpaidCheckouts.
  const baseMatch = { storeId: storeObjectId, paymentStatus: { $nin: ['abandoned', 'failed'] } };
  const inWindow = { ...baseMatch, createdAt: { $gte: w.from, $lte: w.to } };
  const inPrev = { ...baseMatch, createdAt: { $gte: w.prevFrom, $lte: w.prevTo } };
  const dateBucket = w.bucket === 'day'
    ? { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: timeZone } }
    : { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: timeZone } };

  const [
    totals,
    windowAgg,
    prevAgg,
    pendingNow,
    seriesRaw,
    prevSeriesRaw,
    topProductsRaw,
    paymentBreakdownRaw,
    recentRaw,
    windowViews,
    prevViews,
    deviceAgg,
    trafficSourcesRaw,
    hourlySalesRaw,
    cancelReasonsRaw,
    byCountryRaw,
    byCityRaw,
    unpaidCheckouts,
    toConfirm,
    toShip,
    topViewedRaw,
  ] = await Promise.all([
    // All-time totals (any status).
    Order.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          sales: { $sum: '$total' },
          customers: { $addToSet: '$email' },
          currency: { $first: '$currency' },
        },
      },
      { $project: { orders: 1, revenue: 1, sales: 1, customers: { $size: '$customers' }, currency: 1 } },
    ]),
    // Window aggregate — split by paymentStatus to derive every KPI in one pass.
    Order.aggregate([
      { $match: inWindow },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
          refunded: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'refunded'] }, 1, 0] } },
          fulfilled: { $sum: { $cond: [{ $eq: ['$fulfillmentStatus', 'fulfilled'] }, 1, 0] } },
          codConfirmed: { $sum: { $cond: [{ $eq: ['$confirmationStatus', 'confirmed'] }, 1, 0] } },
          codDelivered: { $sum: { $cond: [{ $and: [{ $eq: ['$confirmationStatus', 'confirmed'] }, { $eq: ['$fulfillmentStatus', 'fulfilled'] }] }, 1, 0] } },
          // Funnel COD enrichi : chaque étape mesurée indépendamment sur le
          // total créé (pas cumulatif dans l'aggr — le calcul de conversion
          // se fait côté client pour rester flexible).
          contacted: { $sum: { $cond: [{ $and: [{ $ne: ['$confirmationStatus', 'pending'] }, { $ne: ['$confirmationStatus', null] }] }, 1, 0] } },
          dispatched: { $sum: { $cond: [{ $ifNull: ['$delivery.externalId', false] }, 1, 0] } },
          delivered: { $sum: { $cond: [{ $eq: ['$delivery.externalStatus', 'delivered'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          sales: { $sum: '$total' },
          uniqueCustomers: { $addToSet: '$email' },
        },
      },
      { $project: { orders: 1, paid: 1, refunded: 1, fulfilled: 1, codConfirmed: 1, codDelivered: 1, contacted: 1, dispatched: 1, delivered: 1, revenue: 1, sales: 1, uniqueCustomers: { $size: '$uniqueCustomers' } } },
    ]),
    // Previous-window aggregate for delta comparison.
    Order.aggregate([
      { $match: inPrev },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
          refunded: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'refunded'] }, 1, 0] } },
          fulfilled: { $sum: { $cond: [{ $eq: ['$fulfillmentStatus', 'fulfilled'] }, 1, 0] } },
          codConfirmed: { $sum: { $cond: [{ $eq: ['$confirmationStatus', 'confirmed'] }, 1, 0] } },
          codDelivered: { $sum: { $cond: [{ $and: [{ $eq: ['$confirmationStatus', 'confirmed'] }, { $eq: ['$fulfillmentStatus', 'fulfilled'] }] }, 1, 0] } },
          // Funnel COD enrichi : chaque étape mesurée indépendamment sur le
          // total créé (pas cumulatif dans l'aggr — le calcul de conversion
          // se fait côté client pour rester flexible).
          contacted: { $sum: { $cond: [{ $and: [{ $ne: ['$confirmationStatus', 'pending'] }, { $ne: ['$confirmationStatus', null] }] }, 1, 0] } },
          dispatched: { $sum: { $cond: [{ $ifNull: ['$delivery.externalId', false] }, 1, 0] } },
          delivered: { $sum: { $cond: [{ $eq: ['$delivery.externalStatus', 'delivered'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          sales: { $sum: '$total' },
          uniqueCustomers: { $addToSet: '$email' },
        },
      },
      { $project: { orders: 1, paid: 1, refunded: 1, fulfilled: 1, codConfirmed: 1, codDelivered: 1, contacted: 1, dispatched: 1, delivered: 1, revenue: 1, sales: 1, uniqueCustomers: { $size: '$uniqueCustomers' } } },
    ]),
    // Pending-payment count is a snapshot, not a window aggregate.
    Order.countDocuments({ ...baseMatch, paymentStatus: 'pending' }),
    // Timeseries — bucketed by day or month depending on range.
    Order.aggregate([
      { $match: inWindow },
      {
        $group: {
          _id: dateBucket,
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
          // `revenue` = encaissé (payé). `sales` = valeur de TOUTES les commandes
          // (tout statut) — c'est la courbe utile en COD, alignée sur le KPI.
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          sales: { $sum: '$total' },
        },
      },
    ]),
    // Timeseries de la période précédente — sert à afficher une courbe pointillée
    // en overlay (style Shopify). Même bucketing pour aligner index-à-index côté client.
    Order.aggregate([
      { $match: inPrev },
      {
        $group: {
          _id: dateBucket,
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          sales: { $sum: '$total' },
        },
      },
    ]),
    // Top products — all orders in the window (COD pending counts as a sale).
    Order.aggregate([
      { $match: inWindow },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          name: { $first: '$items.name' },
          unitsSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.total' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]),
    // Payment-provider mix (paid orders only).
    Order.aggregate([
      { $match: { ...inWindow, paymentStatus: 'paid' } },
      {
        $group: {
          _id: { $ifNull: ['$paymentProvider', '$paymentMethod'] },
          orders: { $sum: 1 },
          revenue: { $sum: '$total' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    // Recent real orders in the selected window. Failed/abandoned checkouts
    // are excluded by baseMatch so a burst of unpaid attempts cannot push
    // actual sales out of this list.
    Order.find(inWindow)
      .sort({ createdAt: -1 })
      .limit(8)
      .select('orderNumber email customerName total currency paymentStatus fulfillmentStatus createdAt')
      .lean(),
    // Storefront page-view + product-view counts for the current window.
    StoreEvent.aggregate<{ _id: 'page_view' | 'product_view'; count: number }>([
      { $match: { storeId: storeObjectId, type: { $in: ['page_view', 'product_view'] }, createdAt: { $gte: w.from, $lte: w.to } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    // …and for the previous window, so the KPI cards can show a delta.
    StoreEvent.aggregate<{ _id: 'page_view' | 'product_view'; count: number }>([
      { $match: { storeId: storeObjectId, type: { $in: ['page_view', 'product_view'] }, createdAt: { $gte: w.prevFrom, $lte: w.prevTo } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    // Visiteurs distincts par appareil sur la fenêtre : on déduplique par
    // session, puis on compte les sessions par device.
    StoreEvent.aggregate<{ _id: string | null; visitors: number }>([
      { $match: { storeId: storeObjectId, createdAt: { $gte: w.from, $lte: w.to } } },
      { $group: { _id: { device: '$device', session: '$sessionId' } } },
      { $group: { _id: '$_id.device', visitors: { $sum: 1 } } },
    ]),
    // Sources de trafic sur la fenêtre : sessions distinctes par source
    // classée. On prend la 1re source vue par session (min createdAt) pour
    // ne pas double-compter — quelqu'un qui vient de Facebook puis re-visite
    // en direct compte comme Facebook.
    StoreEvent.aggregate<{ _id: string | null; visitors: number }>([
      { $match: { storeId: storeObjectId, createdAt: { $gte: w.from, $lte: w.to } } },
      { $sort: { createdAt: 1 } },
      { $group: { _id: '$sessionId', source: { $first: '$source' } } },
      { $group: { _id: '$source', visitors: { $sum: 1 } } },
      { $sort: { visitors: -1 } },
    ]),
    // Ventes par heure du jour (0..23) dans la timezone boutique.
    Order.aggregate<{ _id: number; orders: number; sales: number }>([
      { $match: inWindow },
      {
        $group: {
          _id: { $hour: { date: '$createdAt', timezone: timeZone } },
          orders: { $sum: 1 },
          sales: { $sum: '$total' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    // Top motifs de refus/annulation — les 5 codes structurés les plus
    // fréquents parmi les commandes cancelled de la fenêtre. Ignore les
    // orders sans code (backward-compat, avant l'ajout du dropdown).
    Order.aggregate<{ _id: string; count: number }>([
      { $match: { ...inWindow, fulfillmentStatus: 'cancelled', cancelReasonCode: { $exists: true, $ne: null } } },
      { $group: { _id: '$cancelReasonCode', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
    // Chiffre par pays (marketCountry snapshot). Utile pour multi-marché
    // MogaDelivery — savoir où le funnel COD convertit le mieux. On garde
    // le compteur des livrées séparément pour dériver un taux de succès.
    Order.aggregate<{ _id: string | null; orders: number; revenue: number; delivered: number }>([
      { $match: inWindow },
      {
        $group: {
          _id: { $ifNull: ['$marketCountry', '$shippingAddress.country'] },
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          delivered: { $sum: { $cond: [{ $eq: ['$delivery.externalStatus', 'delivered'] }, 1, 0] } },
        },
      },
      { $sort: { orders: -1 } },
      { $limit: 10 },
    ]),
    // Chiffre par ville — normalisation en amont (trim + lower) pour fusionner
    // "Dakar", " Dakar", "DAKAR". Le rendu affichable (Title Case) se fait
    // côté front pour rester simple ici. Pas de $limit ici : le regroupement
    // top15 + "autres" est fait en JS après pour préserver la somme totale.
    Order.aggregate<{ _id: string | null; orders: number; revenue: number; delivered: number }>([
      { $match: inWindow },
      {
        $group: {
          _id: {
            $let: {
              vars: { c: { $ifNull: ['$shippingAddress.city', ''] } },
              in: {
                $cond: [
                  { $eq: [{ $trim: { input: '$$c' } }, ''] },
                  null,
                  { $toLower: { $trim: { input: '$$c' } } },
                ],
              },
            },
          },
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
          delivered: { $sum: { $cond: [{ $eq: ['$delivery.externalStatus', 'delivered'] }, 1, 0] } },
        },
      },
      { $sort: { orders: -1 } },
    ]),
    Order.countDocuments({
      storeId: storeObjectId,
      createdAt: { $gte: w.from, $lte: w.to },
      paymentStatus: { $in: ['failed', 'abandoned'] },
    }),
    Order.countDocuments({
      storeId: storeObjectId,
      paymentStatus: { $nin: ['abandoned', 'failed'] },
      fulfillmentStatus: { $nin: ['cancelled', 'fulfilled'] },
      $or: [
        { confirmationStatus: 'pending' },
        { confirmationStatus: { $exists: false } },
        { confirmationStatus: null },
      ],
    }),
    Order.countDocuments({
      storeId: storeObjectId,
      paymentStatus: { $nin: ['abandoned', 'failed'] },
      fulfillmentStatus: { $nin: ['cancelled', 'fulfilled'] },
      confirmationStatus: 'confirmed',
    }),
    // Fiches les plus ouvertes sur la fenêtre. On en prend 8 pour pouvoir
    // écarter les produits supprimés et n'en garder que 3.
    StoreEvent.aggregate<{ _id: mongoose.Types.ObjectId; views: number }>([
      {
        $match: {
          storeId: storeObjectId,
          type: 'product_view',
          productId: { $ne: null },
          createdAt: { $gte: w.from, $lte: w.to },
        },
      },
      { $group: { _id: '$productId', views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 8 },
    ]),
  ]);

  const t = totals[0] || { orders: 0, revenue: 0, sales: 0, customers: 0, currency: storeCurrency };
  const a = windowAgg[0] || { orders: 0, paid: 0, refunded: 0, fulfilled: 0, codConfirmed: 0, codDelivered: 0, revenue: 0, sales: 0, uniqueCustomers: 0 };
  const p = prevAgg[0] || { orders: 0, paid: 0, refunded: 0, fulfilled: 0, codConfirmed: 0, codDelivered: 0, revenue: 0, sales: 0, uniqueCustomers: 0 };
  // Always trust the store settings — order currency may be stale if the
  // seller changed their store currency after past orders were placed.
  const currency: string = storeCurrency;

  const timeseries = fillTimeseries(
    w.from,
    w.to,
    w.bucket,
    timeZone,
    seriesRaw as Array<{ _id: string; orders: number; paid: number; revenue: number; sales: number }>,
  );
  const previousTimeseries = fillTimeseries(
    w.prevFrom,
    w.prevTo,
    w.bucket,
    timeZone,
    prevSeriesRaw as Array<{ _id: string; orders: number; paid: number; revenue: number; sales: number }>,
  );

  // Resolve product images for top products.
  const topIds = (topProductsRaw as Array<{ _id: mongoose.Types.ObjectId; name: string; unitsSold: number; revenue: number }>).map((r) => r._id);
  const productImages = topIds.length
    ? await Product.find({ _id: { $in: topIds } }).select('images').lean()
    : [];
  const imgById = new Map(productImages.map((p) => [p._id.toString(), p.images?.[0]]));
  const topProducts = (topProductsRaw as Array<{ _id: mongoose.Types.ObjectId; name: string; unitsSold: number; revenue: number }>).map((r) => ({
    productId: r._id.toString(),
    name: r.name,
    image: imgById.get(r._id.toString()),
    unitsSold: r.unitsSold,
    revenue: r.revenue,
  }));

  const topViewed = await resolveTopViewed(
    inWindow,
    topViewedRaw as Array<{ _id: mongoose.Types.ObjectId; views: number }>,
  );

  const sumByType = (rows: Array<{ _id: 'page_view' | 'product_view'; count: number }>) => {
    let pv = 0, pr = 0;
    for (const r of rows) {
      if (r._id === 'page_view') pv = r.count;
      else if (r._id === 'product_view') pr = r.count;
    }
    return { pageViews: pv, productViews: pr };
  };
  const curViews = sumByType(windowViews);
  const prvViews = sumByType(prevViews);

  // Visiteurs par appareil (sessions distinctes). device null/absent → unknown.
  const devices = { mobile: 0, desktop: 0, unknown: 0 };
  for (const row of deviceAgg as Array<{ _id: string | null; visitors: number }>) {
    if (row._id === 'mobile') devices.mobile = row.visitors;
    else if (row._id === 'desktop') devices.desktop = row.visitors;
    else devices.unknown += row.visitors;
  }

  // Sources de trafic — regroupe les null/absents dans 'unknown' pour rester
  // lisible (les vieux events avant la feature n'ont pas de source).
  const trafficSources: Array<{ source: string; visitors: number }> = [];
  let unknownVisitors = 0;
  for (const row of trafficSourcesRaw as Array<{ _id: string | null; visitors: number }>) {
    if (!row._id) unknownVisitors += row.visitors;
    else trafficSources.push({ source: row._id, visitors: row.visitors });
  }
  if (unknownVisitors > 0) trafficSources.push({ source: 'unknown', visitors: unknownVisitors });

  // Ventes par heure — dense 0..23 pour que le graphe garde sa forme même
  // sans commande sur certains créneaux.
  const hourlyMap = new Map<number, { orders: number; sales: number }>();
  for (let h = 0; h < 24; h++) hourlyMap.set(h, { orders: 0, sales: 0 });
  for (const row of hourlySalesRaw as Array<{ _id: number; orders: number; sales: number }>) {
    hourlyMap.set(row._id, { orders: row.orders, sales: row.sales });
  }
  const hourlySales = Array.from(hourlyMap.entries()).map(([hour, v]) => ({ hour, ...v }));

  const refundRate = a.paid === 0 ? 0 : (a.refunded / Math.max(a.paid + a.refunded, 1)) * 100;
  const prevRefundRate = p.paid === 0 ? 0 : (p.refunded / Math.max(p.paid + p.refunded, 1)) * 100;
  const fulfillmentRate = a.paid === 0 ? 0 : (a.fulfilled / a.paid) * 100;
  const prevFulfillmentRate = p.paid === 0 ? 0 : (p.fulfilled / p.paid) * 100;
  // COD funnel : appelée & confirmée / créée ; livrée / confirmée.
  const codConfirmationRate = a.orders === 0 ? 0 : (a.codConfirmed / a.orders) * 100;
  const prevCodConfirmationRate = p.orders === 0 ? 0 : (p.codConfirmed / p.orders) * 100;
  const codDeliveryRate = a.codConfirmed === 0 ? 0 : (a.codDelivered / a.codConfirmed) * 100;
  const prevCodDeliveryRate = p.codConfirmed === 0 ? 0 : (p.codDelivered / p.codConfirmed) * 100;
  const aov = a.orders === 0 ? 0 : a.sales / a.orders;
  const prevAov = p.orders === 0 ? 0 : p.sales / p.orders;
  // Taux de conversion visites → commandes (1ʳᵉ marche du tunnel). On garde
  // pageViews comme dénominateur, cohérent avec le KPI "Visiteurs" et le
  // FunnelStrip déjà affichés côté front.
  const conversionRate = curViews.pageViews === 0 ? 0 : (a.orders / curViews.pageViews) * 100;
  const prevConversionRate = prvViews.pageViews === 0 ? 0 : (p.orders / prvViews.pageViews) * 100;

  const usd = await digitalRevenueUsd({
    storeType: storeDoc?.storeType,
    currency: storeCurrency,
    sales: a.sales,
    revenue: a.revenue,
    averageOrderValue: aov,
    totalSales: t.sales,
    totalRevenue: t.revenue,
  });

  return {
    range,
    currency,
    ...(usd ? { usd } : {}),
    window: { from: w.from.toISOString(), to: w.to.toISOString(), timezone: timeZone, fromYmd: w.fromYmd, toYmd: w.toYmd },
    kpis: {
      // Sum of `total` across ALL orders in the window, regardless of paymentStatus.
      // Most useful for COD-heavy markets where revenue (paid-only) lags.
      sales: { value: a.sales, previous: p.sales, deltaPct: pctDelta(a.sales, p.sales) },
      revenue: { value: a.revenue, previous: p.revenue, deltaPct: pctDelta(a.revenue, p.revenue) },
      orders: { value: a.orders, previous: p.orders, deltaPct: pctDelta(a.orders, p.orders) },
      paidOrders: { value: a.paid, previous: p.paid, deltaPct: pctDelta(a.paid, p.paid) },
      averageOrderValue: { value: aov, previous: prevAov, deltaPct: pctDelta(aov, prevAov) },
      refundRate: { value: refundRate, previous: prevRefundRate, deltaPct: pctDelta(refundRate, prevRefundRate) },
      fulfillmentRate: { value: fulfillmentRate, previous: prevFulfillmentRate, deltaPct: pctDelta(fulfillmentRate, prevFulfillmentRate) },
      uniqueCustomers: { value: a.uniqueCustomers, previous: p.uniqueCustomers, deltaPct: pctDelta(a.uniqueCustomers, p.uniqueCustomers) },
      pendingOrders: { value: pendingNow },
      pageViews: { value: curViews.pageViews, previous: prvViews.pageViews, deltaPct: pctDelta(curViews.pageViews, prvViews.pageViews) },
      productViews: { value: curViews.productViews, previous: prvViews.productViews, deltaPct: pctDelta(curViews.productViews, prvViews.productViews) },
      conversionRate: { value: conversionRate, previous: prevConversionRate, deltaPct: pctDelta(conversionRate, prevConversionRate) },
      codConfirmationRate: { value: codConfirmationRate, previous: prevCodConfirmationRate, deltaPct: pctDelta(codConfirmationRate, prevCodConfirmationRate) },
      codDeliveryRate: { value: codDeliveryRate, previous: prevCodDeliveryRate, deltaPct: pctDelta(codDeliveryRate, prevCodDeliveryRate) },
    },
    queue: { toConfirm, toShip },
    totals: { totalRevenue: t.revenue, totalSales: t.sales, totalOrders: t.orders, totalCustomers: t.customers },
    monthlyGoal: await computeMonthlyGoal(storeObjectId, timeZone, storeDoc?.goals?.monthlyRevenue || 0),
    timeseries,
    previousTimeseries,
    topProducts,
    topViewed,
    paymentBreakdown: (paymentBreakdownRaw as Array<{ _id: string; orders: number; revenue: number }>).map((r) => ({
      provider: r._id || 'unknown',
      orders: r.orders,
      revenue: r.revenue,
    })),
    devices,
    trafficSources,
    hourlySales,
    funnel: {
      created: a.orders,
      contacted: a.contacted || 0,
      confirmed: a.codConfirmed || 0,
      dispatched: a.dispatched || 0,
      delivered: a.delivered || 0,
      paid: a.paid,
      fulfilled: a.fulfilled,
      refunded: a.refunded,
    },
    unpaidCheckouts,
    recentOrders: (recentRaw as Array<{
      _id: mongoose.Types.ObjectId; orderNumber: string; email: string; customerName?: string;
      total: number; currency: string; paymentStatus: string; fulfillmentStatus: string; createdAt: Date;
    }>).map((o) => ({
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      customer: o.customerName || o.email,
      email: o.email,
      total: o.total,
      currency: o.currency,
      paymentStatus: o.paymentStatus,
      fulfillmentStatus: o.fulfillmentStatus,
      createdAt: o.createdAt.toISOString(),
    })),
    cancelReasons: (cancelReasonsRaw as Array<{ _id: string; count: number }>).map((r) => ({
      code: r._id,
      count: r.count,
    })),
    byCountry: (byCountryRaw as Array<{ _id: string | null; orders: number; revenue: number; delivered: number }>).map((r) => ({
      country: r._id || 'unknown',
      orders: r.orders,
      revenue: r.revenue,
      delivered: r.delivered,
    })),
    byCity: buildByCity(byCityRaw as Array<{ _id: string | null; orders: number; revenue: number; delivered: number }>, a.orders),
  };
}

/**
 * Prend l'agrégat brut `byCityRaw` (déjà trié desc par orders, city normalisée
 * en lowercase) et produit :
 *   - top 15 villes ré-affichées en Title Case
 *   - une ligne '__others__' cumulant les villes au-delà (si > 0)
 *   - une ligne '__unknown__' pour les commandes sans city (si > 0)
 *   - `pct` = % des commandes vs total de la fenêtre (0..100), 1 décimale
 *
 * Séparer __unknown__ de __others__ : les vides signalent un DÉFAUT de collecte
 * (form COD mal rempli), pas juste des villes rares — le vendeur doit pouvoir
 * les repérer distinctement.
 */
function buildByCity(
  raw: Array<{ _id: string | null; orders: number; revenue: number; delivered: number }>,
  totalOrders: number,
): StoreAnalyticsRich['byCity'] {
  const TOP = 15;
  const known = raw.filter((r) => r._id != null);
  const unknown = raw.find((r) => r._id == null);
  const top = known.slice(0, TOP);
  const rest = known.slice(TOP);

  const pctOf = (n: number) => (totalOrders === 0 ? 0 : Math.round((n / totalOrders) * 1000) / 10);

  const rows: StoreAnalyticsRich['byCity'] = top.map((r) => ({
    city: titleCaseCity(r._id as string),
    orders: r.orders,
    revenue: r.revenue,
    delivered: r.delivered,
    pct: pctOf(r.orders),
  }));

  if (rest.length > 0) {
    const acc = rest.reduce(
      (a, r) => ({ orders: a.orders + r.orders, revenue: a.revenue + r.revenue, delivered: a.delivered + r.delivered }),
      { orders: 0, revenue: 0, delivered: 0 },
    );
    rows.push({ city: '__others__', orders: acc.orders, revenue: acc.revenue, delivered: acc.delivered, pct: pctOf(acc.orders) });
  }
  if (unknown && unknown.orders > 0) {
    rows.push({ city: '__unknown__', orders: unknown.orders, revenue: unknown.revenue, delivered: unknown.delivered, pct: pctOf(unknown.orders) });
  }
  return rows;
}

/**
 * Convertit un montant boutique en USD avec les taux plateforme
 * (unités locales pour 1 USD). Renvoie null si la boutique n'est pas
 * digitale, si elle est déjà en dollar, ou si le taux manque.
 */
/** Garde les 3 produits encore en catalogue et compte les commandes qui les contiennent. */
async function resolveTopViewed(
  orderMatch: Record<string, unknown>,
  raw: Array<{ _id: mongoose.Types.ObjectId; views: number }>,
): Promise<StoreAnalyticsRich['topViewed']> {
  if (raw.length === 0) return [];
  const docs = await Product.find({ _id: { $in: raw.map((r) => r._id) } }).select('name images').lean();
  const byId = new Map(docs.map((p) => [p._id.toString(), p]));
  const kept = raw.filter((r) => byId.has(r._id.toString())).slice(0, 3);
  if (kept.length === 0) return [];
  const ids = kept.map((r) => r._id);
  const orderCounts = await Order.aggregate<{ _id: mongoose.Types.ObjectId; orders: number }>([
    { $match: { ...orderMatch, 'items.productId': { $in: ids } } },
    { $unwind: '$items' },
    { $match: { 'items.productId': { $in: ids } } },
    { $group: { _id: { order: '$_id', product: '$items.productId' } } },
    { $group: { _id: '$_id.product', orders: { $sum: 1 } } },
  ]);
  const ordersById = new Map(orderCounts.map((r) => [String(r._id), r.orders]));
  return kept.map((r) => {
    const doc = byId.get(r._id.toString())!;
    const orders = ordersById.get(r._id.toString()) || 0;
    return {
      productId: r._id.toString(),
      name: doc.name,
      image: doc.images?.[0],
      views: r.views,
      orders,
      conversionRate: r.views === 0 ? 0 : Math.round((orders / r.views) * 1000) / 10,
    };
  });
}

async function digitalRevenueUsd(input: {
  storeType?: string;
  currency: string;
  sales: number;
  revenue: number;
  averageOrderValue: number;
  totalSales: number;
  totalRevenue: number;
}): Promise<StoreAnalyticsRich['usd']> {
  if (input.storeType !== 'digital') return undefined;
  const code = input.currency.toUpperCase();
  if (code === 'USD') return undefined;
  const settings = await getSettings();
  const rates: Record<string, number> = {
    ...DEFAULT_AI_PRICING.rates,
    ...(settings.aiPricing?.rates || {}),
  };
  const convert = (amount: number): number | null => {
    const rate = Number(rates[code]);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    return Math.round((amount / rate) * 100) / 100;
  };
  const sales = convert(input.sales);
  const revenue = convert(input.revenue);
  const averageOrderValue = convert(input.averageOrderValue);
  const totalSales = convert(input.totalSales);
  const totalRevenue = convert(input.totalRevenue);
  if (sales == null || revenue == null || averageOrderValue == null || totalSales == null || totalRevenue == null) {
    return undefined;
  }
  return { sales, revenue, averageOrderValue, totalSales, totalRevenue };
}

/** "casablanca" / "casa- blanca" → "Casablanca" / "Casa- Blanca". */
function titleCaseCity(raw: string): string {
  return raw
    .split(/(\s+|-)/)
    .map((part) => (/^\s+$|^-$/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join('');
}
