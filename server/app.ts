import express, {type NextFunction, type Request, type Response} from 'express';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  createAdminSession,
  destroyAdminSession,
  getAdminSession,
  recordFailedLogin,
  requireAdmin,
  verifyAdminPassword,
} from './auth';
import {
  createAdminProduct,
  createCategory,
  deleteAdminProduct,
  deleteCategory,
  getAdminDashboardData,
  getPublicCatalog,
  getPublicProductBySlug,
  processCustomerCheckout,
  updateAdminProduct,
  updateCategory,
  validateCartAndComputeTotals,
} from './store';
import {saveUploadedProductImages, UPLOADS_ROOT} from './uploads';
import {SEED_UPLOADS_DIR} from './runtimePaths';
import {
  getAdminOrderDetail,
  getAdminOrdersList,
  issueCanonicalOrderReceipt,
  processAdminOrderRefund,
  recordOrderWhatsAppNotification,
  searchOrdersForReceipt,
  updateAdminOrderStatus,
  updateOrderFulfillmentStage,
  verifyAdminOrderPayment,
} from './orders';
import {
  getSalesAnalytics,
  getStructuredSalesReport,
} from './analytics';
import {
  clearDemoSalesDataset,
  generateDemoSalesDataset,
  getDemoDb,
  getDemoSalesStatus,
} from './demoData';

function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  next();
}

/**
 * Creates the Express API application without binding a port or attaching Vite.
 * Reused identically by both local `server.ts` and Vercel serverless functions.
 */
