// Ownership: Member 1 (project owner) — UI/UX.
//
// Checkout. For delivery the pin comes first: dropping it (or "Use my
// location") fills in the street and area, but never replaces what the guest typed.
// We only deliver within DELIVERY_RADIUS_KM of the kitchen, all inside Colombo,
// so there is no district to fill in.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { PinPicker } from "../components/map/LiveMap";
import { SplitReveal } from "../components/motion/SplitReveal";
import { ArrowIcon } from "../components/ui/icons";
import { BRAND } from "../config/brand";
import { DELIVERY_RADIUS_KM, RESTAURANT_LOCATION } from "../config/restaurant";
import { fillAddress, isOnStreet } from "../lib/fillAddress";
import { lookUpAddress, type FoundAddress } from "../lib/geocode";
import { distanceInMetres } from "../lib/map";
import { formatLkr } from "../lib/price";
import { useCharges } from "../lib/useCharges";
import { useCart } from "../providers/cart";
import { describeFailure } from "../services/api";
import { placeOrder } from "../services/orderService";
import { openPaymentPage, startPayment } from "../services/paymentService";
import { useSession } from "../services/session";
import type { CheckoutDetails, LatLng } from "../types/order";
import {
  checkoutKeyFor,
  keepAfterOrder,
  keepDraft,
  recallCheckout,
  type CheckoutForm,
} from "./checkout/checkoutMemory";
import "./checkout/Checkout.css";

type Form = CheckoutForm;

const START: Form = {
  orderType: "delivery",
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  addressLine1: "",
  city: "",
  deliveryInstructions: "",
  paymentMethod: "cash",
  notes: "",
};

const OUTSIDE_AREA = `We only deliver within ${DELIVERY_RADIUS_KM} km of the restaurant, inside Colombo. Move the pin, or choose Collect it.`;

const isOutsideArea = (pin: LatLng) => distanceInMetres(RESTAURANT_LOCATION, pin) > DELIVERY_RADIUS_KM * 1000;

type Lookup = "idle" | "looking" | "found" | "kept" | "missed";

const LOOKUP_TEXT: Record<Lookup, string> = {
  idle: "Drop a pin so your rider can find you. We'll fill in the address from it.",
  looking: "Finding the street…",
  found: "We filled in the street from the pin. Add your house number, and drag the pin if it's not quite right.",
  kept: "Got the pin. We kept the address you typed.",
  missed: "We couldn't find a street name there. Please type it in below.",
};

type Field = "customerName" | "customerPhone" | "pin" | "addressLine1" | "city" | "customerEmail";
type FieldErrors = Partial<Record<Field, string>>;

// In page order, so the first problem is the one we move to.
const FIELD_ORDER: Field[] = ["customerName", "customerPhone", "pin", "addressLine1", "city", "customerEmail"];

function checkForm(form: Form, pin: LatLng | undefined): FieldErrors {
  const errors: FieldErrors = {};
  if (form.customerName.trim().length < 2) errors.customerName = "Please add your name.";
  if (!/^\+?[0-9\s-]{7,20}$/.test(form.customerPhone.trim())) errors.customerPhone = "Please add a phone number we can call.";
  if (form.orderType === "delivery") {
    if (!pin) errors.pin = "Please drop a pin on the map so your rider can find you.";
    else if (isOutsideArea(pin)) errors.pin = OUTSIDE_AREA;
    if (form.addressLine1.trim().length < 3) errors.addressLine1 = "Please add your street address.";
    if (form.city.trim().length < 2) errors.city = "Please add your area or town.";
  }
  if (form.paymentMethod === "online" && !/^\S+@\S+\.\S+$/.test(form.customerEmail?.trim() ?? "")) {
    errors.customerEmail = "Please add an email address for your receipt.";
  }
  return errors;
}

function FieldError({ field, errors }: { field: Field; errors: FieldErrors }) {
  if (!errors[field]) return null;
  return (
    <span id={`${field}-error`} className="checkout__field-error">
      {errors[field]}
    </span>
  );
}

const invalidProps = (field: Field, errors: FieldErrors) =>
  errors[field] ? { "aria-invalid": true, "aria-describedby": `${field}-error` } : {};

