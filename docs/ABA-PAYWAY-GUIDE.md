# ABA PayWay integration guide

For developers and for Claude. Written 11 December 2026 from ABA's documents and two builds: this shop and a POS register.

How sure each part is:
- **Tested with ABA's real sandbox:** the signature of `purchase`, `generate-qr` and `check-transaction-2`, and the error codes 1, 5, 6 (not found) and 21.
- **From ABA's documents, not yet seen working:** a finished payment, the callback, and the return to our website. The test key had expired (code 21). Test these first when you have a new key.

Official: https://developer.payway.com.kh · Support: digitalsupport@ababank.com

## 1. Choose the right API

| You are building | Use | Why |
|---|---|---|
| Website, online shop | **Purchase** (Ecommerce Checkout) | ABA shows the payment page. KHQR, cards, Alipay and WeChat |
| POS, kiosk, own QR screen | **QR API** (`generate-qr`) | You get the QR text and draw it yourself. No cards |

Both use the same Merchant ID, API key and Check Transaction.

## 2. Addresses and keys

| | Sandbox | Production |
|---|---|---|
| Base URL | `https://checkout-sandbox.payway.com.kh` | `https://checkout.payway.com.kh` |

All paths start with `/api/payment-gateway/v1/payments/`.

ABA emails a file with the keys:
- **Merchant Id** → `PAYWAY_MERCHANT_ID`
- **Public Key** → `PAYWAY_API_KEY`. It is named "public" but it is a **secret**.
- **RSA keys** → only for refunds. Not used here.
- The sandbox key has an **end date** in the file. After it, payments answer code 21. Ask ABA for a new one.

Settings for this shop (in `.env.local`, or Vercel → Settings → Environment Variables, then deploy again):

| Name | Value |
|---|---|
| `PAYWAY_MODE` | `demo`, `sandbox` or `production` |
| `PAYWAY_MERCHANT_ID` | Merchant Id from ABA |
| `PAYWAY_API_KEY` | Public Key from ABA (secret) |
| `APP_URL` | The website address, with no / at the end |

In sandbox and production, checkout says "Payment is not available" when the Merchant ID or API key is missing.

## 3. Signature (hash)

`hash = base64( HMAC-SHA512( all values joined with nothing between, API key ) )`

Join in exactly this order. A value you do not send counts as empty.

**purchase**
```
req_time merchant_id tran_id amount items shipping firstname lastname email phone type payment_option
return_url cancel_url continue_success_url return_deeplink currency custom_fields return_params payout
lifetime additional_params google_pay_token skip_success_page credit_narration debit_narration
```
`view_type` and `payment_gate` are sent but are **not** in the hash.

**generate-qr**
```
req_time merchant_id tran_id amount items first_name last_name email phone purchase_type payment_option
callback_url return_deeplink currency custom_fields return_params payout lifetime qr_image_template
credit_narration debit_narration extra_response_fields(joined with ,)
```

**check-transaction-2** and **close-transaction**: `req_time merchant_id tran_id`

Easy mistakes:
- `req_time` is **UTC**, `YYYYMMDDHHmmss`, not Cambodia time.
- Sign the amount exactly as you send it: `12.50` and `12.5` are different.
- `purchase` uses `firstname`; `generate-qr` uses `first_name`.
- `items`, `custom_fields`, `return_url` (purchase) and `payout` are base64. Sign the base64 text.

## 4. Fields to know

| Field | Rule |
|---|---|
| `tran_id` | 20 characters or less. New for every try |
| `amount` | USD with 2 decimals. KHR whole numbers. The QR API takes $0.01 or 100៛ and up |
| `payment_option` | `abapay_khqr`, `cards`, `alipay`, `wechat`, `google_pay`. Empty = the customer chooses at ABA |
| `lifetime` | Minutes, at least 3 |
| `view_type` | `hosted_view` = ABA's full page. `popup` = window, needs ABA's script |
| `return_url` | Where ABA's server sends the callback. Base64. The domain must be whitelisted |
| `continue_success_url` | Where the customer's browser goes after paying |
| `cancel_url` | Where the browser goes after Cancel |
| `items` | Only a description. ABA does not check prices |
| `custom_fields` | Shown beside the transaction in the PayWay portal |

## 5. Is it paid?

Only **Check Transaction** is proof. Not the redirect, and not the callback alone.

`data.payment_status`: `APPROVED` (paid), `PENDING`, `PRE-AUTH` (only a hold, **not** paid), `DECLINED`, `REFUNDED`, `CANCELLED`.
- Read the text, not `payment_status_code`: code 0 is also used for PRE-AUTH.
- Compare `original_amount` with your order.
- Ask every 3 seconds and stop when there is a result.
- It works for 7 days. For older ones use "Get a transaction details".

| Code | Meaning | What to do |
|---|---|---|
| 0 / 00 | OK | |
| 1 or 5 | Wrong hash | Check the API key, then the field order |
| 6 "tran_id not found" | The customer has not started | Treat as pending |
| 6 "wrong domain" | Not whitelisted | Ask ABA to add the domain or server |
| 8 | Wrong Merchant ID | Check the ID, and sandbox or production |
| 21 | API key expired | Ask ABA for a new key |

An expired key can still pass Check Transaction, so test a real payment, not only the connection.

## 6. Callback

ABA sends a JSON `POST` to your `return_url` after payment, with header `X-PayWay-HMAC-SHA512`.
To verify: sort the keys A to Z, join the **values**, sign with the API key, compare. Then still ask Check Transaction.
It can arrive twice or not at all, so your code must handle both.

## 7. Whitelist

