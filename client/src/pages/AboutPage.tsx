// Ownership: Member 1 (project owner) — UI/UX.
//
// About the restaurant: how it started, the kitchen, where things come from.
// ASSUMED: the story and the sourcing are demo copy for this project.
// Confirm with the owners.
import { Link } from "react-router-dom";

import { Photo } from "../components/ui/Photo";
import { SplitReveal } from "../components/motion/SplitReveal";
import { BRAND } from "../config/brand";
import { RESTAURANT_ADDRESS } from "../config/restaurant";
import { PHOTOS } from "../data/photos";
import "./InfoPage.css";

const KITCHEN: { title: string; text: string }[] = [
  {
    title: "Spices",
    text: "Cinnamon comes from Galle, pepper and cloves from a grower near Matale, and the chillies from the Jaffna side when they're in season. We roast and grind the curry powders here, a few days' worth at a time, so they still smell of something when they reach the pot.",
  },
  {
    title: "Coconut",
    text: "Coconuts are scraped in the kitchen every morning for milk, sambol and pol roti. The tins in the store room are for when a delivery is late, which it sometimes is.",
  },
  {
    title: "Fish",
    text: "Someone from the kitchen goes to the market every morning. What they find decides the fish curry and the specials, so the board changes more than the printed menu does.",
  },
  {
    title: "The oven",
    text: "The wood oven was built for the pizzas, but it ends up roasting aubergines for the moju, blistering chillies and finishing the crab. We light it before we open and it burns until we close, so you can have a pizza at any time of day.",
  },
];

export function AboutPage() {
  return (
    <>
      <title>{`About · ${BRAND.name}`}</title>
      <article className="info container">
        <header className="info__head">
          <p className="label info__eyebrow">About</p>
          <SplitReveal as="h1" by="words" immediate delay={0.15} className="info__title">
            A kitchen by the lake
          </SplitReveal>
          <p className="info__lead">
            We opened Lakeside because we were tired of eating our grandmothers' cooking only on Sundays.
          </p>
        </header>

        <div className="info__split">
          <div className="info__text">
            <p>
              The first menu fitted on one page. Crab curry the way it's made in Jaffna, black pork from the hill
              country, and hoppers that came off the pan faster than we could carry them. Most of it is still there.
            </p>
            <p>
              The kitchen is small and loud. Most of our cooks learned at home, from a mother or an aunt, long before
              they worked anywhere else. When a regular asks for something that isn't on the menu, they usually make it
              anyway.
            </p>
            <p>
              The room came later. We wanted somewhere you could sit through a sunset without anyone bringing the bill,
              so we put the tables by the windows and kept the walls plain. The lake does the rest.
            </p>
          </div>
          <Photo photo={PHOTOS.kitchenClayPot} className="info__photo" sizes="(min-width: 60rem) 40vw, 100vw" />
        </div>

        <section aria-labelledby="kitchen-title" className="info__section">
          <h2 id="kitchen-title" className="info__heading">
            Where it comes from
          </h2>
          <dl className="info__list">
            {KITCHEN.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="visit-title" className="info__section">
          <h2 id="visit-title" className="info__heading">
            Visit
          </h2>
          <p>{RESTAURANT_ADDRESS}</p>
          <div className="info__actions">
            <Link className="button" to="/reserve">
              Book a table
            </Link>
            <Link className="button button--ghost" to="/menu">
              See the menu
            </Link>
          </div>
        </section>

      </article>
    </>
  );
}
