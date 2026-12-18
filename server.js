import express from 'express';
import { getSellLandingStyles, injectSellLandingContent } from './server/sellLandingPage.js';
import { getPublicPolicy, injectPublicSupport, SUPPORT_ALIASES } from './server/supportPages.js';
import { findService, findServiceRequest, getServiceStyles, injectServiceContent } from './server/servicePages.js';
import { installLiteStorefront } from './server/liteStorefront.js';
import { createProxyMiddleware } from 'http-proxy-middleware';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildServerSeo,
  getIndexHtml,
  injectSeo,
} from './server/marketplaceSeo.js';
import {
  parseSellerDomainHostname,
  resolveSellerDomainHostname,
  resolveSellerDomainForKey,
} from './server/sellerDomains.js';
import { createGoogleMerchantFeedService } from './server/googleMerchantFeed.js';
import { createHomeDiscoveryService } from './server/homeDiscovery.js';
import { createSitemapService, SITEMAP_RETRY_AFTER_SECONDS } from './server/sitemap.js';
import { injectStorefrontInitialContent } from './server/storefrontInitialContent.js';
import { getBrowseQuerySeo, readNavigableBrowsePage } from './shared/browsePagination.js';
import { createSellerDirectorySnapshot, SELLER_DIRECTORY_RETRY_SECONDS } from './server/sellerDirectorySnapshot.js';
import { createCataloguePageSnapshot } from './server/cataloguePageSnapshot.js';
import { getStorefrontInitialPage } from './shared/storefrontInitialPages.js';

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SELLER_STOREFRONT_SUFFIX =
  process.env.SELLER_STOREFRONT_SUFFIX ||
  process.env.VITE_SELLER_STOREFRONT_SUFFIX ||
  'store.digitalhood.info';
const MARKETPLACE_ORIGIN = String(
  process.env.MARKETPLACE_ORIGIN || 'https://store.digitalhood.info'
).replace(/\/+$/, '');
const MARKETPLACE_HOSTNAME = new URL(MARKETPLACE_ORIGIN).hostname.toLowerCase();
const PAYMENTS_API_URL =
  process.env.PAYMENTS_API_URL || 'https://payments.digitalhood.info';
const googleMerchantFeed = createGoogleMerchantFeedService({
  sourceUrl:
    process.env.GOOGLE_MERCHANT_FEED_SOURCE_URL ||
    'https://digitalhood.info/wp-json/wc/store/v1/products',
  marketplaceOrigin: MARKETPLACE_ORIGIN,
  cacheTtlMs: Number(
    process.env.GOOGLE_MERCHANT_FEED_CACHE_TTL_MS || 15 * 60 * 1000
  ),
  staleTtlMs: Number(
    process.env.GOOGLE_MERCHANT_FEED_STALE_TTL_MS || 48 * 60 * 60 * 1000
  ),
});
const homeDiscovery = createHomeDiscoveryService({ apiBase: PAYMENTS_API_URL });
const sellerDirectory = createSellerDirectorySnapshot({ apiBase: PAYMENTS_API_URL });
const sitemap = createSitemapService({
  apiBase: PAYMENTS_API_URL,
  marketplaceOrigin: MARKETPLACE_ORIGIN,
  sellerDomainSuffix: SELLER_STOREFRONT_SUFFIX,
  resolveDomain: (key, signal) => resolveSellerDomainForKey(key, { apiBase: PAYMENTS_API_URL, suffix: SELLER_STOREFRONT_SUFFIX, signal }),
});
const cataloguePageSnapshots = createCataloguePageSnapshot({ apiBase: PAYMENTS_API_URL });

const STOREFRONT_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self' https://store.digitalhood.info",
  "script-src 'self' 'unsafe-inline' https://*.stripe.com https://accounts.google.com https://challenges.cloudflare.com https://static.cloudflareinsights.com https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://apis.google.com https://*.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https://digitalhood.info https://*.digitalhood.info wss://*.digitalhood.info https://*.stripe.com https://accounts.google.com https://challenges.cloudflare.com https://cloudflareinsights.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.google.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://ad.doubleclick.net",
  "frame-src https://*.stripe.com https://accounts.google.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join('; ');

