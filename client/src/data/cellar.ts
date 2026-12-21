// Ownership: Member 1 (project owner) — UI/UX.
//
// The cellar collection (/cellar): the bottles and jugs a guest can ask us to
// have waiting at their table. Reserved with the booking, paid for on the
// night. Not every bottle we hold, just the ones worth showing.
// ASSUMED: names, vintages and prices are placeholders until the bar
// manager signs off the real list.
import arrackAged from "../assets/photos/cellar-arrack-aged.webp";
import arrackAged600 from "../assets/photos/cellar-arrack-aged-600.webp";
import arrackDark from "../assets/photos/cellar-arrack-dark.webp";
import arrackDark600 from "../assets/photos/cellar-arrack-dark-600.webp";
import arrackSmoke from "../assets/photos/cellar-arrack-smoke.webp";
import arrackSmoke600 from "../assets/photos/cellar-arrack-smoke-600.webp";
import barolo from "../assets/photos/cellar-barolo.webp";
import barolo600 from "../assets/photos/cellar-barolo-600.webp";
import champagne from "../assets/photos/cellar-champagne.webp";
import champagne600 from "../assets/photos/cellar-champagne-600.webp";
import hibiscus from "../assets/photos/cellar-hibiscus.webp";
import hibiscus600 from "../assets/photos/cellar-hibiscus-600.webp";
import kingCoconut from "../assets/photos/cellar-king-coconut.webp";
import kingCoconut600 from "../assets/photos/cellar-king-coconut-600.webp";
import limeGinger from "../assets/photos/cellar-lime-ginger.webp";
import limeGinger600 from "../assets/photos/cellar-lime-ginger-600.webp";
import malt from "../assets/photos/cellar-malt.webp";
import malt600 from "../assets/photos/cellar-malt-600.webp";
import rioja from "../assets/photos/cellar-rioja.webp";
import rioja600 from "../assets/photos/cellar-rioja-600.webp";
import rows from "../assets/photos/cellar-rows.webp";
import rows800 from "../assets/photos/cellar-rows-800.webp";
import sauternes from "../assets/photos/cellar-sauternes.webp";
import sauternes600 from "../assets/photos/cellar-sauternes-600.webp";
import uvaTea from "../assets/photos/cellar-uva-tea.webp";
import uvaTea600 from "../assets/photos/cellar-uva-tea-600.webp";
import type { Photo } from "./photos";

export type CellarShelf = "wine" | "cask" | "free";

export type CellarBottle = {
  id: string;
  shelf: CellarShelf;
  name: string;
  mark: string;
  from: string;
  note: string;
  /** What arrives at the table, e.g. "The bottle" or "A jug for four". */
  serve: string;
  price: number;
  photo: Photo;
};

export const CELLAR_SHELVES: { id: CellarShelf; name: string }[] = [
  { id: "wine", name: "Wine" },
  { id: "cask", name: "From the cask" },
  { id: "free", name: "Without alcohol" },
];

function shot(large: string, small: string, height: number, alt: string, credit: string): Photo {
  return { src: large, srcSet: `${small} 600w, ${large} 1200w`, width: 1200, height, alt, credit };
}

export const CELLAR_BACKDROP: Photo = {
  src: rows,
  srcSet: `${rows800} 800w, ${rows} 1920w`,
  width: 1920,
  height: 1080,
  alt: "",
  credit: "Joao Vitor Marcilio",
};

