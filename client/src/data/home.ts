// Ownership: Member 1 (project owner) — UI/UX.
//
// Home page content. Service times mirror server/src/modules/menu/mealSchedule.ts
// (Asia/Colombo). Prices are ASSUMED placeholders until the menu API exists;
// they are display-only and never sent to the server.
//
// Copy rules (see DESIGN.md, "Content"):
// - Each dish is named in one place only. The meals, the signatures, the
//   larder and the bar never list the same thing twice.
// - Name the thing itself (San Marzano tomatoes, not "the finest
//   ingredients"). Short, factual sentences; sensory words only where earned.
// - A premium restaurant, written in plain English: no "authentic", no
//   "journey", no lessons about where a dish comes from. Dishes have English
//   names (the menu's own, services/mock/menuMock.ts).
// - The restaurant is beside the lake, not on it: window tables and a
//   terrace with a lake view. Never "on the water".
// - ASSUMED marks content the owners must confirm before launch.
import { PHOTOS, type Photo } from "./photos";

export type SpiceLevel = 0 | 1 | 2 | 3 | 4;

export const SPICE_LEVELS: { level: SpiceLevel; name: string; note: string }[] = [
  { level: 0, name: "No heat", note: "No chilli at all. Fine for children" },
  { level: 1, name: "Mild", note: "Gentle. A dish may still have a little chilli in it" },
  { level: 2, name: "Medium", note: "About as hot as most Sri Lankan home cooking" },
  { level: 3, name: "Hot", note: "Plenty of roasted chilli" },
  { level: 4, name: "Extra hot", note: "Bird's eye chilli. Very hot, even by Sri Lankan standards" },
];

/* ---------------------------------------------------------------- Story */

/** ASSUMED: the room, the tasting menu, the cellar and the service promises. */
export const STORY = {
  title: "Sri Lankan food, cooked by the lake in Colombo.",
  paragraphs: [
    "We're a few steps from the lake in Colombo, in a long room with tall windows on the water side. Book a window table for around six and you'll see the sun go down over the water while you eat.",
    "Our fish comes from the morning market, so some dishes change with what came in that day. We make our own stocks and bake our own bread. If you can't decide, the chef's tasting menu is seven courses, and we can pair a wine with each one.",
  ],
} as const;

export const PRINCIPLES: { title: string; text: string }[] = [
  {
    title: "Bought this morning",
    text: "We buy fish, vegetables and fruit at the market every morning, and we don't keep them overnight.",
  },
  {
    title: "Made from scratch",
    text: "We make our own stocks, sauces, bread and ice cream instead of buying them in.",
  },
  {
    title: "Your table, for as long as you booked",
    text: "You choose how long to stay when you book, up to four hours, and the table is yours for all of it. Nobody will hurry you out.",
  },
  {
    title: "Tell us what you need",
    text: "If you have an allergy, or need a high chair or a quieter table, add it to your booking and we'll have it ready.",
  },
];

/* ---------------------------------------------------------------- The day */

export type MealDish = { name: string; note: string };

export type Service = {
  id: "breakfast" | "lunch" | "dinner" | "all_day";
  name: string;
  hours: string;
  /** One line on what the kitchen is like at this hour. */
  intro: string;
  /** Three dishes that belong to this meal only. */
  dishes: MealDish[];
  photo: Photo;
};

