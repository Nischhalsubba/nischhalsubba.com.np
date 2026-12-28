/**
 * Shop checkout stub — dual currency, dual rail.
 * International: Paddle or Dodo Payments (USD). Nepal: eSewa / Khalti (NPR).
 * No fake success: until merchant env keys exist every endpoint returns
 * 503 payments_not_configured and the shop buttons stay disabled/waitlist.
 * Secrets come from Worker env only — never commit keys.
 *
 * Env (set with `wrangler secret put` / Cloudflare dashboard):
 *   PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET, PADDLE_PRICE_DASHBOARD, PADDLE_PRICE_SYSTEM
 *   DODO_API_KEY, DODO_WEBHOOK_SECRET, DODO_PRODUCT_DASHBOARD, DODO_PRODUCT_SYSTEM
 *   ESEWA_MERCHANT_CODE, ESEWA_SECRET_KEY
 *   KHALTI_SECRET_KEY
 *   DELIVERY_FROM_EMAIL, RESEND_API_KEY (or other mail provider)
 *   KIT_DASHBOARD_FIGMA_URL, KIT_SYSTEM_FIGMA_URL (delivery links, sent post-payment)
 */
const CATALOG = {
  'dashboard-ui-kit': { title: 'SaaS Dashboard UI Kit for Figma', usd: 49, npr: 6499 },
  'design-system-starter': { title: 'Design System Starter for Figma', usd: 39, npr: 5199 },
};
const PROVIDERS = {
  international: { currency: 'usd', env: ['PADDLE_API_KEY', 'DODO_API_KEY'], any: true },
  esewa: { currency: 'npr', env: ['ESEWA_MERCHANT_CODE', 'ESEWA_SECRET_KEY'] },
  khalti: { currency: 'npr', env: ['KHALTI_SECRET_KEY'] },
};
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}
function providerEnabled(env, name) {
  const p = PROVIDERS[name];
  if (!p) return false;
  return p.any ? p.env.some((k) => env[k]) : p.env.every((k) => env[k]);
}
export function checkoutConfig(env) {
  return json({
    ok: true,
    pricesProposed: true,
    providers: Object.fromEntries(Object.keys(PROVIDERS).map((n) => [n, providerEnabled(env, n)])),
    catalog: CATALOG,
  });
}
export async function checkoutCreate({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, code: 'bad_json' }, 400); }
  const product = CATALOG[body?.product];
  const provider = PROVIDERS[body?.provider];
  if (!product || !provider) return json({ ok: false, code: 'unknown_product_or_provider' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body?.email || '')) return json({ ok: false, code: 'bad_email' }, 400);
  if (!providerEnabled(env, body.provider)) {
    return json({ ok: false, code: 'payments_not_configured', message: 'Checkout is not live yet. Join the waitlist.' }, 503);
  }
  // TODO(merchant): create hosted checkout server-side with the catalog price
  // (never trust a client-sent amount):
  //  - Paddle: POST https://api.paddle.com/transactions with price id from env.
  //  - Dodo: POST https://live.dodopayments.com/checkouts with product id from env.
  //  - eSewa: signed form POST (HMAC-SHA256 with ESEWA_SECRET_KEY) to ePay v2.
  //  - Khalti: POST https://khalti.com/api/v2/epayment/initiate/ with KHALTI_SECRET_KEY.
  // Return { ok:true, checkoutUrl } only from the provider response.
  return json({ ok: false, code: 'provider_not_implemented' }, 501);
}
export async function checkoutWebhook({ request, env }) {
  // TODO(merchant): verify provider signature with the webhook secret from env,
  // confirm amount/product against CATALOG, then send delivery email with the
  // Figma link (KIT_*_FIGMA_URL) via RESEND_API_KEY. Idempotent on provider
  // transaction id. Until secrets exist, refuse — never mark paid unverified.
  const secret = env.PADDLE_WEBHOOK_SECRET || env.DODO_WEBHOOK_SECRET || env.ESEWA_SECRET_KEY || env.KHALTI_SECRET_KEY;
  if (!secret) return json({ ok: false, code: 'payments_not_configured' }, 503);
  return json({ ok: false, code: 'webhook_not_implemented' }, 501);
}