function applyStorefrontSecurityHeaders(req, res, next) {
  const forwardedProtocol = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const secureTransport = req.secure || forwardedProtocol === 'https';
  res.setHeader('Content-Security-Policy', STOREFRONT_CONTENT_SECURITY_POLICY);
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Origin-Agent-Cluster', '?1');
  res.setHeader(
    'Permissions-Policy',
    'accelerometer=(), camera=(self), geolocation=(self), gyroscope=(), microphone=(self), payment=(self), usb=()'
  );
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (String(process.env.NODE_ENV || '').toLowerCase() === 'production' && secureTransport) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return next();
}

app.disable('x-powered-by');
app.use(applyStorefrontSecurityHeaders);
app.use(express.urlencoded({ extended: false, limit: '8kb' }));

// Public, release-controlled text only; no catalogue, account or payment reads.
app.get('/api/public/policies/:slug', (req, res) => {
  const policy = getPublicPolicy('/' + req.params.slug);
  res.setHeader('Cache-Control', 'no-store');
  if (!policy) return res.status(404).json({ error: 'Policy not found.' });
  return res.json(policy);
});

function getSellerDomainRequest(req) {
  return parseSellerDomainHostname(req.hostname, SELLER_STOREFRONT_SUFFIX);
}

function isSellerCommercePath(pathname = '/') {
  return (
    pathname === '/' ||
    pathname === '/cart' ||
    pathname === '/order-complete' ||
    /^\/product\/[^/]+\/?$/.test(pathname)
  );
}

app.use((req, res, next) => {
  const sellerDomain = getSellerDomainRequest(req);
  if (!sellerDomain) return next();

  res.setHeader('Vary', 'Host');

  if (req.path.startsWith('/api/')) {
    return res.status(421).json({
      error: 'Marketplace transactions use the secure DigitalHood origin.',
      marketplaceUrl: `${MARKETPLACE_ORIGIN}${req.originalUrl}`,
    });
  }

  const isStaticAsset =
    req.path.startsWith('/assets/') ||
    req.path === '/logo.jpg' ||
    req.path === '/favicon.ico' ||
    /\.(?:css|js|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf)$/i.test(req.path);

  if (!isSellerCommercePath(req.path) && !isStaticAsset) {
    if (!['GET', 'HEAD'].includes(req.method)) {
      return res.status(421).json({
        error: 'Marketplace transactions use the secure DigitalHood origin.',
      });
    }

    return res.redirect(308, `${MARKETPLACE_ORIGIN}${req.originalUrl}`);
  }

  return next();
});

const SELLER_CHECKOUT_COOKIE = '__Host-digitalhood_store_checkout';
const HANDOFF_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getCookieValue(req, name) {
  const cookieHeader = String(req.headers.cookie || '');

  for (const item of cookieHeader.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 1) continue;
    const key = item.slice(0, separator).trim();
    if (key === name) return item.slice(separator + 1).trim();
  }

  return '';
}

function encodeCheckoutCookie(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCheckoutCookie(value) {
  try {
    const payload = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    const hostname = String(payload?.hostname || '').trim().toLowerCase();
    const handoffId = String(payload?.handoffId || '').trim();

    if (
      !HANDOFF_ID_PATTERN.test(handoffId) ||
      !parseSellerDomainHostname(hostname, SELLER_STOREFRONT_SUFFIX)
    ) return null;

    return { hostname, handoffId };
  } catch {
    return null;
  }
}

function clearCheckoutCookie(res) {
  res.clearCookie(SELLER_CHECKOUT_COOKIE, {
    path: '/',
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
  });
}

app.post('/checkout/store-handoff', (req, res) => {
  const origin = String(req.headers.origin || '').trim();
  const handoffId = String(req.body?.handoffId || '').trim();
  let originHostname = '';

  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) {
      originHostname = url.hostname.toLowerCase();
    }
  } catch {
    originHostname = '';
  }

  if (
    String(req.hostname || '').toLowerCase() !== MARKETPLACE_HOSTNAME ||
    !HANDOFF_ID_PATTERN.test(handoffId) ||
    !parseSellerDomainHostname(originHostname, SELLER_STOREFRONT_SUFFIX)
  ) {
    return res.status(400).type('text').send('This secure store checkout link is invalid.');
  }

  res.cookie(
    SELLER_CHECKOUT_COOKIE,
    encodeCheckoutCookie({ handoffId, hostname: originHostname }),
    {
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    }
  );
  res.setHeader('Cache-Control', 'no-store');
  return res.redirect(303, '/checkout');
});

