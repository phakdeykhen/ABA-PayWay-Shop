# ABA PayWay Shop

A small online shop (Next.js) with two separate payments:
- **ABA PayWay:** ABA KHQR and Visa / Mastercard / UnionPay / JCB. The steps below are for ABA PayWay.
- **Bakong KHQR:** its own code and settings. See `docs/BAKONG-GUIDE.md`.

| Mode (`PAYWAY_MODE`) | What happens | Needs |
|---|---|---|
| `demo` (default) | A pretend payment page with a sample QR (bank apps cannot pay it), no money | Nothing |
| `sandbox` | ABA's test payment page, test money | Sandbox Merchant ID and API key |
| `production` | **Real money** | Production Merchant ID and API key |

## Run it on your computer

```
npm install
npm run dev
```

Open http://localhost:3000

## Put it on Vercel

1. In this folder, run `npx vercel` and follow the questions. Keep all the default answers.
2. Run `npx vercel --prod`. The shop is online in demo mode.

To use ABA's sandbox: Vercel → your project → **Settings → Environment Variables**, and add:

| Name | Value |
|---|---|
| `PAYWAY_MODE` | `sandbox` |
| `PAYWAY_MERCHANT_ID` | from ABA's email |
| `PAYWAY_API_KEY` | the "Public Key" in ABA's email (not the RSA keys) |
| `APP_URL` | your website address, for example `https://my-shop.vercel.app` |

Then run `npx vercel --prod` again. **New settings only work after a new deploy.**

Vercel's free Hobby plan is for non-commercial use. Check their plans before you sell for real.

## Change the shop

Everything is in `lib/shop.ts`: shop name, currency, products and prices.

## Before real money

- [ ] A full test sale works in sandbox, with KHQR and with a card
- [ ] ABA approved the website and gave you production keys
- [ ] ABA whitelisted your domain (and your server, if they ask)
- [ ] `PAYWAY_MODE=production`, the production keys and `APP_URL` are set in Vercel, and it is deployed again
- [ ] You bought one cheap item yourself and saw it in the PayWay portal
- [ ] You know how you will see new orders (next part)

## Where are my orders?

This shop has **no database**. Each order, with its items, name, phone and address, is sent to ABA with the payment.
Look in the PayWay portal under **Transactions**.

Optional: a Telegram message for each paid order. Set `PAYWAY_USE_CALLBACK=true` (ABA must whitelist your domain first),
`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.

Not included: stock, customer accounts, refunds (do them in the PayWay portal), an admin page.

## Use it again for another project

Open **Docs** on the website and choose **ABA PayWay** or **Bakong**. Each one has its own copy button. The same text is in `docs/ABA-PAYWAY-GUIDE.md` and `docs/BAKONG-GUIDE.md`. The last part has messages you can copy and send to Claude.
