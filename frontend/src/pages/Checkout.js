import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import api from '../api/axiosConfig';
import { clearCart } from '../features/cartSlice';
import { setUser } from '../features/authSlice';
import { FiTruck, FiShield, FiCheck, FiAward, FiGift, FiX, FiPackage, FiCreditCard } from 'react-icons/fi';
import toast from 'react-hot-toast';
import AddressBook from '../components/AddressBook';
import PhoneOtpLogin from '../components/PhoneOtpLogin';
import { computeMultibuyDiscount } from '../utils/multibuy';
import { loadScript } from '../utils/loadScript';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

const LOGIN_STEP = { key: 'login', label: 'Login' };
const CHECKOUT_STEPS = [
  { key: 'address', label: 'Shipping' },
  { key: 'payment', label: 'Payment' },
];

const CheckoutProgress = ({ step, steps }) => {
  const activeIndex = steps.findIndex((s) => s.key === step);
  return (
    <div className="flex items-center mb-8 max-w-sm">
      {steps.map((s, i) => {
        const isDone = i < activeIndex;
        const isActive = i === activeIndex;
        return (
          <React.Fragment key={s.key}>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  isDone || isActive ? 'bg-brand text-white' : 'bg-surface text-muted'
                }`}
              >
                {isDone ? <FiCheck size={14} /> : i + 1}
              </span>
              <span
                className={`text-sm font-bold uppercase tracking-wide ${
                  isDone || isActive ? 'text-ink' : 'text-muted'
                }`}
              >
                {s.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mx-3 ${isDone ? 'bg-brand' : 'bg-gray-200'}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const stripePromise = loadStripe(process.env.REACT_APP_STRIPE_PUBLIC_KEY || '');

const CARD_BRAND_LABELS = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay',
};

const StripeCheckoutForm = ({ order, onSuccess, savedCards, onCardRemoved }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState(savedCards.length > 0 ? savedCards[0].id : 'new');
  const [saveNewCard, setSaveNewCard] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const usingSavedCard = selectedCardId !== 'new';

  const handleRemoveCard = async (cardId) => {
    setRemovingId(cardId);
    try {
      await api.deleteSavedCard(cardId);
      toast.success('Card removed');
      if (selectedCardId === cardId) setSelectedCardId('new');
      onCardRemoved(cardId);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not remove card');
    } finally {
      setRemovingId(null);
    }
  };

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    try {
      let result;
      if (usingSavedCard) {
        const { data } = await api.createPaymentIntent(order.id, { paymentMethodId: selectedCardId });
        result = await stripe.confirmCardPayment(data.client_secret);
      } else {
        const { data } = await api.createPaymentIntent(order.id, { saveCard: saveNewCard });
        result = await stripe.confirmCardPayment(data.client_secret, {
          payment_method: { card: elements.getElement(CardElement) },
        });
      }
      if (result.error) {
        throw new Error(result.error.message);
      }
      await api.confirmPayment(order.id, result.paymentIntent.id);
      onSuccess();
    } catch (err) {
      toast.error(err.message || 'Payment failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      {savedCards.length > 0 && (
        <div className="space-y-2">
          {savedCards.map((card) => (
            <div
              key={card.id}
              className={`flex items-center justify-between gap-2 border rounded-lg px-4 py-3 cursor-pointer ${
                selectedCardId === card.id ? 'border-brand ring-1 ring-brand' : 'border-gray-200'
              }`}
              onClick={() => setSelectedCardId(card.id)}
            >
              <label className="flex items-center gap-3 cursor-pointer flex-1">
                <input
                  type="radio"
                  name="savedCard"
                  checked={selectedCardId === card.id}
                  onChange={() => setSelectedCardId(card.id)}
                  className="accent-brand w-4 h-4"
                />
                <FiCreditCard className="text-muted shrink-0" />
                <span className="text-sm text-ink">
                  {CARD_BRAND_LABELS[card.brand] || card.brand} •••• {card.last4}
                  <span className="text-muted"> · expires {String(card.exp_month).padStart(2, '0')}/{card.exp_year}</span>
                </span>
              </label>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveCard(card.id);
                }}
                disabled={removingId === card.id}
                className="text-xs text-muted hover:text-red-600 shrink-0"
              >
                Remove
              </button>
            </div>
          ))}
          <label
            className={`flex items-center gap-3 border rounded-lg px-4 py-3 cursor-pointer ${
              selectedCardId === 'new' ? 'border-brand ring-1 ring-brand' : 'border-gray-200'
            }`}
          >
            <input
              type="radio"
              name="savedCard"
              checked={selectedCardId === 'new'}
              onChange={() => setSelectedCardId('new')}
              className="accent-brand w-4 h-4"
            />
            <span className="text-sm font-semibold text-ink">Use a new card</span>
          </label>
        </div>
      )}

      {!usingSavedCard && (
        <>
          <div className="border rounded-lg px-4 py-3">
            <CardElement options={{ style: { base: { fontSize: '16px' } } }} />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={saveNewCard}
              onChange={(e) => setSaveNewCard(e.target.checked)}
              className="accent-brand w-4 h-4"
            />
            Save this card for faster checkout next time
          </label>
        </>
      )}

      <button onClick={handlePay} disabled={!stripe || processing} className="btn-primary w-full disabled:opacity-50">
        {processing ? 'Processing...' : `Pay ₹${order.total_amount.toFixed(2)}`}
      </button>
    </div>
  );
};

const RazorpayButton = ({ order, onSuccess }) => {
  const [processing, setProcessing] = useState(false);

  // Fetched only once this button actually mounts (i.e. once the shopper
  // reaches checkout and picks Razorpay), not on every page of the site.
  useEffect(() => {
    loadScript(RAZORPAY_SCRIPT_SRC).catch(() => {});
  }, []);

  const handlePay = async () => {
    setProcessing(true);
    try {
      await loadScript(RAZORPAY_SCRIPT_SRC);
      const { data } = await api.createRazorpayOrder(order.id);
      await new Promise((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: data.key_id,
          amount: data.amount,
          currency: data.currency,
          name: 'Mahabaleshwar Hills Hub',
          order_id: data.razorpay_order_id,
          handler: async (response) => {
            try {
              await api.verifyRazorpayPayment({
                order_id: order.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
          theme: { color: '#7c3aed' },
        });
        rzp.on('payment.failed', () => reject(new Error('Payment failed')));
        rzp.open();
      });
      onSuccess();
    } catch (err) {
      toast.error(err.message || 'Payment failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <button onClick={handlePay} disabled={processing} className="btn-primary w-full disabled:opacity-50">
      {processing ? 'Processing...' : `Pay ₹${order.total_amount.toFixed(2)} with Razorpay`}
    </button>
  );
};

const Checkout = () => {
  const location = useLocation();
  // "Buy Now" from a product page: a single item passed via navigation
  // state, entirely independent of whatever is already saved in the bag.
  // Coupons are tied to the bag total on the Cart page, so a Buy Now
  // order simply skips coupons rather than carrying over an unrelated one.
  const buyNowItem = location.state?.buyNow || null;
  const { items: cartItems, couponCode: cartCouponCode, discountAmount: cartDiscountAmount } = useSelector(
    (state) => state.cart
  );
  const items = buyNowItem ? [buyNowItem] : cartItems;
  const couponCode = buyNowItem ? null : cartCouponCode;
  const discountAmount = buyNowItem ? 0 : cartDiscountAmount;
  const { token } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // A guest lands on this page straight from the bag - steps start with an
  // inline login before shipping/payment instead of a redirect to /auth.
  const steps = token ? CHECKOUT_STEPS : [LOGIN_STEP, ...CHECKOUT_STEPS];
  const [step, setStep] = useState(token ? 'address' : 'login');
  const [order, setOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [rewardsBalance, setRewardsBalance] = useState(0);
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [useRewards, setUseRewards] = useState(false);
  const [giftCardInput, setGiftCardInput] = useState('');
  const [appliedGiftCard, setAppliedGiftCard] = useState(null);
  const [applyingGiftCard, setApplyingGiftCard] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletAmount, setWalletAmount] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  const [isGift, setIsGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const GIFT_MESSAGE_LIMIT = 300;
  const [savedCards, setSavedCards] = useState([]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const multibuy = computeMultibuyDiscount(items);
  const subtotalAfterMultibuy = Math.max(0, subtotal - multibuy.amount);
  const totalBeforeRewards = Math.max(0, subtotalAfterMultibuy - discountAmount);
  // Points can never take the payable total below Re 1 - a Rs 0 order isn't
  // something Stripe/Razorpay can actually charge.
  const maxRedeemable = Math.max(0, Math.min(rewardsBalance, Math.floor(totalBeforeRewards - 1)));
  const pointsToRedeem = useRewards ? Math.min(redeemPoints, maxRedeemable) : 0;
  const totalBeforeGiftCard = Math.max(0, totalBeforeRewards - pointsToRedeem);
  // Same Re 1 floor applies to a gift card - any amount beyond that stays
  // on the card for a future order instead of zeroing this one out.
  const giftCardAmount = appliedGiftCard
    ? Math.max(0, Math.min(appliedGiftCard.balance, totalBeforeGiftCard - 1))
    : 0;
  const totalBeforeWallet = Math.max(0, totalBeforeGiftCard - giftCardAmount);
  // Same Re 1 floor as every other discount here - a Rs 0 order isn't
  // something Stripe/Razorpay can actually charge.
  const maxWalletUsable = Math.max(0, Math.min(walletBalance, totalBeforeWallet - 1));
  const walletAmountUsed = useWallet ? Math.min(walletAmount, maxWalletUsable) : 0;
  const total = Math.max(0, totalBeforeWallet - walletAmountUsed);

  useEffect(() => {
    if (!token) return;
    api.getLoyaltyBalance()
      .then((response) => setRewardsBalance(response.data.points_balance))
      .catch(() => {});
    api.getWalletBalance()
      .then((response) => setWalletBalance(response.data.balance))
      .catch(() => {});
    api.getSavedCards()
      .then((response) => setSavedCards(response.data))
      .catch(() => {});
  }, [token]);

  const handleInlineLogin = (user, newToken) => {
    dispatch(setUser({ user, token: newToken }));
    toast.success('Logged in - continue to shipping');
    setStep('address');
  };

  const handleApplyGiftCard = async (e) => {
    e.preventDefault();
    if (!giftCardInput.trim()) return;
    setApplyingGiftCard(true);
    try {
      const { data } = await api.validateGiftCard(giftCardInput.trim());
      if (data.valid) {
        setAppliedGiftCard({ code: giftCardInput.trim().toUpperCase(), balance: data.balance });
        toast.success(`Gift card applied - ₹${data.balance.toFixed(0)} available`);
        setGiftCardInput('');
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not apply gift card');
    } finally {
      setApplyingGiftCard(false);
    }
  };

  const handleCreateOrder = async (e) => {
    e?.preventDefault();
    if (!selectedAddress) {
      toast.error('Please add or select a delivery address');
      return;
    }
    setSubmitting(true);
    try {
      // Buy Now bypasses the server-side cart entirely - never sync or
      // clear it, so whatever the shopper already has saved stays put.
      // Normal cart checkout still mirrors the client cart there first,
      // since backend orders are built from the server-side cart.
      if (!buyNowItem) {
        await api.clearCart();
        for (const item of items) {
          await api.addToCart({ product_id: item.id, quantity: item.quantity });
        }
      }

      const addressLine2 = selectedAddress.address_line2 ? `, ${selectedAddress.address_line2}` : '';
      const shipping_address = `${selectedAddress.full_name}, ${selectedAddress.phone} - ${selectedAddress.address_line1}${addressLine2}, ${selectedAddress.city}, ${selectedAddress.state} ${selectedAddress.postal_code}, ${selectedAddress.country}`;
      const response = await api.createOrder({
        shipping_address,
        payment_method: paymentMethod,
        coupon_code: couponCode || undefined,
        redeem_points: pointsToRedeem,
        gift_card_code: appliedGiftCard?.code || undefined,
        wallet_amount_used: walletAmountUsed,
        is_gift: isGift,
        gift_message: isGift ? giftMessage.trim() || undefined : undefined,
        buy_now_items: buyNowItem ? [{ product_id: buyNowItem.id, quantity: buyNowItem.quantity }] : undefined,
      });
      setOrder(response.data);
      setStep('payment');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not create order');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaymentSuccess = () => {
    // Buy Now never touched the bag, so there's nothing to clear.
    if (!buyNowItem) {
      dispatch(clearCart());
    }
    toast.success('Order placed successfully!');
    navigate('/orders');
  };

  if (items.length === 0 && step !== 'payment') {
    return <div className="container mx-auto px-4 py-16 text-center text-gray-600">Your cart is empty</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">Checkout</h1>
      {buyNowItem && (
        <p className="text-sm text-muted mb-4">
          Buying this item directly - anything already in your bag is untouched.
        </p>
      )}
      <CheckoutProgress step={step} steps={steps} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white rounded-lg shadow p-6">
          {step === 'login' ? (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold mb-1">Login to Continue</h2>
              <p className="text-sm text-muted mb-4">
                Enter your mobile number to place this order - no password needed.
              </p>
              <PhoneOtpLogin onLoggedIn={handleInlineLogin} />
              <p className="text-xs text-muted text-center pt-2 border-t">
                Trouble with OTP?{' '}
                <Link to="/auth" state={{ from: '/checkout' }} className="text-brand font-bold hover:underline">
                  Login with username &amp; password instead
                </Link>
              </p>
            </div>
          ) : step === 'address' ? (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold mb-2">Shipping Address</h2>
              <AddressBook selectable onSelect={setSelectedAddress} />

              <h2 className="text-xl font-semibold mb-2 pt-2">Payment Method</h2>
              <div className="flex gap-6">
                <label className="flex items-center gap-2">
                  <input type="radio" name="paymentMethod" value="razorpay" checked={paymentMethod === 'razorpay'} onChange={(e) => setPaymentMethod(e.target.value)} />
                  Razorpay (UPI / Cards)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="paymentMethod" value="stripe" checked={paymentMethod === 'stripe'} onChange={(e) => setPaymentMethod(e.target.value)} />
                  Stripe (International Cards)
                </label>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted -mt-2">
                <FiShield className="text-brand shrink-0" /> All payments are processed securely online. Cash on Delivery is not available.
              </p>

              {rewardsBalance > 0 && (
                <div className="border border-gray-200 rounded-lg p-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useRewards}
                      onChange={(e) => {
                        setUseRewards(e.target.checked);
                        if (e.target.checked) setRedeemPoints(maxRedeemable);
                      }}
                      className="accent-brand w-4 h-4 mt-0.5"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold text-ink text-sm">
                        <FiAward className="text-brand" /> Use Hills Rewards points
                      </span>
                      <span className="text-xs text-muted">
                        You have {rewardsBalance} points (₹{rewardsBalance} value)
                      </span>
                    </span>
                  </label>
                  {useRewards && maxRedeemable > 0 && (
                    <div className="mt-3 pl-7 flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max={maxRedeemable}
                        value={Math.min(redeemPoints, maxRedeemable)}
                        onChange={(e) => setRedeemPoints(parseInt(e.target.value, 10))}
                        className="flex-1 accent-brand"
                      />
                      <span className="text-sm font-bold text-ink whitespace-nowrap">
                        {pointsToRedeem} pts (-₹{pointsToRedeem})
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="border border-gray-200 rounded-lg p-4">
                <p className="flex items-center gap-1.5 font-semibold text-ink text-sm mb-2">
                  <FiGift className="text-brand" /> Have a Gift Card?
                </p>
                {appliedGiftCard ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5">
                    <span className="text-emerald-700 font-semibold text-sm">
                      {appliedGiftCard.code} - ₹{appliedGiftCard.balance.toFixed(0)} available
                    </span>
                    <button type="button" onClick={() => setAppliedGiftCard(null)} className="text-emerald-700 hover:text-emerald-900">
                      <FiX />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={giftCardInput}
                      onChange={(e) => setGiftCardInput(e.target.value)}
                      placeholder="Enter gift card code"
                      className="flex-1 border rounded-lg px-4 py-2 text-sm uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyGiftCard}
                      disabled={applyingGiftCard}
                      className="btn-secondary disabled:opacity-50"
                    >
                      {applyingGiftCard ? '...' : 'Apply'}
                    </button>
                  </div>
                )}
              </div>

              {walletBalance > 0 && (
                <div className="border border-gray-200 rounded-lg p-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useWallet}
                      onChange={(e) => {
                        setUseWallet(e.target.checked);
                        if (e.target.checked) setWalletAmount(maxWalletUsable);
                      }}
                      className="accent-brand w-4 h-4 mt-0.5"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold text-ink text-sm">
                        <FiCreditCard className="text-brand" /> Use Hills Wallet credit
                      </span>
                      <span className="text-xs text-muted">
                        You have ₹{walletBalance.toFixed(2)} in store credit
                      </span>
                    </span>
                  </label>
                  {useWallet && maxWalletUsable > 0 && (
                    <div className="mt-3 pl-7 flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max={maxWalletUsable}
                        step="1"
                        value={Math.min(walletAmount, maxWalletUsable)}
                        onChange={(e) => setWalletAmount(parseFloat(e.target.value))}
                        className="flex-1 accent-brand"
                      />
                      <span className="text-sm font-bold text-ink whitespace-nowrap">
                        -₹{walletAmountUsed.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="border border-gray-200 rounded-lg p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isGift}
                    onChange={(e) => setIsGift(e.target.checked)}
                    className="accent-brand w-4 h-4 mt-0.5"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 font-semibold text-ink text-sm">
                      <FiGift className="text-brand" /> Sending this as a gift?
                    </span>
                    <span className="text-xs text-muted">
                      Add a note and we'll include it when we pack your order.
                    </span>
                  </span>
                </label>
                {isGift && (
                  <div className="mt-3 pl-7">
                    <textarea
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value.slice(0, GIFT_MESSAGE_LIMIT))}
                      placeholder="e.g. Happy Birthday! Hope these keep your feet cozy. - Priya"
                      rows={3}
                      maxLength={GIFT_MESSAGE_LIMIT}
                      className="w-full border rounded-lg px-3 py-2 text-sm resize-none"
                    />
                    <p className="text-xs text-muted text-right mt-1">
                      {giftMessage.length}/{GIFT_MESSAGE_LIMIT}
                    </p>
                  </div>
                )}
              </div>

              <button type="button" onClick={handleCreateOrder} disabled={submitting || !selectedAddress} className="btn-primary w-full disabled:opacity-50">
                {submitting ? 'Please wait...' : 'Continue to Payment'}
              </button>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-semibold mb-4">Payment</h2>
              {paymentMethod === 'razorpay' ? (
                <RazorpayButton order={order} onSuccess={handlePaymentSuccess} />
              ) : (
                <Elements stripe={stripePromise}>
                  <StripeCheckoutForm
                    order={order}
                    onSuccess={handlePaymentSuccess}
                    savedCards={savedCards}
                    onCardRemoved={(id) => setSavedCards((cards) => cards.filter((c) => c.id !== id))}
                  />
                </Elements>
              )}
              <button onClick={() => setStep('address')} className="btn-secondary w-full mt-3">
                Back
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6 h-fit">
          <h2 className="text-xl font-semibold mb-4">Order Summary</h2>
          <div className="space-y-3 mb-4">
            {items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span>{item.name} x {item.quantity}</span>
                <span>₹{(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          {multibuy.amount > 0 && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mb-3">
              <FiPackage className="shrink-0" /> Mix &amp; Match Socks: {multibuy.percent}% off {multibuy.eligibleQuantity} Home Socks applied
            </p>
          )}
          {(multibuy.amount > 0 || couponCode || pointsToRedeem > 0 || giftCardAmount > 0 || walletAmountUsed > 0) && (
            <div className="space-y-1 mb-2 pb-2 border-b">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {multibuy.amount > 0 && (
                <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                  <span>Mix &amp; Match Socks ({multibuy.percent}%)</span>
                  <span>- ₹{multibuy.amount.toFixed(2)}</span>
                </div>
              )}
              {couponCode && (
                <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                  <span>Coupon ({couponCode})</span>
                  <span>- ₹{discountAmount.toFixed(2)}</span>
                </div>
              )}
              {pointsToRedeem > 0 && (
                <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                  <span>Hills Rewards ({pointsToRedeem} pts)</span>
                  <span>- ₹{pointsToRedeem.toFixed(2)}</span>
                </div>
              )}
              {giftCardAmount > 0 && (
                <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                  <span>Gift Card ({appliedGiftCard.code})</span>
                  <span>- ₹{giftCardAmount.toFixed(2)}</span>
                </div>
              )}
              {walletAmountUsed > 0 && (
                <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                  <span>Hills Wallet</span>
                  <span>- ₹{walletAmountUsed.toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
          <div className="border-t pt-4 flex justify-between font-bold text-lg">
            <span>Total</span>
            <span>₹{total.toFixed(2)}</span>
          </div>
          <div className="flex flex-col gap-1.5 mt-4 pt-4 border-t text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <FiTruck className="text-brand shrink-0" /> Free shipping on every order, no minimum
            </span>
            <span className="flex items-center gap-1.5">
              <FiShield className="text-brand shrink-0" /> Secure checkout via Stripe or Razorpay
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
