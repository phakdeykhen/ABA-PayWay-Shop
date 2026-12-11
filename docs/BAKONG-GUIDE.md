# Bakong KHQR guide

For developers and for Claude. Written 11 December 2026. This guide is only about **Bakong**. ABA PayWay is a different system with its own guide, keys and code.

How sure each part is:
- **Tested:** our KHQR text is the same as the one from NBC's official package (`bakong-khqr` 1.0.20), for USD and KHR, personal and merchant accounts. The whole payment flow works with a pretend Bakong server.
- **From Bakong's documents, not yet seen working:** a real payment, and opening a bank app on a phone. We had no token. Test these first.

Official: https://api-bakong.nbc.gov.kh · Documents: https://bakong.nbc.gov.kh

## 1. What Bakong is

Bakong is the payment system of the National Bank of Cambodia (NBC). **KHQR** is its QR code, and nearly every bank app in Cambodia can pay it.

| | Bakong | ABA PayWay |
|---|---|---|
| Who makes the QR | Your own server | ABA |
| Payment page | You build it | ABA has one |
| Cards (Visa, Mastercard) | No | Yes |
| Tells you when it is paid | No, you must ask | Yes, callback |
| Keeps the customer's address | **No** | Yes, in the portal |
| Needs | Bakong account and token | ABA merchant contract and key |

## 2. Get an account and a token

1. Get a Bakong account ID, like `name@bank`. Your bank app or the Bakong app shows it.
2. Register at https://api-bakong.nbc.gov.kh with your email, organization and project. A code comes by email.
3. Enter the code. You get a **token**. It is a secret, like a password.
4. The token stops after about **90 days**. Renew it on the same website, and write the date in your calendar. When it stops, you cannot see who paid.

For tests there is a separate system, `https://sit-api-bakong.nbc.gov.kh`, with its own token and test accounts.

## 3. Settings

In `.env.local`, or Vercel → Settings → Environment Variables, then deploy again:

| Name | Value |
|---|---|
| `BAKONG_MODE` | `off`, `demo`, `sandbox` or `production` |
| `BAKONG_ACCOUNT_ID` | The account that gets the money, `name@bank` |
| `BAKONG_MERCHANT_NAME` | Shop name, English letters, 25 or less |
| `BAKONG_MERCHANT_CITY` | `Phnom Penh` (15 or less) |
| `BAKONG_TOKEN` | Your token (secret) |
| `BAKONG_MERCHANT_ID`, `BAKONG_ACQUIRING_BANK` | Only for a merchant account |
| `BAKONG_API_URL` | Only when your server is outside Cambodia, see part 7 |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Needed in production in this shop, see part 6 |

If `BAKONG_MODE` is empty, Bakong shows only as a demo, and only while the shop itself is in demo mode.

## 4. Make the QR

A KHQR is text. Each part is: tag (2 digits), length (2 digits), value.

| Tag | Value |
|---|---|
| 00 | `01` |
| 01 | `12` = QR with an amount, used once |
| 29 or 30 | 29 personal account, 30 merchant account. Inside: 00 account ID, 01 merchant ID, 02 bank |
| 52 | `5999` |
| 53 | `840` USD, `116` KHR |
| 54 | Amount: `9`, `12.50`, `10300`. No decimals for KHR |
| 58 | `KH` |
| 59, 60 | Shop name, city |
| 62 | Inside: 01 order number, 25 letters or less |
| 99 | Inside: 00 time made, 01 time it expires (milliseconds, 13 digits) |
| 63 | Checksum, CRC-16/CCITT-FALSE, 4 letters. Always last |

Then `md5` of the whole text is the payment's ID. Keep it, because it is how you ask Bakong later.

Easy mistakes:
- A QR with an amount **must** have an expiry time.
- One changed letter makes another md5. Make the QR once, or make it again from exactly the same values.
- Bakong cannot check a QR without an amount by md5.
- The official npm package uses an old version of axios. `lib/bakong.ts` makes the same text without it.

## 5. Is it paid?

```
POST https://api-bakong.nbc.gov.kh/v1/check_transaction_by_md5
Authorization: Bearer YOUR_TOKEN
{"md5": "..."}
```

It is paid only when `responseCode` is 0 **and** `toAccountId` is your account **and** `currency` and `amount` are right.

