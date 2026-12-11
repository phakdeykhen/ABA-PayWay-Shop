# ABA PayWay Shop: notes for Claude

Read `docs/ABA-PAYWAY-GUIDE.md` before changing anything about payment. It has the tested facts; do not guess PayWay fields or hash order.

- Next.js App Router, TypeScript, plain CSS, no database. `lib/payway.ts` has no project imports, so it can be copied to other projects.
- Flow: `components/CheckoutForm.tsx` → `POST /api/checkout` (server prices, signed form) → browser posts to PayWay → `/order/[id]` → `GET /api/orders/[id]` asks Check Transaction.
- `/docs` on the website shows `docs/ABA-PAYWAY-GUIDE.md` (`app/docs/page.tsx`). It is public: never write keys or private details in the guide.
- `lib/orders.ts` `onPaid()` is the place for new work after payment (database, email, print). ABA can call it twice, so make it safe to repeat.

Rules
1. The API key stays on the server: never in a client component, a `NEXT_PUBLIC_` variable, a log, a file or a chat.
2. An order is paid only when Check Transaction says `APPROVED` for the right amount. A redirect or a callback alone is not proof.
3. Totals come from server prices, never from the browser.
4. Demo mode must be chosen with `PAYWAY_MODE=demo`. Missing keys must give an error, never a pretend payment.
5. Use ABA's logos from `public/payway` unchanged.

Check your work: `npm test`, `npm run typecheck`, `npm run build`, then buy something in demo mode.
The owner writes simple English and wants short, clear steps.