app.get('/api/checkout/store-handoff', async (req, res) => {
  if (String(req.hostname || '').toLowerCase() !== MARKETPLACE_HOSTNAME) {
    return res.status(421).json({
      success: false,
      error: 'Secure checkout is only available on DigitalHood Marketplace.',
    });
  }

  const checkoutCookie = decodeCheckoutCookie(
    getCookieValue(req, SELLER_CHECKOUT_COOKIE)
  );

  res.setHeader('Cache-Control', 'no-store');

  if (!checkoutCookie) {
    clearCheckoutCookie(res);
    return res.status(404).json({
      success: false,
      error: 'No seller store checkout is waiting.',
      code: 'storefront_checkout_handoff_missing',
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(
      `${PAYMENTS_API_URL.replace(/\/+$/, '')}/api/public/storefront-checkout-handoffs/${encodeURIComponent(checkoutCookie.handoffId)}/consume`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hostname: checkoutCookie.hostname }),
      }
    );
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      if ([404, 409, 410].includes(response.status)) clearCheckoutCookie(res);
      return res.status(response.status).json(payload);
    }

    clearCheckoutCookie(res);
    return res.json(payload);
  } catch {
    return res.status(503).json({
      success: false,
      error: 'Secure checkout is taking longer than expected. Please try again.',
      code: 'storefront_checkout_handoff_unavailable',
    });
  } finally {
    clearTimeout(timeout);
  }
});

/**
 * IMPORTANT:
 * WooCommerce Store API proxy must come BEFORE express.json().
 * Otherwise POST bodies for add-to-cart, update-cart, remove-cart,
 * and checkout get consumed before reaching WooCommerce.
 */
app.use(
  '/api/wc/store',
  createProxyMiddleware({
    target: 'https://digitalhood.info',
    changeOrigin: true,
    secure: true,
    pathRewrite: (proxyPath) => `/wp-json/wc/store${proxyPath}`,
    onProxyReq(proxyReq) {
      proxyReq.setHeader('Origin', 'https://digitalhood.info');
    },
  })
);

app.get('/api/public/home-discovery', async (req, res) => {
  try {
    const result = await homeDiscovery.get(req.query.limit);

    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
    res.setHeader('X-DigitalHood-Discovery-Cache', result.cacheStatus);
    res.setHeader('Last-Modified', new Date(result.at).toUTCString());

    if (result.cacheStatus === 'STALE') {
      res.setHeader('Warning', '110 - "Response is stale"');
    }

    return res.json(result.payload);
  } catch (error) {
    console.error('Homepage discovery failed:', error?.message || error);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '15');
    return res.status(Number(error?.status || 503)).json({
      error: 'Homepage products are temporarily unavailable.',
    });
  }
});

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const result = await sitemap.getSitemap();
    res.setHeader('X-DigitalHood-Sitemap-Cache', result.cacheStatus);
    res.setHeader('X-DigitalHood-Sitemap-Products', String(result.productCount));
    res.setHeader('Last-Modified', result.generatedAt.toUTCString());
    if (result.cacheStatus === 'STALE') {
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.setHeader('Warning', '110 - "Response is stale"');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=900, stale-while-revalidate=3600');
    }
    return res.type('application/xml').send(result.xml);
  } catch (error) {
    console.error('Sitemap generation failed:', error?.message || error);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', String(SITEMAP_RETRY_AFTER_SECONDS));
    return res.status(503).type('text/plain').send('The DigitalHood sitemap is temporarily unavailable.');
  }
});

app.get('/google-merchant-feed.xml', async (req, res) => {
  try {
    const feed = await googleMerchantFeed.getFeed();

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=900, stale-while-revalidate=3600');
    res.setHeader('ETag', feed.etag);
    res.setHeader('Last-Modified', feed.generatedAt.toUTCString());
    res.setHeader('X-DigitalHood-Feed-Cache', feed.cacheStatus);
    res.setHeader('X-DigitalHood-Feed-Products', String(feed.productCount));
    res.setHeader('X-DigitalHood-Feed-Excluded', String(feed.excludedCount));

    if (feed.cacheStatus === 'STALE') {
      res.setHeader('Warning', '110 - "Response is stale"');
    }

    if (String(req.headers['if-none-match'] || '') === feed.etag) {
      return res.status(304).end();
    }

    return res.send(feed.xml);
  } catch (error) {
    console.error('Google Merchant feed generation failed:', error?.message || error);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '300');
    return res
      .status(503)
      .type('text/plain')
      .send('The DigitalHood product feed is temporarily unavailable.');
  }
});

