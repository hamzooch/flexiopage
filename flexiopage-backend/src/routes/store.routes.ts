import { Router } from 'express';
import * as storeController from '../controllers/store.controller';
import * as productController from '../controllers/product.controller';
import * as pageController from '../controllers/page.controller';
import * as orderController from '../controllers/order.controller';
import * as mediaController from '../controllers/media.controller';
import * as customerController from '../controllers/customer.controller';
import * as collectionController from '../controllers/collection.controller';
import * as couponController from '../controllers/coupon.controller';
import * as subscriberController from '../controllers/subscriber.controller';
import * as reviewController from '../controllers/review.controller';
import * as abandonedCartController from '../controllers/abandoned-cart.controller';
import * as workflowController from '../controllers/workflow.controller';
import * as supplierController from '../controllers/supplier.controller';
import * as marketplaceVendorController from '../controllers/marketplace-vendor.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireStoreAccess } from '../middleware/storeAccess';
import { sanitizeMiddleware } from '../middleware/validate';
import { aiGenerationLimiter } from '../middleware/rateLimiter';

const router = Router();

router.use(authMiddleware);
router.use(sanitizeMiddleware);

router.post('/', storeController.createStore);
router.get('/', storeController.listStores);

router.use('/:storeId', requireStoreAccess);

router.get('/:storeId', storeController.getStore);
router.patch('/:storeId', storeController.updateStore);
// Snapshot des modifs en cours dans l'éditeur — lues par l'iframe d'aperçu
// (?preview=1). Ne touche pas au live tant qu'updateStore n'est pas appelé.
router.patch('/:storeId/preview-draft', storeController.savePreviewDraft);
router.delete('/:storeId/preview-draft', storeController.discardPreviewDraft);
router.get('/:storeId/analytics', storeController.getStoreAnalyticsController);
router.get('/:storeId/analytics/rich', storeController.getStoreAnalyticsRichController);
router.get('/:storeId/tracking', storeController.getStoreTrackingController);
router.get('/:storeId/visitors/live', storeController.getLiveVisitorsController);
router.get('/:storeId/visitors/live-globe', storeController.getLiveGlobeController);

// Custom domain
router.get('/:storeId/domain-target', storeController.getDomainTargetController);
router.post('/:storeId/verify-domain', storeController.verifyDomainController);
router.post('/:storeId/check-domain', storeController.previewDomainController);

// Integrations
router.post('/:storeId/integrations/sheets/test', storeController.testSheetsController);

// Nested resources
router.get('/:storeId/products', productController.listProducts);
router.post('/:storeId/products', productController.createProduct);
router.post('/:storeId/products/generate-description', productController.generateProductDescription);
router.post('/:storeId/products/import-preview', productController.importProductPreview);
router.post('/:storeId/products/import', productController.importCreateProduct);
router.get('/:storeId/products/:productId', productController.getProduct);
router.patch('/:storeId/products/:productId', productController.updateProduct);
router.delete('/:storeId/products/:productId', productController.deleteProduct);
router.get('/:storeId/products/:productId/ab-stats', storeController.getProductAbStatsController);

// Marketplace — acquisition d'un produit du catalogue admin dans cette
// boutique. Aucun débit wallet ici : la dette wholesale est prélevée à la
// 1re vente (voir seller-earnings.service).
router.get('/:storeId/marketplace/acquisitions', marketplaceVendorController.listAcquisitions);
router.post('/:storeId/marketplace/acquire', marketplaceVendorController.acquire);

// Suppliers (fournisseurs) — gestion sourcing pour le module stock.
router.get('/:storeId/suppliers', supplierController.listSuppliers);
router.post('/:storeId/suppliers', supplierController.createSupplier);
router.get('/:storeId/suppliers/:supplierId', supplierController.getSupplier);
router.patch('/:storeId/suppliers/:supplierId', supplierController.updateSupplier);
router.post('/:storeId/suppliers/:supplierId/archive', supplierController.archiveSupplier);
router.post('/:storeId/suppliers/:supplierId/restore', supplierController.restoreSupplier);

