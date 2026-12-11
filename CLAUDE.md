# ABA PayWay Shop: notes for Claude

This shop has two payment systems. **Keep them separate**: a change to one must not touch the other, and "add ABA PayWay" or "add Bakong" to another project means only that one.

| | ABA PayWay | Bakong |
|---|---|---|
| Read first | `docs/ABA-PAYWAY-GUIDE.md` | `docs/BAKONG-GUIDE.md` |
| Code | `lib/payway.ts`, `lib/orders.ts`, `app/api/checkout`, `app/api/orders`, `app/api/payway`, `app/order`, `app/demo-pay` | `lib/bakong.ts`, `lib/bakongShop.ts`, `app/api/bakong`, `app/bakong`, `components/BakongPay.tsx` |
| Settings | `PAYWAY_*` | `BAKONG_*` |
| Proof of payment | Check Transaction | `check_transaction_by_md5` |

The guides have the tested facts; do not guess fields or hash order.

- Next.js App Router, TypeScript, plain CSS, no database. `lib/payway.ts` has no project imports, so it can be copied to other projects.
- ABA PayWay flow: `components/CheckoutForm.tsx` → `POST /api/checkout` (server prices, signed form) → browser posts to PayWay → `/order/[id]` → `GET /api/orders/[id]` asks Check Transaction.
- Bakong flow: `CheckoutForm` → `POST /api/bakong/checkout` (server prices, order saved by `saveBakongOrder`) → `/bakong/[id]` shows the QR → `GET /api/bakong/orders` asks Bakong.
- `/docs` and `/docs/bakong` on the website show the two guides. They are public: never write keys or private details in them.
- `lib/orders.ts` `onPaid()` is the place for new work after payment (database, email, print). ABA can call it twice, so make it safe to repeat.

Rules
1. The PayWay API key and the Bakong token stay on the server: never in a client component, a `NEXT_PUBLIC_` variable, a log, a file or a chat.
2. An order is paid only when Check Transaction says `APPROVED` (PayWay), or Bakong finds the md5 for our account (Bakong), for the right amount. A redirect or a callback alone is not proof.
3. Totals come from server prices, never from the browser.
4. Demo payments must never work in a shop that takes real money. Missing keys must give an error, never a pretend payment.
5. Use ABA's logos from `public/payway` unchanged.

Check your work: `npm test`, `npm run typecheck`, `npm run build`, then buy something in demo mode.
The owner writes simple English and wants short, clear steps.