| Answer | Meaning | What to do |
|---|---|---|
| `errorCode` 1 | Not found | Not paid yet, ask again |
| `errorCode` 3 | The payment failed | Not paid, the customer can try again |
| `errorCode` 6 or HTTP 401 | Token is wrong or expired | Renew the token |
| HTTP 403 | Refused | Expired token, or server outside Cambodia |
| HTTP 429 | Too many requests | Ask less often |

**Ask less often.** Bakong limits requests per day. Its website shows 1,000 a day for the basic plan as an example, so check your own number in your account. This shop asks every 5 seconds for one minute, then every 10 seconds, and stops while the page is hidden.

If Bakong does not answer, never say "not paid". Say "we cannot check now, do not pay again".

## 6. Save the order first

Bakong has no callback and does not know the customer's name or address. If the customer pays and closes the page, your shop hears nothing.

So save the order **before** showing the QR. This shop sends a Telegram message with the order number, items and address, marked "NOT PAID YET". Check that your bank app received the money before you send anything. In production, checkout stops if Telegram is not set.

For a bigger shop, use a database and a job that asks Bakong about unpaid orders every minute until they expire.

## 7. Server in Cambodia

Developers report that the live Bakong API only answers servers **in Cambodia**. We did not find this in NBC's documents, so ask NBC to be sure. Vercel has no servers in Cambodia.

If you get HTTP 403 with a new token, use a server in Cambodia that passes the request on. With nginx and https:
```
location ~ ^/v1/(check_transaction_by_md5|generate_deeplink_by_qr)$ {
    proxy_pass https://api-bakong.nbc.gov.kh;
    proxy_ssl_server_name on;
    proxy_set_header Host api-bakong.nbc.gov.kh;
}
```
Then set `BAKONG_API_URL` to that server's address. Use only your own server, because your token goes through it.

## 8. Mobile payment

A customer cannot scan their own screen, so a phone needs two more buttons:
- **Open bank app:** your server sends the QR text to `/v1/generate_deeplink_by_qr`, and Bakong answers with `shortLink`. Open that link, and the customer chooses their bank app.
- **Save QR:** the customer saves the picture and opens it in their bank app.

```
{"qr": "...", "sourceInfo": {"appName": "My Shop", "appIconUrl": "https://...", "appDeepLinkCallback": "https://... or myshop://"}}
```

`appDeepLinkCallback` brings the customer back after payment. Coming back is **not** proof of payment: ask Bakong again when the page or app opens. In your own app, keep the token on your server, never inside the app.

## 9. Before real money

- [ ] The account ID is yours. Pay a small amount first, and check that it arrives
- [ ] A real payment shows Success, and the Telegram message came
- [ ] You tested the check from the real website, not only from your computer
- [ ] The token renewal date is in your calendar
- [ ] You know how to refund: send the money back yourself in the bank app

## 10. Copy to another project

Any Node.js website: copy `lib/bakong.ts` (it needs nothing else from this project) and `public/bakong/`. Then follow `lib/bakongShop.ts`, `app/api/bakong/`, `app/bakong/` and `components/BakongPay.tsx`. To draw the QR picture, use the `qrcode` package.

## 11. Messages to send to Claude

Never paste your token into a chat. Put it only in `.env.local` or in Vercel.

**Add Bakong to another website**
> Read docs/BAKONG-GUIDE.md and lib/bakong.ts in https://github.com/phakdeykhen/ABA-PayWay-Shop. Add Bakong KHQR payment to this project the same way: demo, sandbox and production modes, server-side prices, the order saved before the QR is shown, and check_transaction_by_md5 as the only proof of payment. Only Bakong, do not add ABA PayWay. Test it in demo mode and tell me which settings to add.

**Add Bakong to a mobile app**
> Read docs/BAKONG-GUIDE.md in https://github.com/phakdeykhen/ABA-PayWay-Shop, most of all the part "Mobile payment". Add Bakong KHQR to this app: my server makes the QR and keeps the token, the app shows the QR with "Open bank app" and "Save QR", and asks my server if it is paid when the app opens again. Make a demo mode first, and tell me what to test on a real phone.

**I have a Bakong token**
> I put my Bakong settings in .env.local. Run the shop and check that Bakong accepts the token, without showing the token. Then help me test one small real payment. Update the parts the guide says are not yet seen working.
