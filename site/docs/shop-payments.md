# Shop payments — dual price, dual rail (design, not live)

Products (proposed prices, pending owner approval):
- SaaS Dashboard UI Kit for Figma — $49 / Rs 6,499
- Design System Starter for Figma — $39 / Rs 5,199

## Rails
- International (USD): Paddle **or** Dodo Payments hosted checkout (merchant of
  record handles tax). Pick one after account approval.
- Nepal (NPR): eSewa ePay v2 and Khalti ePayment.
- Shop UI: USD/NPR toggle; three checkout buttons on kit detail pages, all
  disabled with waitlist CTA until merchant keys exist. No fake success anywhere.

## Flow (once keys exist)
1. Buyer clicks a rail → `POST /api/checkout {product, provider, email}`.
   Server looks up the catalog price (client amounts never trusted), creates
   the hosted checkout with provider keys from Worker env, returns checkoutUrl.
2. Provider redirects back; payment is **not** trusted from the redirect.
3. Provider webhook → `POST /api/checkout/webhook`: verify signature with the
   env webhook secret, match amount + product to the catalog, dedupe on the
   provider transaction id.
4. On verified payment, send delivery email (Resend or equivalent) with the
   Figma file link from env (`KIT_DASHBOARD_FIGMA_URL` /
   `KIT_SYSTEM_FIGMA_URL`), licence summary, and support contact.
5. eSewa/Khalti: verify via their status/lookup APIs server-side before
   delivery, same email step.

## Env secrets (Worker secrets only, never in repo)
PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET, PADDLE_PRICE_DASHBOARD,
PADDLE_PRICE_SYSTEM — or DODO_API_KEY, DODO_WEBHOOK_SECRET,
DODO_PRODUCT_DASHBOARD, DODO_PRODUCT_SYSTEM — ESEWA_MERCHANT_CODE,
ESEWA_SECRET_KEY, KHALTI_SECRET_KEY, RESEND_API_KEY, DELIVERY_FROM_EMAIL,
KIT_DASHBOARD_FIGMA_URL, KIT_SYSTEM_FIGMA_URL.

`GET /api/checkout/config` exposes only booleans for enabled providers.

## Blockers before launch
1. Merchant accounts + KYC: Paddle or Dodo (international), eSewa merchant,
   Khalti merchant — owner identity/bank details required.
2. API keys + webhook secrets into Worker env; product/price IDs created in
   the chosen international provider.
3. Final prices approved ($49/Rs 6,499 and $39/Rs 5,199 are proposed).
4. Actual kit Figma files packaged and delivery links ready.
5. Licence terms finalised; refund policy decided.