export function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, count, estimate, unavailable, repriced, refresh, setOpen, toOrderDraft, clear } = useCart();
  const session = useSession();
  const charges = useCharges();
  const deliveryFee = charges?.deliveryFee ?? null;
  const [remembered] = useState(recallCheckout);
  const [form, setForm] = useState<Form>({ ...START, ...remembered?.form });
  const [pin, setPin] = useState<LatLng | undefined>(remembered?.pin);
  const [locating, setLocating] = useState(false);
  const [lookup, setLookup] = useState<Lookup>("idle");
  const lookupRef = useRef<AbortController | null>(null);
  const lastFill = useRef({ addressLine1: "", city: "" });
  // What is in the form when the street name arrives, a moment after the pin.
  const typedRef = useRef(form);
  const [pinStreet, setPinStreet] = useState<FoundAddress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [filledFrom, setFilledFrom] = useState<string | null>(null);

  // A signed-in guest doesn't type their name and phone again.
  const account = session.status === "signed-in" && session.user.role === "customer" ? session.user : null;
  if (account && filledFrom !== account.id) {
    setFilledFrom(account.id);
    setForm((current) => ({
      ...current,
      customerName: current.customerName || account.name,
      customerPhone: current.customerPhone || account.phone,
      customerEmail: current.customerEmail || account.email,
    }));
  }

  const ordered = useRef(false);
  useEffect(() => {
    typedRef.current = form;
    if (!ordered.current) keepDraft({ form, pin });
  }, [form, pin]);

  useEffect(() => void refresh(), [refresh]);

  const clearError = (...fields: Field[]) =>
    setFieldErrors((current) => {
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });

  const update = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (FIELD_ORDER.includes(key as Field)) clearError(key as Field);
  };

  // Called once per drop (a tap, the end of a drag, or "Use my location"), never mid-drag.
  const choosePin = (at: LatLng) => {
    setPin(at);
    setError(null);
    if (isOutsideArea(at)) setFieldErrors((current) => ({ ...current, pin: OUTSIDE_AREA }));
    else clearError("pin");

    lookupRef.current?.abort();
    const controller = new AbortController();
    lookupRef.current = controller;
    setLookup("looking");
    setPinStreet(null);
    lookUpAddress(at, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        if (!found) return setLookup("missed");
        const before = lastFill.current;
        lastFill.current = { addressLine1: found.street, city: found.area };
        setForm((current) => {
          const { addressLine1, city } = fillAddress(current, before, found);
          return { ...current, addressLine1, city };
        });
        setPinStreet(found);
        if (found.street) clearError("addressLine1");
        if (found.area) clearError("city");
        const filled = fillAddress(typedRef.current, before, found).addressLine1 === found.street;
        setLookup(filled ? "found" : found.street || typedRef.current.addressLine1 ? "kept" : "missed");
      })
      .catch(() => {
        if (!controller.signal.aborted) setLookup("missed");
      });
  };

  const findMe = () => {
    if (!("geolocation" in navigator)) {
      setError("This browser can't share your location. Tap the map instead.");
      return;
    }
    setLocating(true);
    setError(null);

    // GPS first. If that is slow or has no fix (common indoors and on laptops), try once more with Wi-Fi accuracy.
    const ask = (precise: boolean) =>
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocating(false);
          choosePin({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        (problem) => {
          if (precise && problem.code !== problem.PERMISSION_DENIED) {
            ask(false);
            return;
          }
          setLocating(false);
          setError(
            problem.code === problem.PERMISSION_DENIED
              ? "Location is blocked for this site. Allow it in your browser settings, or tap the map where we should bring it."
              : "We couldn't find your location. Tap the map where we should bring it.",
          );
        },
        precise ? { enableHighAccuracy: true, timeout: 10000 } : { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
      );

    ask(true);
  };

  const pinDiffers = pinStreet !== null && !isOnStreet(form.addressLine1, pinStreet.street);

  // The guest's own choice to replace what they typed.
  const takePinAddress = () => {
    if (!pinStreet) return;
    setForm((current) => ({ ...current, addressLine1: pinStreet.street, city: pinStreet.area || current.city }));
    clearError("addressLine1", "city");
    document.getElementById("checkout-addressLine1")?.focus();
  };

  // A remembered "Pay online" only counts while the restaurant offers it.
  const paymentMethod = form.paymentMethod === "online" && !charges?.onlinePayment ? "cash" : form.paymentMethod;
  const paysOnline = paymentMethod === "online";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = checkForm({ ...form, paymentMethod }, pin);
    setFieldErrors(problems);
    const first = FIELD_ORDER.find((field) => problems[field]);
    if (first) {
      setError(null);
      document.getElementById(`checkout-${first}`)?.focus();
      return;
    }
    if (unavailable.size > 0) {
      setError("Something in your order can't be made right now. Take it out under Change something, then place the order.");
      return;
    }

    const details: CheckoutDetails = {
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      orderType: form.orderType,
      paymentMethod,
      customerEmail: paysOnline ? form.customerEmail?.trim() : undefined,
      notes: form.notes.trim() || undefined,
      deliveryAddress:
        form.orderType === "delivery"
          ? {
              addressLine1: form.addressLine1.trim(),
              city: form.city.trim(),
              district: "Colombo",
              deliveryInstructions: form.deliveryInstructions.trim() || undefined,
              location: pin,
            }
          : undefined,
    };

    setSending(true);
    setError(null);
    try {
      const draft = toOrderDraft();
      const saved = await placeOrder(draft, details, checkoutKeyFor({ draft, details }), totalKnown ? total : undefined);
      ordered.current = true;
      keepAfterOrder({ form, pin });
      // If PayHere can't be opened now, the tracking page has its own Pay now button.
      const payment = paysOnline ? await startPayment(saved.trackingToken).catch(() => null) : null;
      clear();
      // Wait for the move, so Back from PayHere lands on the order and not on an empty checkout.
      await navigate(`/track/${saved.orderNumber}`, { replace: paysOnline });
      if (payment) openPaymentPage(payment);
    } catch (failure) {
      const reason = describeFailure(failure);
      setError(
        reason.kind === "unreachable"
          ? "We lost the connection before the kitchen answered. Press the button again: the same order is never made twice."
          : reason.message,
      );
      // A price or a dish changed: show the order as it stands now.
      if (reason.kind === "rejected" && reason.status === 409) await refresh();
      setSending(false);
    }
  };

  const isDelivery = form.orderType === "delivery";
  const total = isDelivery && deliveryFee !== null ? estimate + deliveryFee : estimate;
  // Until the delivery charge arrives, the button doesn't promise an amount.
  const totalKnown = !isDelivery || deliveryFee !== null;

  if (lines.length === 0) {
    return (
      <>
        <title>{`Checkout · ${BRAND.name}`}</title>
        <section className="checkout checkout--empty container">
          <h1 className="checkout__title">Your basket is empty</h1>
          <p className="checkout__lead">Pick a few dishes from the menu first.</p>
          <Link className="button" to="/menu">
            See the menu <ArrowIcon className="button__arrow" />
          </Link>
        </section>
      </>
    );
  }

  return (
    <>
      <title>{`Checkout · ${BRAND.name}`}</title>
      <section className="checkout container">
        <header className="checkout__head">
          <p className="label checkout__eyebrow">Checkout</p>
          <SplitReveal as="h1" by="words" immediate delay={0.1} className="checkout__title">
            Your order details
          </SplitReveal>
        </header>

        <form className="checkout__form" onSubmit={submit} noValidate>
          <fieldset className="checkout__group">
            <legend className="label checkout__legend">How would you like it?</legend>
            <div className="checkout__choices">
              <label className="checkout__choice">
                <input
                  type="radio"
                  name="orderType"
                  checked={isDelivery}
                  onChange={() => update("orderType", "delivery")}
                />
                <span>
                  <strong>Delivery</strong>
                  <small>To your door, about 45 min</small>
                </span>
              </label>
              <label className="checkout__choice">
                <input
                  type="radio"
                  name="orderType"
                  checked={!isDelivery}
                  onChange={() => {
                    update("orderType", "takeaway");
                    setError(null);
                    clearError("pin", "addressLine1", "city");
                  }}
                />
                <span>
                  <strong>Collect it</strong>
                  <small>From the counter, about 25 min</small>
                </span>
              </label>
            </div>
            <p className="checkout__area-note">We start cooking as soon as you order.</p>
          </fieldset>

          <fieldset className="checkout__group">
            <legend className="label checkout__legend">Your details</legend>
            <div className="checkout__row">
              <label className="checkout__field">
                <span className="label checkout__field-label">Name</span>
                <input
                  id="checkout-customerName"
                  className="checkout__input"
                  {...invalidProps("customerName", fieldErrors)}
                  autoComplete="name"
                  value={form.customerName}
                  onChange={(event) => update("customerName", event.target.value)}
                />
                <FieldError field="customerName" errors={fieldErrors} />
              </label>
              <label className="checkout__field">
                <span className="label checkout__field-label">Phone</span>
                <input
                  id="checkout-customerPhone"
                  className="checkout__input"
                  {...invalidProps("customerPhone", fieldErrors)}
                  type="tel"
                  autoComplete="tel"
                  placeholder="077 123 4567"
                  value={form.customerPhone}
                  onChange={(event) => update("customerPhone", event.target.value)}
                />
                <FieldError field="customerPhone" errors={fieldErrors} />
              </label>
            </div>
          </fieldset>

          {isDelivery && (
            <fieldset className="checkout__group">
              <legend className="label checkout__legend">Where to?</legend>
              <div
                id="checkout-pin"
                className="checkout__pin"
                tabIndex={-1}
                data-invalid={fieldErrors.pin ? "true" : undefined}
                aria-describedby={fieldErrors.pin ? "pin-error" : undefined}
              >
                <div className="checkout__pin-head">
                  <p className="checkout__pin-text" aria-live="polite">
                    {LOOKUP_TEXT[lookup]}
                  </p>
                  <button type="button" className="button button--ghost" onClick={findMe} disabled={locating}>
                    {locating ? "Finding you…" : "Use my location"}
                  </button>
                </div>
                <PinPicker
                  value={pin}
                  onChange={choosePin}
                  area={{ center: RESTAURANT_LOCATION, radiusMetres: DELIVERY_RADIUS_KM * 1000 }}
                />
                <FieldError field="pin" errors={fieldErrors} />
                <p className="checkout__area-note">The dotted circle is where we deliver, about {DELIVERY_RADIUS_KM} km around the restaurant.</p>
              </div>

              <label className="checkout__field">
                <span className="label checkout__field-label">Street address</span>
                <input
                  id="checkout-addressLine1"
                  className="checkout__input"
                  {...invalidProps("addressLine1", fieldErrors)}
                  autoComplete="address-line1"
                  value={form.addressLine1}
                  onChange={(event) => update("addressLine1", event.target.value)}
                />
                <FieldError field="addressLine1" errors={fieldErrors} />
              </label>
              {pinDiffers && (
                <p className="checkout__pin-differs" role="status">
                  Your pin is on {pinStreet.street}. Move the pin if that's not where you are, or{" "}
                  <button type="button" className="link-draw" onClick={takePinAddress}>
                    use {pinStreet.street}
                  </button>
                  .
                </p>
              )}
              <label className="checkout__field">
                <span className="label checkout__field-label">Area or town</span>
                <input
                  id="checkout-city"
                  className="checkout__input"
                  {...invalidProps("city", fieldErrors)}
                  autoComplete="address-level2"
                  placeholder="Kollupitiya, Colombo 03"
                  value={form.city}
                  onChange={(event) => update("city", event.target.value)}
                />
                <FieldError field="city" errors={fieldErrors} />
              </label>

              <label className="checkout__field">
                <span className="label checkout__field-label">
                  For the rider <span className="checkout__optional">(optional)</span>
                </span>
                <input
                  className="checkout__input"
                  placeholder="Gate code, landmark, floor"
                  value={form.deliveryInstructions}
                  onChange={(event) => update("deliveryInstructions", event.target.value)}
                />
              </label>
            </fieldset>
          )}

          <fieldset className="checkout__group">
            <legend className="label checkout__legend">Paying</legend>
            <div className="checkout__choices">
              <label className="checkout__choice">
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === "cash"}
                  onChange={() => update("paymentMethod", "cash")}
                />
                <span>
                  <strong>Cash</strong>
                  <small>{isDelivery ? "Pay the rider" : "Pay at the counter"}</small>
                </span>
              </label>
              <label className="checkout__choice">
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === "card"}
                  onChange={() => update("paymentMethod", "card")}
                />
                <span>
                  <strong>Card</strong>
                  <small>{isDelivery ? "Tap on the rider's machine" : "Tap at the counter"}</small>
                </span>
              </label>
              {charges?.onlinePayment && (
                <label className="checkout__choice checkout__choice--wide">
                  <input
                    type="radio"
                    name="payment"
                    checked={paysOnline}
                    onChange={() => update("paymentMethod", "online")}
                  />
                  <span>
                    <strong>Pay online</strong>
                    <small>By card on PayHere's page, before we start cooking</small>
                  </span>
                </label>
              )}
            </div>
            {paysOnline && (
              <label className="checkout__field">
                <span className="label checkout__field-label">Email for your receipt</span>
                <input
                  id="checkout-customerEmail"
                  className="checkout__input"
                  {...invalidProps("customerEmail", fieldErrors)}
                  type="email"
                  autoComplete="email"
                  value={form.customerEmail ?? ""}
                  onChange={(event) => update("customerEmail", event.target.value)}
                />
                <FieldError field="customerEmail" errors={fieldErrors} />
              </label>
            )}
          </fieldset>

          <label className="checkout__field">
            <span className="label checkout__field-label">
              For the kitchen <span className="checkout__optional">(optional)</span>
            </span>
            <textarea
              className="checkout__input checkout__notes"
              rows={2}
              placeholder="Allergies, less spice, no onion"
              value={form.notes}
              onChange={(event) => update("notes", event.target.value)}
            />
          </label>

          <div className="checkout__bar">
            {error && (
              <p className="checkout__error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="button checkout__submit" disabled={sending} aria-busy={sending}>
              {sending ? (
                paysOnline ? "Opening PayHere…" : "Sending to the kitchen…"
              ) : (
                <span>
                  {paysOnline ? "Continue to payment" : "Place order"}
                  {totalKnown && <span className="button__price numerals"> · {formatLkr(total)}</span>}
                </span>
              )}
            </button>
          </div>
          <p className="checkout__privacy">
            We use your name, phone and address only to make and bring this order.{" "}
            <Link className="link-draw" to="/privacy">
              How we look after them
            </Link>
          </p>
        </form>

        <aside className="checkout__summary" data-surface="dark" aria-label="Your order">
          <p className="label checkout__summary-title">Your order, {count === 1 ? "1 dish" : `${count} dishes`}</p>
          <ul className="checkout__lines" role="list">
            {lines.map((line) => (
              <li key={line.key} className="checkout__line">
                <span className="checkout__line-qty numerals">{line.quantity}×</span>
                <span className="checkout__line-name">
                  {line.name}
                  {line.optionNames.length > 0 && <small>{line.optionNames.join(", ")}</small>}
                  {unavailable.has(line.key) ? (
                    <small className="checkout__line-alert">Can't be ordered right now</small>
                  ) : (
                    repriced.has(line.key) && <small className="checkout__line-alert">The price has changed</small>
                  )}
                </span>
                <span className="numerals">{formatLkr(line.unitEstimate * line.quantity)}</span>
              </li>
            ))}
          </ul>
          {isDelivery && (
            <>
              <p className="checkout__charge">
                <span>Dishes</span>
                <span className="numerals">{formatLkr(estimate)}</span>
              </p>
              <p className="checkout__charge">
                <span>Delivery</span>
                <span className="numerals">
                  {deliveryFee === null ? "Checking…" : deliveryFee === 0 ? "Free" : formatLkr(deliveryFee)}
                </span>
              </p>
            </>
          )}
          <p className="checkout__total">
            <span>Total</span>
            <span className="numerals">{formatLkr(total)}</span>
          </p>
          <p className="checkout__note">
            {paysOnline
              ? "You pay the full amount on PayHere's page next."
              : isDelivery
                ? "Nothing to pay now. You pay the rider when your food arrives."
                : "Nothing to pay now. You pay at the counter when you collect."}
          </p>
          <button type="button" className="checkout__back link-draw" onClick={() => setOpen(true)}>
            Change something
          </button>
        </aside>
      </section>
    </>
  );
}