export const SERVICES: Service[] = [
  {
    id: "breakfast",
    name: "Breakfast",
    hours: "8.00 – 11.00",
    intro: "Hoppers, kiribath and milk tea from eight o'clock.",
    dishes: [
      { name: "Coconut milk rice", note: "cut into diamonds, with a sharp onion and chilli relish" },
      { name: "Masala dosa", note: "a crisp crêpe around spiced potato, with sambar" },
      { name: "String hoppers", note: "steamed rice-noodle nests with a mild coconut milk curry" },
    ],
    photo: PHOTOS.breakfastHoppers,
  },
  {
    id: "lunch",
    name: "Lunch",
    hours: "11.30 – 15.00",
    intro: "Rice and curry, with the curries picked from that morning's market.",
    dishes: [
      { name: "Red rice & five curries", note: "whatever the market gave us today" },
      { name: "Seer fish in coconut milk", note: "poached gently with green chilli and pandan" },
      { name: "Chicken biryani", note: "sealed with ghee, with raita and mint chutney" },
    ],
    photo: PHOTOS.lunchRiceAndCurry,
  },
  {
    id: "dinner",
    name: "Dinner",
    hours: "17.00 – 23.55",
    intro: "Kottu, hoppers and the wok dishes, until 23.55.",
    dishes: [
      { name: "Devilled prawns", note: "wok-tossed with onion, peppers and a sweet-hot chilli sauce" },
      { name: "Dry-fried mutton", note: "with fennel, roasted spice and curry leaves" },
      { name: "Egg hoppers", note: "crisp at the rim, soft in the bowl" },
    ],
    photo: PHOTOS.dinnerDarkBowl,
  },
  {
    id: "all_day",
    name: "All day",
    hours: "8.00 – 23.55",
    intro: "Short eats, sweets and drinks, any time we're open.",
    dishes: [
      { name: "Prawn lentil fritters", note: "crisp, with a whole prawn pressed on top" },
      { name: "Fish cutlets", note: "spiced mackerel, crumbed and fried" },
      { name: "Love cake", note: "semolina, cashew and rosewater; good with a pot of tea" },
    ],
    photo: PHOTOS.allDayWattalappam,
  },
];

/* ---------------------------------------------------------------- Signatures */

export type Signature = {
  id: string;
  /** Which meal's menu it is on (absent: served all day). */
  meal?: "breakfast" | "lunch" | "dinner";
  name: string;
  description: string;
  /** Whole rupees, display only. */
  price: number;
  spice: SpiceLevel;
  vegetarian: boolean;
  photo: Photo;
};

/** Photographs are stand-ins until the restaurant's own are shot. */
export const SIGNATURES: Signature[] = [
  {
    id: "jaffna-crab-curry",
    meal: "dinner",
    name: "Jaffna crab curry",
    description: "Lagoon crab cooked down with a dark roasted curry powder, tamarind and moringa leaves. Best eaten with your hands; we bring a finger bowl.",
    price: 3900,
    spice: 4,
    vegetarian: false,
    photo: PHOTOS.clayPotCurry,
  },
  {
    id: "black-pork-curry",
    meal: "dinner",
    name: "Black pork curry",
    description: "Pork belly braised dark with dried garcinia, roasted spices and black pepper until the sauce clings.",
    price: 2450,
    spice: 3,
    vegetarian: false,
    photo: PHOTOS.kitchenClayPot,
  },
  {
    id: "lamprais",
    meal: "lunch",
    name: "Banana leaf rice parcel",
    description: "Rice cooked in stock, little meatballs, caramelised onion relish and a boiled egg, wrapped in banana leaf and baked.",
    price: 2200,
    spice: 2,
    vegetarian: false,
    photo: PHOTOS.yellowRice,
  },
  {
    id: "seer-fish-white-curry",
    meal: "lunch",
    name: "Seer fish in coconut milk",
    description: "Seer fish poached in thick coconut milk with green chilli, pandan and fenugreek. Mild.",
    price: 2250,
    spice: 1,
    vegetarian: false,
    photo: PHOTOS.fishCurry,
  },
  {
    id: "polos-curry",
    meal: "lunch",
    name: "Young jackfruit curry",
    description: "Young jackfruit simmered for hours with roasted spices and coconut. Served with red rice.",
    price: 1650,
    spice: 2,
    vegetarian: true,
    photo: PHOTOS.breakfastSpread,
  },
  {
    id: "watalappan",
    name: "Coconut & jaggery custard",
    description: "Palm sugar and coconut custard, steamed with cardamom and nutmeg, served cold with cashews.",
    price: 750,
    spice: 0,
    vegetarian: true,
    photo: PHOTOS.caramelPudding,
  },
];