export const CELLAR_BOTTLES: CellarBottle[] = [
  {
    id: "barolo-2016",
    shelf: "wine",
    name: "Barolo",
    mark: "2016",
    from: "Piedmont, Italy",
    note: "We laid down six cases the year we opened. There are fewer now.",
    serve: "The bottle",
    price: 38500,
    photo: shot(barolo, barolo600, 1800, "Red wine swirling in a tall glass against a black background", "Shutter Speed"),
  },
  {
    id: "grower-champagne",
    shelf: "wine",
    name: "Grower Champagne",
    mark: "Brut",
    from: "Côte des Blancs, France",
    note: "From a family that grows its own grapes. Cold, dry and a little like fresh bread.",
    serve: "The bottle",
    price: 29000,
    photo: shot(champagne, champagne600, 1500, "Two flutes of champagne glowing gold in a dark room", "Sergei Tokarev"),
  },
  {
    id: "rioja-gran-reserva",
    shelf: "wine",
    name: "Rioja Gran Reserva",
    mark: "2012",
    from: "Rioja Alta, Spain",
    note: "Twelve years old and still soft. Good with anything from the clay pot.",
    serve: "The bottle",
    price: 24500,
    photo: shot(rioja, rioja600, 1800, "A glass of dark red wine on a table beside a lit candle", "Sahand Karwan"),
  },
  {
    id: "sauternes-2009",
    shelf: "wine",
    name: "Sauternes",
    mark: "2009",
    from: "Bordeaux, France",
    note: "Sweet and golden. Save it for the watalappan.",
    serve: "Half bottle",
    price: 18000,
    photo: shot(sauternes, sauternes600, 1800, "A glass of golden dessert wine beside a printed dinner menu", "Bundo Kim"),
  },
  {
    id: "coconut-arrack-12",
    shelf: "cask",
    name: "Coconut arrack",
    mark: "12 yrs",
    from: "Halmilla casks, Southern Province",
    note: "Our house spirit. Best neat, over one big piece of ice.",
    serve: "The bottle",
    price: 22000,
    photo: shot(arrackAged, arrackAged600, 1680, "Amber spirit over a clear sphere of ice in a cut-glass tumbler", "Stefanie Jockschat"),
  },
  {
    id: "smoked-arrack",
    shelf: "cask",
    name: "Smoked arrack",
    mark: "Old fashioned",
    from: "Made at your table",
    note: "Stirred down and smoked with rosemary under the glass. Worth watching.",
    serve: "Four glasses",
    price: 9500,
    photo: shot(arrackSmoke, arrackSmoke600, 1701, "A short cocktail over ice with a sprig of rosemary smoking beside it", "Ulvi Safari"),
  },
  {
    id: "lakeside-sour",
    shelf: "cask",
    name: "Lakeside sour",
    mark: "House",
    from: "Arrack, kithul and lime",
    note: "The drink people ask about most. Sharp first, then a dark, smoky sweetness.",
    serve: "Four glasses",
    price: 8500,
    photo: shot(arrackDark, arrackDark600, 1797, "A dark cocktail on a wooden bar in a single beam of light", "Jakub Dziubak"),
  },
  {
    id: "speyside-18",
    shelf: "cask",
    name: "Speyside single malt",
    mark: "18 yrs",
    from: "Scotland",
    note: "Only one bottle is ever open. Ask for it neat, with a drop of water on the side.",
    serve: "The bottle",
    price: 64000,
    photo: shot(malt, malt600, 1800, "A glass of whisky on a dark table, lit from the side", "Rick Barrett"),
  },
  {
    id: "king-coconut",
    shelf: "free",
    name: "King coconut",
    mark: "Fresh",
    from: "From the south coast",
    note: "Cut open at the table, straw in. Nothing added.",
    serve: "Four nuts",
    price: 2400,
    photo: shot(kingCoconut, kingCoconut600, 1800, "Hands holding a green king coconut with a straw in it", "Derek Story"),
  },
  {
    id: "lime-ginger-cooler",
    shelf: "free",
    name: "Lime and ginger cooler",
    mark: "Jug",
    from: "Fresh ginger, lime, soda",
    note: "Sharp enough to wake you up after a long day.",
    serve: "A jug for four",
    price: 3200,
    photo: shot(limeGinger, limeGinger600, 1800, "A tall green drink with mint and two straws on a wooden board", "Abhishek Hajare"),
  },
  {
    id: "hibiscus-lemon",
    shelf: "free",
    name: "Hibiscus and lemon",
    mark: "Jug",
    from: "From the garden",
    note: "Deep pink and not too sweet. Children love the colour.",
    serve: "A jug for four",
    price: 3200,
    photo: shot(hibiscus, hibiscus600, 1800, "A pink drink with ice and a slice of lemon", "Paige Ledford"),
  },
  {
    id: "uva-first-flush",
    shelf: "free",
    name: "Uva highland tea",
    mark: "1st flush",
    from: "Uva, Sri Lanka",
    note: "The first picking of the year. Brewed in a pot, poured into glass.",
    serve: "A pot for four",
    price: 2200,
    photo: shot(uvaTea, uvaTea600, 1800, "A cup of dark amber tea on a saucer in warm low light", "Yana Gorbunova"),
  },
];

export function bottleById(id: string | null): CellarBottle | undefined {
  return id ? CELLAR_BOTTLES.find((bottle) => bottle.id === id) : undefined;
}

/** How the bottle reads on a booking, e.g. "Barolo 2016". Only ages and vintages are added. */
export function bottleLabel(bottle: CellarBottle): string {
  return /\d/.test(bottle.mark) ? `${bottle.name} ${bottle.mark}` : bottle.name;
}
