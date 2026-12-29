// Ownership: Member 1 (project owner) — UI/UX.
//
// Privacy notice in plain words. It describes what this site actually stores
// and sends (services/orderService.ts, providers/cart, lib/map.ts,
// lib/geocode.ts). Keep it in step with the code when that changes.
import { Link } from "react-router-dom";

import { BRAND } from "../config/brand";
import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../config/restaurant";
import "./InfoPage.css";

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "When you order",
    body: [
      "We ask for your name and phone number so the kitchen and rider can reach you about the order. For delivery we also ask for your address and a pin on the map, so the rider can find you.",
      "The rider sees your name, phone and address only once they have taken your order.",
    ],
  },
  {
    title: "If you pay online",
    body: [
      "You type your card on PayHere's own page. We never see the card number. We send PayHere your name, phone, email, address and the amount, and it tells us whether the payment went through.",
    ],
  },
  {
    title: "When you book a table",
    body: [
      "We keep the date, time, number of guests and any note you add, such as an allergy or a high chair. Our floor staff see this on the evening of your booking.",
    ],
  },
  {
    title: "If you make an account",
    body: [
      "We keep your name, email, phone number and username, and a scrambled version of your password that nobody can read back. We only email you codes: to check your address, or to choose a new password.",
      "Orders you make while signed in stay with your account, so you can see them again on another device.",
      "While you're signed in, one cookie keeps you signed in. It lasts until you close the browser or 12 hours pass, or 30 days if you tick Remember me.",
    ],
  },
  {
    title: "Kept in your browser",
    body: [
      "Your basket, a random guest number and your last few orders are saved in this browser, so you can find an order again without an account. After you order, your name, phone and address stay here too, so you don't have to type them next time. Signing out removes those details and your saved orders, and clearing your browser's site data removes everything.",
      "We don't use advertising or tracking cookies.",
    ],
  },
  {
    title: "Maps",
    body: [
      "Maps are drawn with OpenStreetMap. When you drop a pin, its position is sent to OpenStreetMap's address search to fill in the street name. To draw the route and work out the time, your pin and the rider's position are sent to OSRM, a public route service, without your name. Your browser asks before sharing your location, and you can always tap the map instead.",
      "While your delivery is on the way, the rider's phone shares its position so you can follow it. That stops when the order is delivered.",
    ],
  },
  {
    title: "Who sees it",
    body: [
      "Only the restaurant's own team. We don't sell your details. PayHere gets what it needs for an online payment, and only the map services above get a location.",
      "Orders and bookings stay in our records until you ask us to remove them.",
    ],
  },
];

export function PrivacyPage() {
  return (
    <>
      <title>{`Privacy · ${BRAND.name}`}</title>
      <article className="info container">
        <header className="info__head">
          <p className="label info__eyebrow">Privacy</p>
          <h1 className="info__title">What we keep, and why</h1>
          <p className="info__lead">The short version: only what we need to cook your food and get it to you.</p>
        </header>

        {SECTIONS.map((section) => (
          <section key={section.title} className="info__section info__narrow">
            <h2 className="info__heading">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}

        <section className="info__section info__narrow">
          <h2 className="info__heading">Questions, or want something removed?</h2>
          <p>
            Call us on{" "}
            <a className="link-draw numerals" href={RESTAURANT_PHONE_LINK}>
              {RESTAURANT_PHONE}
            </a>{" "}
            and we'll tell you what we hold about you, correct it or delete it. Booked a table? You can cancel it yourself
            from <Link className="link-draw" to="/bookings">My bookings</Link>.
          </p>
        </section>
      </article>
    </>
  );
}
