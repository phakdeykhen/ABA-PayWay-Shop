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

### Flutter

1. Add the packages: `flutter pub add url_launcher qr_flutter share_plus`
2. Copy `public/payway/khqr.png` to `assets/khqr.png`, and add it under `assets:` in `pubspec.yaml`.
3. iPhone: in `ios/Runner/Info.plist`, add `NSPhotoLibraryAddUsageDescription` with a short reason, so the customer can save the QR.
4. To come back to your app, register your own link (here `myshop`):

`ios/Runner/Info.plist`
```
<key>CFBundleURLTypes</key>
<array><dict><key>CFBundleURLSchemes</key><array><string>myshop</string></array></dict></array>
<key>FlutterDeepLinkingEnabled</key>
<false/>
```
`android/app/src/main/AndroidManifest.xml`, inside the main `<activity>`
```
<meta-data android:name="flutter_deeplinking_enabled" android:value="false" />
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="myshop" />
</intent-filter>
```
`FlutterDeepLinkingEnabled` is off because the link only has to bring the app to the front. If it is on, Flutter tries to open a page named "payment". If your app already uses links for its pages, keep it on and add a route for this link.

Open the page after your server has made the payment:
```
Navigator.of(context).push(MaterialPageRoute(
  builder: (context) => AbaPayWayPage(
    shopName: 'My Shop',
    amount: r'$ 12.50',
    qrString: payment.qrString,
    abapayDeeplink: payment.abapayDeeplink,
    checkPayment: () => myApi.paymentStatus(payment.id),   // your server: paid, pending or failed
    onPaid: () => Navigator.of(context).pushReplacementNamed('/success'),
  ),
));
```

`lib/aba_payway_page.dart`, the whole file:
```
import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

/// ABA PayWay on a phone: open ABA Mobile, or pay the QR with another bank app.
/// Push this page after your server has made the payment.
class AbaPayWayPage extends StatefulWidget {
  const AbaPayWayPage({
    super.key,
    required this.shopName,
    required this.amount,
    required this.qrString,
    required this.abapayDeeplink,
    required this.checkPayment,
    required this.onPaid,
  });

  final String shopName;

  /// As text, for example "$ 12.50".
  final String amount;
  final String qrString;

  /// abapay_deeplink from ABA. It starts with abamobilebank://
  final String abapayDeeplink;

  /// Asks YOUR server, and your server asks ABA (Check Transaction). Returns "paid", "pending" or "failed".
  final Future<String> Function() checkPayment;
  final VoidCallback onPaid;

  @override
  State<AbaPayWayPage> createState() => _AbaPayWayPageState();
}

class _AbaPayWayPageState extends State<AbaPayWayPage> with WidgetsBindingObserver {
  final _card = GlobalKey();
  Timer? _timer;
  bool _checking = false;
  bool _done = false;
  String _message = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _check();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  /// The customer comes back from the bank app: check at once. In the background: stop asking.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _check();
    } else {
      _timer?.cancel();
    }
  }

  Future<void> _check() async {
    if (_checking || _done) return;
    _checking = true;
    _timer?.cancel();
    var status = 'pending';
    var message = '';
    try {
      status = await widget.checkPayment();
    } catch (_) {
      message = 'We cannot check the payment right now. If you already paid, do not pay again.';
    }
    _checking = false;
    if (!mounted) return;
    if (status == 'paid') {
      _done = true;
      widget.onPaid();
      return;
    }
    if (status == 'failed') {
      _done = true;
      message = 'This payment did not work. Go back and try again.';
    }
    setState(() => _message = message);
    if (!_done) _timer = Timer(const Duration(seconds: 5), _check);
  }

  Future<void> _openApp() async {
    var opened = false;
    try {
      opened = await launchUrl(Uri.parse(widget.abapayDeeplink), mode: LaunchMode.externalApplication);
    } catch (_) {
      // The app is not installed.
    }
    if (!opened && mounted) {
      setState(() => _message = 'ABA Mobile did not open. Download the QR and pay with another bank app.');
    }
  }

  Future<void> _downloadQr() async {
    try {
      final card = _card.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final image = await card.toImage(pixelRatio: 3);
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      final file = XFile.fromData(png!.buffer.asUint8List(), mimeType: 'image/png');
      await SharePlus.instance.share(
        ShareParams(files: [file], fileNameOverrides: ['KHQR.png'], sharePositionOrigin: const Rect.fromLTWH(0, 0, 1, 1)),
      );
    } catch (_) {
      if (mounted) setState(() => _message = 'Could not save the QR. Take a screenshot.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(title: const Text('ABA KHQR')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 320),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!_done) ...[
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF005E7B),
                        minimumSize: const Size.fromHeight(50),
                      ),
                      onPressed: _openApp,
                      child: const Text('Open ABA Mobile'),
                    ),
                    const SizedBox(height: 20),
                    RepaintBoundary(key: _card, child: _khqrCard()),
                    TextButton.icon(
                      onPressed: _downloadQr,
                      icon: const Icon(Icons.download),
                      label: const Text('Download QR'),
                    ),
                    const Text(
                      'and upload it to a mobile banking app that supports KHQR',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Color(0xFF697386)),
                    ),
                  ],
                  if (_message.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 16),
                      child: Text(_message, textAlign: TextAlign.center, style: const TextStyle(color: Color(0xFFB42318))),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// The KHQR card: red top with a folded corner, shop, amount, QR. Always light, so bank apps can read it.
  Widget _khqrCard() {
    const red = Color(0xFFE1232E);
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: ColoredBox(
        color: Colors.white,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              height: 56,
              color: red,
              alignment: Alignment.center,
              child: Image.asset('assets/khqr.png', height: 28, semanticLabel: 'KHQR'),
            ),
            Align(
              alignment: Alignment.topRight,
              child: ClipPath(clipper: _Fold(), child: Container(width: 26, height: 26, color: red)),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(40, 0, 40, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(widget.shopName, style: const TextStyle(color: Colors.black, fontSize: 16)),
                  Text(
                    widget.amount,
                    style: const TextStyle(color: Colors.black, fontSize: 28, fontWeight: FontWeight.w700),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.fromLTRB(40, 26, 40, 30),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  QrImageView(
                    data: widget.qrString,
                    padding: EdgeInsets.zero,
                    backgroundColor: Colors.white,
                    errorCorrectionLevel: QrErrorCorrectLevel.M, // the mark covers a small part
                    semanticsLabel: 'KHQR code to pay',
                  ),
                  Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: Colors.black,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 3),
                    ),
                    child: Text(
                      widget.amount.contains('៛') ? '៛' : r'$',
                      style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700, height: 1),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Fold extends CustomClipper<Path> {
  @override
  Path getClip(Size size) => Path()
    ..lineTo(size.width, 0)
    ..lineTo(size.width, size.height)
    ..close();

  @override
  bool shouldReclip(_Fold oldClipper) => false;
}
```

