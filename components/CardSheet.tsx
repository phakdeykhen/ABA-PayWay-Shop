/* eslint-disable @next/next/no-img-element */

/**
 * A picture of ABA's "Credit/Debit Card" screen, from the Merchant Integration Guidelines V2.
 * It has no input fields on purpose: real card numbers are typed only on ABA's own page.
 * Sizes are in em, so the Docs page can show the same screen small.
 */
export function CardSheet({ amount, currency, close, children }: { amount: string; currency: string; close?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="cardSheet">
      <div className="cardTop">
        <div className="cardHead">
          <strong>Credit/Debit Card</strong>
          <span className="cardTimer"><i aria-hidden="true" />2:24</span>
          {close}
        </div>
        <div className="cardField">
          <span>Card number<img src="/payway/card-brands.png" alt="Visa, Mastercard, UnionPay, JCB" /></span>
          <div>4111 1111 1111 1111</div>
        </div>
        <div className="cardPair">
          <div className="cardField"><span>Expiry date</span><div>03/32</div></div>
          <div className="cardField">
            <span>CVV</span>
            <div>•••<svg viewBox="0 0 54 34" aria-hidden="true"><path d="M0 4a4 4 0 0 1 4-4h46a4 4 0 0 1 4 4v3H0zM0 13h54v17a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="#9a9dab" /><rect x="18" y="17" width="29" height="13" rx="3" fill="#9a9dab" stroke="#d0103a" strokeWidth="2" /><text x="32.5" y="27" fontSize="9" fontWeight="700" textAnchor="middle" fill="#fff">CVV</text></svg></div>
          </div>
        </div>
      </div>
      <div className="cardSum">
        <p><span>Subtotal:</span><span>{amount} {currency}</span></p>
        <p><span>Transaction fee:</span><span>Free</span></p>
        <p className="cardTotal"><strong>TOTAL:</strong><span><strong>{amount}</strong> {currency}</span></p>
        {children}
      </div>
    </div>
  );
}