installLiteStorefront(app, { apiBase: PAYMENTS_API_URL });

const distDir = path.join(__dirname, 'dist');
let homePreloadTagPromise;

function getHomePreloadTag() {
  if (!homePreloadTagPromise) {
    homePreloadTagPromise = fs
      .readFile(path.join(distDir, '.vite', 'manifest.json'), 'utf8')
      .then((source) => {
        const file = JSON.parse(source)?.['src/pages/Home.tsx']?.file;
        return typeof file === 'string' && /^assets\/[a-zA-Z0-9_.-]+\.js$/.test(file)
          ? `<link rel="modulepreload" crossorigin href="/${file}">`
          : '';
      })
      .catch(() => '');
  }

  return homePreloadTagPromise;
}

async function injectHomePreload(html) {
  const tag = await getHomePreloadTag();
  return tag && !html.includes(tag)
    ? html.replace('</head>', `    ${tag}\n  </head>`)
    : html;
}

app.use(
  express.static(distDir, {
    index: false,
    etag: true,
    lastModified: true,
    setHeaders(res, filePath) {
      const normalizedPath = filePath.replace(/\\/g, '/');

      if (normalizedPath.endsWith('/index.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        return;
      }

      if (normalizedPath.endsWith('/build-version.txt')) {
        res.setHeader('Cache-Control', 'no-store');
        return;
      }

      if (normalizedPath.endsWith('/sw.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
        return;
      }

      if (normalizedPath.endsWith('/network-cache-policy.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return;
      }

      if (normalizedPath.endsWith('/site.webmanifest')) {
        res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
        return;
      }

      if (normalizedPath.includes('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return;
      }

      if (
        /\\.(?:png|jpg|jpeg|webp|avif|gif|svg|ico|woff2?|ttf|otf)$/i.test(normalizedPath)
      ) {
        res.setHeader('Cache-Control', 'public, max-age=2592000');
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=3600');
    },
  })
);

// A missing JS/CSS chunk must be a real 404, never an HTML page labelled as success.
app.use('/assets', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(404).type('text/plain').send('Asset not found. Please refresh the marketplace.');
});

app.use(async (req, res) => {
  try {
    const supportAlias = SUPPORT_ALIASES[req.path.replace(/\/+$/, '')];
    if (supportAlias && !getSellerDomainRequest(req)) return res.redirect(301, supportAlias);
    const sellerDomain = getSellerDomainRequest(req);

    if (sellerDomain && isSellerCommercePath(req.path)) {
      const resolution = await resolveSellerDomainHostname(
        sellerDomain.hostname,
        {
          apiBase: PAYMENTS_API_URL,
          suffix: SELLER_STOREFRONT_SUFFIX,
        }
      );

      if (resolution?.redirect && resolution?.domain?.canonicalUrl) {
        const destination = new URL(resolution.domain.canonicalUrl);
        destination.pathname = req.path;
        destination.search = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
        return res.redirect(308, destination.toString());
      }

      const canonicalOrigin = resolution?.domain?.canonicalUrl
        ? new URL(resolution.domain.canonicalUrl).origin
        : `https://${sellerDomain.hostname}`;
      const seo = resolution?.seller?.key
        ? req.path === '/'
          ? await buildServerSeo(
              `/seller/${encodeURIComponent(resolution.seller.key)}`,
              {
                canonicalUrl: `${canonicalOrigin}/`,
                canonicalPath: '/',
              }
            )
          : /^\/product\/[^/]+\/?$/.test(req.path)
            ? await buildServerSeo(req.path, {
                canonicalUrl: `${canonicalOrigin}${req.path}`,
                sellerKey: resolution.seller.key,
                sellerCanonicalUrl: `${canonicalOrigin}/`,
              })
            : {
                ...(await buildServerSeo(req.path)),
                canonicalUrl: `${canonicalOrigin}${req.path}`,
                noindex: true,
              }
        : {
            ...(await buildServerSeo('/')),
            title: 'Store unavailable',
            description: 'This DigitalHood seller storefront is not currently available.',
            canonicalUrl: `https://${sellerDomain.hostname}/`,
            noindex: true,
          };
      const html = injectSeo(await getIndexHtml(distDir), seo);

      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (seo.statusCode) res.status(seo.statusCode);
      if (seo.noindex) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.type('html').send(html);
    }

    // Request query is used only for bounded catalogue pagination metadata.
    // Search/filter result URLs remain noindex and are never cached as canonical.
    const requestedSearch = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const seo = await buildServerSeo(req.path, { search: requestedSearch });
    const browseSeo = getBrowseQuerySeo(req.path, requestedSearch);
    const eligibleBrowsePage =
      browseSeo && !browseSeo.noindex && getStorefrontInitialPage(req.path);
    let browseSnapshot;
    if (eligibleBrowsePage) {
      try {
        browseSnapshot = await cataloguePageSnapshots.get(req.path, browseSeo.page);
        res.setHeader('X-DigitalHood-Initial-Catalogue', browseSnapshot.cacheStatus);
        if (browseSnapshot.outOfRange) {
          // The public catalogue confirmed that this page is beyond the last page.
          // Unlike a network error, a validated empty page can be a real 404.
          seo.title = 'Catalogue page unavailable';
          seo.description = 'The requested catalogue page does not currently exist.';
          seo.noindex = true;
          seo.statusCode = 404;
        }
      } catch (error) {
        // A 403, timeout or upstream 5xx is not proof that real products vanished.
        // Keep client-side shopping usable and preserve the existing SEO policy.
        res.setHeader('X-DigitalHood-Initial-Catalogue', 'UNAVAILABLE');
        console.warn('Initial catalogue snapshot unavailable:', error?.message || error);
      }
    }
    let sellers;
    if (seo.path === '/shops') {
      try {
        sellers = await sellerDirectory.get();
      } catch (error) {
        console.error('Seller directory rendering failed:', error?.message || error);
        res.status(503).setHeader('Retry-After', String(SELLER_DIRECTORY_RETRY_SECONDS));
      }
    }
    let html = injectSeo(await getIndexHtml(distDir), seo);
    if (browseSnapshot?.outOfRange) {
      const requestedUrl = req.path + requestedSearch;
      const safeUrl = requestedUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      html = html.replace('</head>', `<meta name="dh-initial-catalogue-missing" content="${safeUrl}" />\n</head>`);
    }
    html = injectStorefrontInitialContent(html, req.path, {
      product: seo.product,
      sellers,
      pageNumber: readNavigableBrowsePage(new URLSearchParams(requestedSearch).get('page')) || 1,
      ...(browseSnapshot ? {
        products: browseSnapshot.outOfRange ? [] : browseSnapshot.products,
        totalPages: browseSnapshot.totalPages,
      } : {}),
    });
    if (seo.path === '/sell') html = injectSellLandingContent(html, await getSellLandingStyles(distDir));
    html = injectPublicSupport(html, req.path);
    if (findService(req.path) || findServiceRequest(req.path)) html = injectServiceContent(html,req.path,await getServiceStyles(distDir));

    if (req.path === '/') {
      html = await injectHomePreload(html);
    }

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    if (seo.statusCode) res.status(seo.statusCode);

    if (seo.noindex) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    return res.type('html').send(html);
  } catch (error) {
    console.error('HTML SEO rendering failed:', error?.message || error);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    if (error?.statusCode === 503) {
      res.status(503).setHeader('Retry-After', '30');
    } else if (getSellerDomainRequest(req)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.status(503);
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`DigitalHood storefront running on port ${PORT}`);
  // Build the first complete sitemap without waiting for the first crawler.
  // Subsequent checks are cheap when fresh and share the service backoff.
  const warmSitemap = () => void sitemap.warm().catch(error => {
    console.warn('Sitemap background refresh failed:', error?.message || error);
  });
  warmSitemap();
  setInterval(warmSitemap, SITEMAP_RETRY_AFTER_SECONDS * 1000).unref();
});