router.get('/:storeId/pages', pageController.listPages);
router.get('/:storeId/pages/templates/list', pageController.getTemplates);
router.post('/:storeId/pages/generate-ai', pageController.generateAiPage);
router.post('/:storeId/pages/generate-from-product', pageController.generateFromProduct);
router.post('/:storeId/pages/generate-from-product/async', pageController.generateFromProductAsync);
router.post('/:storeId/pages/generate-from-image', pageController.generateFromImage);
router.post('/:storeId/pages/generate-from-image/async', pageController.generateFromImageAsync);
// URL → landing : scrape (AliExpress/Alibaba/Amazon) + create product + run
// standard landing pipeline. Async car ça enchaîne scraping + import images
// + génération LLM + génération d'images (typiquement 30-90s).
router.post('/:storeId/pages/generate-from-url/async', pageController.generateFromUrlAsync);
// aiGenerationLimiter : 1 req / 3s / (userId, kind) — anti double-clic.
// Chaque génération coûte plusieurs tokens ; sans ce middleware un
// double-clic accidentel ou un retry navigateur pouvait facturer 2×.
router.post('/:storeId/pages/generate-poster', aiGenerationLimiter, pageController.generatePosterPage);
router.post('/:storeId/pages/generate-landing-image', aiGenerationLimiter, pageController.generateLandingImagePage);
router.post('/:storeId/pages/generate-video', aiGenerationLimiter, pageController.generateVideoPage);
// UGC vidéo avec personnage (talking-head Hedra OU lifestyle Kling) —
// même rate-limit, tarif majoré selon le mode choisi côté controller.
router.post('/:storeId/pages/generate-ugc-video', aiGenerationLimiter, pageController.generateUgcVideoPage);
// Suggestions de prompts IA — gratuit (0 token), retourne 3 propositions
// courtes basées sur le produit. Consommé par les 3 tabs du Studio pour
// débloquer les vendeurs qui bloquent devant la textarea vide.
router.post('/:storeId/ai/suggest-prompt', pageController.suggestPrompt);
// Scrape l'image principale d'une page web (og:image + fallbacks) —
// utilisé par le Studio Vidéo pour animer une image issue d'un lien produit.
router.post('/:storeId/ai/scrape-image', pageController.scrapeImageForVideo);
// Historique Studio AI — dernières N générations (poster/landing/video)
router.get('/:storeId/ai-generations', pageController.listAiGenerations);
router.post('/:storeId/pages/from-template', pageController.getSectionsFromTemplateId);
router.post('/:storeId/pages', pageController.createPage);
router.get('/:storeId/pages/:pageId', pageController.getPage);
router.patch('/:storeId/pages/:pageId', pageController.updatePage);
router.delete('/:storeId/pages/:pageId', pageController.deletePage);

router.get('/:storeId/orders', orderController.listOrders);
router.get('/:storeId/orders/export', orderController.exportOrders);
// Doit être défini AVANT /orders/:orderId pour ne pas être capté par le param.
router.get('/:storeId/orders/todo', orderController.listOrdersTodo);
router.get('/:storeId/orders/new-count', orderController.countNewOrders);
router.post('/:storeId/orders', orderController.createOrder);
router.get('/:storeId/orders/:orderId', orderController.getOrder);
router.patch('/:storeId/orders/:orderId/payment', orderController.updateOrderPaymentStatus);
router.patch('/:storeId/orders/:orderId/fulfillment', orderController.updateOrderFulfillment);
router.post('/:storeId/orders/:orderId/dispatch', orderController.dispatchOrderToCourier);
router.get('/:storeId/delivery/status', storeController.getDeliveryStatusController);
router.post('/:storeId/delivery/connect-mogadelivery', storeController.connectMogaDeliveryController);
router.post('/:storeId/delivery/connection', storeController.setMogaDeliveryConnectionController);
router.patch('/:storeId/orders/:orderId/manual-status', orderController.manualStatusOverride);
router.patch('/:storeId/orders/:orderId/confirmation', orderController.updateConfirmationStatus);

router.post('/:storeId/media', mediaController.uploadSingle, mediaController.uploadMedia);
router.get('/:storeId/media', mediaController.listMedia);

router.get('/:storeId/customers', customerController.listCustomers);
// Fiabilité client (score de retours) — aide l'agent de confirmation COD.
router.get('/:storeId/customers/reliability', customerController.getReliability);
router.post('/:storeId/customers/reliability/batch', customerController.getReliabilityBatch);

// Collections (groups of products with their own storefront page).
router.get('/:storeId/collections', collectionController.listCollections);
router.post('/:storeId/collections', collectionController.createCollection);
router.get('/:storeId/collections/:collectionId', collectionController.getCollection);
router.patch('/:storeId/collections/:collectionId', collectionController.updateCollection);
router.delete('/:storeId/collections/:collectionId', collectionController.deleteCollection);
// Appartenance produit → collections manuelles (utilisé par l'éditeur produit)
router.get('/:storeId/products/:productId/collections', collectionController.getProductCollections);
router.post('/:storeId/products/:productId/collections', collectionController.setProductCollections);

// Coupons (promotional codes typed in the COD form).
router.get('/:storeId/coupons', couponController.listCoupons);
router.post('/:storeId/coupons', couponController.createCoupon);
router.get('/:storeId/coupons/:couponId', couponController.getCoupon);
router.patch('/:storeId/coupons/:couponId', couponController.updateCoupon);
router.delete('/:storeId/coupons/:couponId', couponController.deleteCoupon);

// Newsletter subscribers (welcome popup + manual list management).
// CSV export is placed before the /:subscriberId DELETE so the literal
// "export.csv" path doesn't get caught by the param matcher.
router.get('/:storeId/subscribers', subscriberController.listSubscribers);
router.get('/:storeId/subscribers/export.csv', subscriberController.exportSubscribersCsv);
router.delete('/:storeId/subscribers/:subscriberId', subscriberController.deleteSubscriber);

// Reviews (product reviews moderated by the seller).
router.get('/:storeId/reviews', reviewController.listReviews);
router.patch('/:storeId/reviews/:reviewId', reviewController.updateReview);
router.delete('/:storeId/reviews/:reviewId', reviewController.deleteReview);

// Abandoned carts (leads captured from the COD form mid-fill).
router.get('/:storeId/workflow', workflowController.getWorkflow);
router.put('/:storeId/workflow', workflowController.saveWorkflow);

router.get('/:storeId/abandoned-carts', abandonedCartController.listAbandonedCarts);
router.delete('/:storeId/abandoned-carts/:cartId', abandonedCartController.deleteAbandonedCart);

export default router;