export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '30mb'}));

  // Serve uploaded jewellery product images cleanly in dev, prod, and serverless
  app.use('/uploads', express.static(UPLOADS_ROOT, {maxAge: '7d'}));
  if (SEED_UPLOADS_DIR !== UPLOADS_ROOT) {
    app.use('/uploads', express.static(SEED_UPLOADS_DIR, {maxAge: '7d'}));
  }
  app.use('/api/uploads', express.static(UPLOADS_ROOT, {maxAge: '7d'}));
  if (SEED_UPLOADS_DIR !== UPLOADS_ROOT) {
    app.use('/api/uploads', express.static(SEED_UPLOADS_DIR, {maxAge: '7d'}));
  }

  // ----- Public Storefront APIs (Customer Read-Only + Verified Cart/Checkout) -----

  app.get('/api/store', noStore, (_req, res) => {
    res.json({ok: true, ...getPublicCatalog()});
  });

  app.get('/api/products/:slug', noStore, (req, res) => {
    const product = getPublicProductBySlug(req.params.slug);
    if (!product) {
      res.status(404).json({ok: false, error: 'Ornament not found.'});
      return;
    }
    res.json({ok: true, product});
  });

  app.post('/api/cart/validate', noStore, (req, res) => {
    try {
      const result = validateCartAndComputeTotals(
        req.body?.items ?? [],
        req.body?.couponCode
      );
      res.json({ok: true, ...result});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Cart validation failed.',
      });
    }
  });

  app.post('/api/checkout', noStore, (req, res) => {
    try {
      const confirmation = processCustomerCheckout({
        items: req.body?.items ?? [],
        couponCode: req.body?.couponCode,
        deliveryMethod: req.body?.deliveryMethod,
        paymentMethod: req.body?.paymentMethod,
        customer: req.body?.customer,
      });
      res.json({ok: true, ...confirmation});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to complete checkout.',
      });
    }
  });

  // ----- Admin Authentication APIs (Password-Only + Server Session + Rate Limit) -----

  app.get('/api/admin/session', noStore, (req, res) => {
    const session = getAdminSession(req);
    res.json({
      ok: true,
      authenticated: Boolean(session),
    });
  });

  app.post('/api/admin/login', noStore, (req, res) => {
    const rate = checkLoginRateLimit(req);
    if (!rate.allowed) {
      const mins = Math.ceil(rate.retryAfterSeconds / 60);
      res.status(429).json({
        ok: false,
        error: `Too many incorrect login attempts. Please try again in ${mins} minute(s).`,
      });
      return;
    }

    const password = req.body?.password;
    if (!verifyAdminPassword(password)) {
      const failState = recordFailedLogin(req);
      res.status(401).json({
        ok: false,
        error: failState.lockedOut
          ? 'Incorrect password. Maximum login attempts reached; please wait 15 minutes before trying again.'
          : 'Incorrect admin password. Please verify and try again.',
      });
      return;
    }

    clearLoginFailures(req);
    createAdminSession(res, req);
    res.json({ok: true, authenticated: true});
  });

  app.post('/api/admin/logout', noStore, (req, res) => {
    destroyAdminSession(req, res);
    res.json({ok: true, authenticated: false});
  });

  // ----- Protected Admin Management APIs -----

  app.use('/api/admin', noStore, requireAdmin);

  app.get('/api/admin/dashboard', (_req, res) => {
    res.json({ok: true, ...getAdminDashboardData()});
  });

  app.post('/api/admin/upload', (req, res) => {
    try {
      const urls = saveUploadedProductImages(req.body?.images);
      res.json({ok: true, urls});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Image upload failed.',
      });
    }
  });

  app.post('/api/admin/products', (req, res) => {
    try {
      const product = createAdminProduct(req.body ?? {});
      res.status(201).json({ok: true, product});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create ornament.',
      });
    }
  });

  app.put('/api/admin/products/:id', (req, res) => {
    try {
      const product = updateAdminProduct(String(req.params.id), req.body ?? {});
      res.json({ok: true, product});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to update ornament.',
      });
    }
  });

  app.delete('/api/admin/products/:id', (req, res) => {
    try {
      const result = deleteAdminProduct(String(req.params.id));
      res.json({ok: true, ...result});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to delete ornament.',
      });
    }
  });

  // ----- Protected Admin Order Management APIs -----

  app.get('/api/admin/orders', (req, res) => {
    try {
      const data = getAdminOrdersList({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        orderStatus:
          typeof req.query.orderStatus === 'string'
            ? req.query.orderStatus
            : undefined,
        paymentStatus:
          typeof req.query.paymentStatus === 'string'
            ? req.query.paymentStatus
            : undefined,
        paymentMethod:
          typeof req.query.paymentMethod === 'string'
            ? req.query.paymentMethod
            : undefined,
        startDate:
          typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate:
          typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 10,
        demo: req.query.demo === 'true',
      });
      res.json({ok: true, ...data});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to load orders.',
      });
    }
  });

  app.get('/api/admin/orders/:id', (req, res) => {
    try {
      const detail = getAdminOrderDetail(
        String(req.params.id),
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(404).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Order not found.',
      });
    }
  });

  app.put('/api/admin/orders/:id/status', (req, res) => {
    try {
      const detail = updateAdminOrderStatus(
        String(req.params.id),
        req.body?.orderStatus,
        req.body?.note,
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to update order status.',
      });
    }
  });

  app.post('/api/admin/orders/:id/verify-payment', (req, res) => {
    try {
      const detail = verifyAdminOrderPayment(
        String(req.params.id),
        req.body?.transactionRef,
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to verify payment.',
      });
    }
  });

  app.post('/api/admin/orders/:id/stages', (req, res) => {
    try {
      const detail = updateOrderFulfillmentStage(
        String(req.params.id),
        req.body ?? {},
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to update fulfillment stage.',
      });
    }
  });

  app.post('/api/admin/orders/:id/receipt', (req, res) => {
    try {
      const detail = issueCanonicalOrderReceipt(
        String(req.params.id),
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to issue canonical payment receipt.',
      });
    }
  });

  app.post('/api/admin/orders/:id/notifications', (req, res) => {
    try {
      const detail = recordOrderWhatsAppNotification(
        String(req.params.id),
        req.body ?? {},
        req.query.demo === 'true'
      );
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to record WhatsApp notification activity.',
      });
    }
  });

  app.post('/api/admin/orders/:id/refund', (req, res) => {
    try {
      const detail = processAdminOrderRefund(String(req.params.id), {
        amount: req.body?.amount,
        reason: req.body?.reason,
        nextOrderStatus: req.body?.nextOrderStatus,
        demo: req.query.demo === 'true',
      });
      res.json({ok: true, ...detail});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to process refund.',
      });
    }
  });

  // ----- Protected Admin Sales & Revenue Analytics API -----

  app.get('/api/admin/analytics', (req, res) => {
    try {
      const report = getSalesAnalytics({
        preset: typeof req.query.preset === 'string' ? req.query.preset : undefined,
        startDate:
          typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate:
          typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        demo: req.query.demo === 'true',
      });
      res.json({ok: true, ...report});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to compute sales analytics.',
      });
    }
  });

  app.get('/api/admin/receipts/search', (req, res) => {
    try {
      const orders = searchOrdersForReceipt(
        typeof req.query.q === 'string' ? req.query.q : undefined,
        req.query.demo === 'true'
      );
      res.json({ok: true, orders});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Receipt search failed.',
      });
    }
  });

  app.get('/api/admin/reports', (req, res) => {
    try {
      const report = getStructuredSalesReport({
        type: typeof req.query.type === 'string' ? req.query.type : undefined,
        date: typeof req.query.date === 'string' ? req.query.date : undefined,
        month: typeof req.query.month === 'string' ? req.query.month : undefined,
        year: typeof req.query.year === 'string' ? req.query.year : undefined,
        startDate:
          typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate:
          typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        demo: req.query.demo === 'true',
      });
      res.json({ok: true, ...report});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to generate sales report.',
      });
    }
  });

  // ----- Protected Isolated Demo Testing Data Endpoints -----

  app.get('/api/admin/demo-sales/status', (_req, res) => {
    res.json({ok: true, ...getDemoSalesStatus()});
  });

  app.get('/api/admin/demo-sales/orders', (_req, res) => {
    const demoDb = getDemoDb();
    res.json({
      ok: true,
      isDemo: true,
      orders: [...demoDb.orders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      refundRecords: demoDb.refundRecords,
    });
  });

  app.post('/api/admin/demo-sales/generate', (_req, res) => {
    try {
      const result = generateDemoSalesDataset();
      res.json({ok: true, ...result, ...getDemoSalesStatus()});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to generate sample sales data.',
      });
    }
  });

  app.delete('/api/admin/demo-sales', (_req, res) => {
    try {
      clearDemoSalesDataset();
      res.json({ok: true, ...getDemoSalesStatus()});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to clear demo sales data.',
      });
    }
  });

  app.post('/api/admin/categories', (req, res) => {
    try {
      const category = createCategory(req.body ?? {});
      res.status(201).json({ok: true, category});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create category.',
      });
    }
  });

  app.put('/api/admin/categories/:id', (req, res) => {
    try {
      const category = updateCategory(String(req.params.id), req.body ?? {});
      res.json({ok: true, category});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to update category.',
      });
    }
  });

  app.delete('/api/admin/categories/:id', (req, res) => {
    try {
      const result = deleteCategory(String(req.params.id));
      res.json({ok: true, ...result});
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to delete category.',
      });
    }
  });

  // Ensure unmatched /api requests never fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ok: false, error: 'API endpoint not found.'});
  });

  // JSON parse / payload size error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Unexpected server error.';
    const status =
      typeof (err as {status?: number})?.status === 'number'
        ? (err as {status: number}).status
        : 500;
    res.status(status).json({ok: false, error: message});
  });

  return app;
}