For a card payment in Flutter, open your own web page that posts the Purchase form to ABA, with `launchUrl` and `LaunchMode.inAppBrowserView`.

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
- Title "Choose way to pay", then one white row for each method: logo, name, grey text, arrow on the right. Pressing the row starts the payment.
- Logo at least 40px high in the payment list. Small logos (card brands, footer) at least 20px high with 4px between them.
- 10px of space between logo and label, and between rows. 4px between name and text. Grey text is `#697386`.
- KHQR card: red top with a folded corner, shop name, amount like `$ 12.50`, dashed line, QR with a black currency mark in the middle.
- Card row: the two-cards logo, "Credit/Debit Card", then the Visa, Mastercard, UnionPay and JCB logos in place of the grey text.
- Card screen: title and timer, card number, expiry date and CVV, then subtotal, transaction fee, total and a "Pay $ 12.50" button in your brand colour. **ABA shows this screen.** Never make your own card fields: card numbers must not touch your website or app.
- Card form (ABA's page shows it): card number, expiry date, CVV, subtotal, transaction fee, total, and a "Pay" button. **Never build your own card form.** Card numbers may only be typed on ABA's page.
- Success page: the flag picture, "Success", "Download Receipt" and "Continue Shopping". Buttons use your brand colour.
- Your logo on ABA's page: 300 x 300 px, JPG or PNG, 3 MB or less.
- ABA PAY colours: `#005D7B`, `#10BAD2` and `#EB2227`.
- Other payment systems beside ABA: same logo size, and ABA first.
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

**Add PayWay to a Flutter app**
> Read docs/ABA-PAYWAY-GUIDE.md in https://github.com/phakdeykhen/ABA-PayWay-Shop, most of all the part "Mobile payment". Add ABA PayWay to this Flutter app with the page from the guide: my server makes the payment and keeps the API key, the app opens ABA Mobile with abapay_deeplink, shows the QR when ABA Mobile is not installed, and asks my server if it is paid when the app opens again. Make a demo mode first, and tell me what to test on a real phone.

**Save orders in a database**
> In this project, add a database for orders and a simple private page to see them. Save the order before the customer goes to ABA, and mark it paid in onPaid and when the order page checks the payment. It must be safe if ABA calls twice.

**I have new ABA sandbox keys**
> I put my new sandbox keys in .env.local. Run the shop in sandbox mode and test a real ABA payment page. Check the parts the guide says are not yet seen working, then update the guide.

**Go live**
> Check this project against "Before real money" in README.md. Tell me what is missing. Do not deploy and do not change to production before I say yes.
