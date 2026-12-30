# Target architecture
- Modular monolith: Next.js App Router, React, strict TypeScript, Tailwind. New folder buyzen-shop/; the old project stays untouched.
- Port js/shared to typed pure functions and move its unit tests to Vitest, instead of rewriting logic.
- Auth: Firebase sign-in, then an HttpOnly Secure SameSite=Lax session cookie verified by the Admin SDK. One permission service built from ROLE_PERMS; all 7 role IDs kept.
- Checkout: server transaction with idempotency key, server-side totals. Lifting the 5-line limit and closing client order creation happen at cutover, after Emulator tests.
- Money: keep integer taka, as stored today.
- Images: ImageKit or Cloudinary behind one interface, signed uploads; uploads disabled (URL field only) until configured.
- Colours: #078FE8 #0878D7 #11BDEB #080808 #FFFFFF #F8FAFC.

## ADR-1 Python/FastAPI
Planned for Phase 9: bulk import, data migration, analytics/forecasting, scheduled reports, recommendations. Authenticated, versioned API; never order or payment logic.

## ADR-2 Java/Spring Boot
Not built until a real ERP or warehouse integration exists.