/** Link to the dish on the menu, opened at the meal it belongs to. */
export const signatureHref = (dish: Signature) => `/menu${dish.meal ? `?meal=${dish.meal}` : ""}#${dish.id}`;

/* ---------------------------------------------------------------- Occasions */

export type Occasion = { name: string; guests: string; note: string };

/** ASSUMED: the rooms and how many they hold. Prices stay with the events team. */
export const OCCASIONS: Occasion[] = [
  {
    name: "The chef's table",
    guests: "Up to 6 guests",
    note: "Six seats at the pass, close enough to feel the heat. The chef cooks in front of you and brings each course to the table.",
  },
  {
    name: "The Boathouse",
    guests: "Up to 14 guests",
    note: "Our private room at the end of the terrace, with water on three sides and a door you can close.",
  },
  {
    name: "The terrace",
    guests: "Up to 60 guests",
    note: "The whole terrace and its bar for one evening. Engagements, launches, the birthday that needs a crowd.",
  },
  {
    name: "Gift vouchers",
    guests: "Any amount",
    note: "A dinner by the lake for someone else. We post it, or hand it over at the door.",
  },
];

/* ---------------------------------------------------------------- Wood oven */

export type Pizza = { name: string; note: string };

/** ASSUMED: the oven copy. The pizzas are the menu's own (services/mock/menuMock.ts). */
export const OVEN = {
  title: "The oven never goes out.",
  text: "It is lit before the first guest arrives and burns until the last one leaves. Blistered crust, soft middle, a breath of smoke. Some of the pizzas are from Naples. Some could only come from Colombo.",
  facts: [
    { value: "450°", label: "on the oven floor" },
    { value: "90 s", label: "from peel to plate" },
    { value: "48 h", label: "for the dough to rise" },
  ],
} as const;

export const PIZZAS: Pizza[] = [
  { name: "Margherita", note: "Tomato, fior di latte, basil" },
  { name: "Prawn, garlic & curry leaf", note: "Lagoon prawns and lime" },
  { name: "Hot butter cuttlefish", note: "The bar snack, on a pizza" },
  { name: "Caramelised onion & three cheese", note: "Sweet, sharp and spicy" },
];

/* ---------------------------------------------------------------- Bar */

export type CellarPiece = { name: string; mark: string; from: string; note: string };

/** ASSUMED: the cellar and the bottles in it. */
export const CELLAR = {
  title: "The cellar.",
  text: "A hundred and twenty wines, a shelf of old arrack and a few bottles we only open for the right table. Ask to see the cabinet.",
  pieces: [
    {
      name: "Coconut arrack",
      mark: "12 yrs",
      from: "Halmilla casks, Southern Province",
      note: "Our house spirit. Neat, over one large cube, or in the Lakeside sour.",
    },
    {
      name: "Barolo",
      mark: "2016",
      from: "Piedmont",
      note: "Six cases, laid down the year we opened.",
    },
    {
      name: "Grower Champagne",
      mark: "Brut",
      from: "Côte des Blancs",
      note: "From small family houses, not the big names.",
    },
    {
      name: "Speyside single malt",
      mark: "18 yrs",
      from: "Scotland",
      note: "One bottle at a time, poured by the glass.",
    },
    {
      name: "Sauternes",
      mark: "2009",
      from: "Bordeaux",
      note: "Golden, and made for watalappan.",
    },
    {
      name: "Uva highland tea",
      mark: "1st flush",
      from: "Uva, Sri Lanka",
      note: "For the table that isn't drinking. Brewed in a pot, served in glass.",
    },
  ] satisfies CellarPiece[],
} as const;
