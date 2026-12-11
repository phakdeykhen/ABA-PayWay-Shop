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
- **Download QR:** the customer saves the picture and opens it in their bank app.

```
{"qr": "...", "sourceInfo": {"appName": "My Shop", "appIconUrl": "https://...", "appDeepLinkCallback": "https://... or myshop://"}}
```

`appDeepLinkCallback` brings the customer back after payment. Coming back is **not** proof of payment: ask Bakong again when the page or app opens. In your own app, keep the token on your server, never inside the app.

### Flutter

1. Add the packages: `flutter pub add url_launcher qr_flutter share_plus`
2. Copy `public/bakong/khqr.png` to `assets/khqr.png`, and add it under `assets:` in `pubspec.yaml`.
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

Use `myshop://payment` as `appDeepLinkCallback`. Your server makes the QR, keeps the token, and sends `qr` and `shortLink` to the app.

Open the page after your server has made the payment:
```
Navigator.of(context).push(MaterialPageRoute(
  builder: (context) => BakongPage(
    shopName: 'My Shop',
    amount: r'$ 12.50',
    qrString: payment.qrString,
    shortLink: payment.shortLink,
    checkPayment: () => myApi.paymentStatus(payment.id),   // your server: paid, pending or failed
    onPaid: () => Navigator.of(context).pushReplacementNamed('/success'),
  ),
));
```

`lib/bakong_page.dart`, the whole file:
```
import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

/// Bakong KHQR on a phone: open a bank app, or download the QR.
/// Push this page after your server has made the payment.
class BakongPage extends StatefulWidget {
  const BakongPage({
    super.key,
    required this.shopName,
    required this.amount,
    required this.qrString,
    required this.shortLink,
    required this.checkPayment,
    required this.onPaid,
  });

  final String shopName;

  /// As text, for example "$ 12.50".
  final String amount;
  final String qrString;

  /// shortLink from generate_deeplink_by_qr. It starts with https://
  final String shortLink;

  /// Asks YOUR server, and your server asks Bakong (check_transaction_by_md5). Returns "paid", "pending" or "failed".
  final Future<String> Function() checkPayment;
  final VoidCallback onPaid;

  @override
  State<BakongPage> createState() => _BakongPageState();
}

class _BakongPageState extends State<BakongPage> with WidgetsBindingObserver {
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
      opened = await launchUrl(Uri.parse(widget.shortLink), mode: LaunchMode.externalApplication);
    } catch (_) {
      // The app is not installed.
    }
    if (!opened && mounted) {
      setState(() => _message = 'The bank app did not open. Download the QR and open it in your bank app.');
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
      appBar: AppBar(title: const Text('Bakong KHQR')),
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
                        backgroundColor: const Color(0xFFE1232E),
                        minimumSize: const Size.fromHeight(50),
                      ),
                      onPressed: _openApp,
                      child: const Text('Open bank app'),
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

## 9. Before real money

- [ ] The account ID is yours. Pay a small amount first, and check that it arrives
- [ ] A real payment shows Success, and the Telegram message came
- [ ] You tested the check from the real website, not only from your computer
- [ ] The token renewal date is in your calendar
- [ ] You know how to refund: send the money back yourself in the bank app

## 10. Copy to another project

Any Node.js website: copy `lib/bakong.ts` (it needs nothing else from this project) and `public/bakong/`. Then follow `lib/bakongShop.ts`, `app/api/bakong/`, `app/bakong/` and `components/BakongPay.tsx` (with `SuccessArt.tsx` and `ReceiptButton.tsx`). To draw the QR picture, use the `qrcode` package.

## 11. Messages to send to Claude

Never paste your token into a chat. Put it only in `.env.local` or in Vercel.

**Add Bakong to another website**
> Read docs/BAKONG-GUIDE.md and lib/bakong.ts in https://github.com/phakdeykhen/ABA-PayWay-Shop. Add Bakong KHQR payment to this project the same way: demo, sandbox and production modes, server-side prices, the order saved before the QR is shown, and check_transaction_by_md5 as the only proof of payment. Only Bakong, do not add ABA PayWay. Test it in demo mode and tell me which settings to add.

**Add Bakong to a Flutter app**
> Read docs/BAKONG-GUIDE.md in https://github.com/phakdeykhen/ABA-PayWay-Shop, most of all the part "Mobile payment". Add Bakong KHQR to this Flutter app with the page from the guide: my server makes the QR and keeps the token, the app shows the QR with "Open bank app" and "Download QR", and asks my server if it is paid when the app opens again. Make a demo mode first, and tell me what to test on a real phone.

**I have a Bakong token**
> I put my Bakong settings in .env.local. Run the shop and check that Bakong accepts the token, without showing the token. Then help me test one small real payment. Update the parts the guide says are not yet seen working.