ABA allows only known domains and servers. Give ABA your website domain and callback address.
Vercel's server address changes. If ABA wants a fixed server IP, use Vercel's static IP option (paid) or your own server.

## 8. Mobile payment

From ABA's documents and guideline. Not yet tested on a phone with a working key.

On a phone the customer cannot scan their own screen, so KHQR works in two ways:
- **ABA Mobile is installed:** it opens, the customer confirms with their PIN, and the payment is done.
- **Another bank app:** the customer downloads the QR picture and uploads it in their bank app, or scans it with a second phone.

| You have | Use | Opens ABA Mobile | Comes back with |
|---|---|---|---|
| Website on a phone (this shop) | Purchase, `view_type=hosted_view` or `popup` | ABA's payment page does it | `continue_success_url` |
| Your own iOS or Android app, KHQR | Purchase, `payment_option=abapay_khqr_deeplink` | Your app opens `abapay_deeplink` | `return_deeplink` |
| Your own app, card | ABA's payment page inside your app | Not needed | `continue_success_url` |

**A website on a phone** needs no extra code. `popup` shows as a sheet from the bottom on phones.

**Your own app, KHQR**, step by step:
1. The app sends the cart to **your server**. The API key must never be inside the app, because anyone can open an app file and read it.
2. Your server calls Purchase with `abapay_khqr_deeplink` and `return_deeplink`. ABA answers with JSON, not a page.
3. Your server sends these back to the app: `abapay_deeplink` (opens ABA Mobile), `qr_string` (to draw the QR) and `checkout_qr_url` (ABA's page with the QR).
4. The app opens `abapay_deeplink`. If ABA Mobile is not installed, show the QR instead.
5. After payment, ABA Mobile opens your app again with `return_deeplink`.
6. The app asks your server, and your server asks Check Transaction. Coming back to the app is **not** proof of payment.

`return_deeplink` is required for apps. It is base64, and it is in the hash:
```
base64( {"ios_scheme": "myshop://payment", "android_scheme": "myshop://payment"} )
```

Opening ABA Mobile in React Native or Expo:
```
import { Linking } from 'react-native';

try {
  // The link starts with abamobilebank://
  await Linking.openURL(payment.abapay_deeplink);
} catch {
  // ABA Mobile is not installed
  showQr(payment.qr_string);
}
```

Easy mistakes on phones:
- Check the payment again each time the app comes back to the front. Customers often return by themselves, not with the link.
- The phone can close your app while ABA Mobile is open. Save the `tran_id` first, and check it when the app starts.
- If ABA's page is inside a WebView, let the phone open links that are not `http`, or ABA Mobile will not open.
- Do not start a second payment when the customer presses Pay again. Check the first one.

## 9. Lessons from the POS build

- Keep keys per business, encrypted, when many merchants use one system. Never show the key again after saving.
- Let a payment be used on only one sale. Lock it before saving the sale, and release it if saving fails.
- If the customer pays after the cashier pressed Cancel, show the money as "received, not on a sale".
- Riel rounding: 10,300៛ is $2.512 for a $2.50 sale. Within 50៛, count it as exactly the sale total.
- Remove the QR from the customer screen after payment, so nobody pays twice.
- `qr_image_template` is required in the QR API. We send `template3_color`, but have not confirmed it with ABA.

## 10. Design rules (Merchant Integration Guidelines V2)

- Use the names "ABA KHQR" (text: "Scan to pay with any banking app") and "Credit/Debit Card".
- Logo at least 40px high in the payment list and 20px in the footer. 10px of space between logo and label. Grey text is `#697386`.
- ABA colours: `#005E7B` and `#E1232E`. Do not stretch, recolour, rotate or add a shadow to logos.
- Show "We accept:" with the logos in the footer.
- Show only payment methods that ABA enabled for you.

## 11. Copy to another project

Any Node.js website: copy `lib/payway.ts` and `public/payway/`, then follow `app/api/checkout`, `app/api/orders` and `app/api/payway/callback`.
Other languages: use parts 3 to 6.

## 12. Messages to send to Claude

Never paste your API key into a chat. Put it only in `.env.local` or in Vercel.

**Add PayWay to another website**
> Read docs/ABA-PAYWAY-GUIDE.md and lib/payway.ts in https://github.com/phakdeykhen/ABA-PayWay-Shop. Add ABA PayWay checkout to this project the same way: demo, sandbox and production modes, server-side prices, and Check Transaction as the only proof of payment. Test it in demo mode and tell me which settings to add.

**Make a new shop from this one**
> Copy https://github.com/phakdeykhen/ABA-PayWay-Shop to a new folder named [NAME], without its git history. Change the shop name to [SHOP] and the products to: [LIST WITH PRICES]. Keep the payment code the same. Run the tests and show me the result.

**Add PayWay to a mobile app**
> Read docs/ABA-PAYWAY-GUIDE.md in https://github.com/phakdeykhen/ABA-PayWay-Shop, most of all the part "Mobile payment". Add ABA PayWay to this app: my server makes the payment and keeps the API key, the app opens ABA Mobile with abapay_deeplink, shows the QR when ABA Mobile is not installed, and asks my server if it is paid when the app opens again. Make a demo mode first, and tell me what to test on a real phone.

**Save orders in a database**
> In this project, add a database for orders and a simple private page to see them. Save the order before the customer goes to ABA, and mark it paid in onPaid and when the order page checks the payment. It must be safe if ABA calls twice.

**I have new ABA sandbox keys**
> I put my new sandbox keys in .env.local. Run the shop in sandbox mode and test a real ABA payment page. Check the parts the guide says are not yet seen working, then update the guide.

**Go live**
> Check this project against "Before real money" in README.md. Tell me what is missing. Do not deploy and do not change to production before I say yes.
