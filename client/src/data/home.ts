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
  { level: 1, name: "Mild", note: "Spiced, with black pepper but no chilli" },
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
    title: "Your table, all evening",
    text: "We only seat one booking per table each evening, so nobody will hurry you out.",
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
    hours: "17.00 – midnight",
    intro: "Kottu, hoppers and the wok dishes, until midnight.",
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
    hours: "8.00 – midnight",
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

export type Occasion = { name: string; detail: string; note: string };

/** ASSUMED: the rooms, their sizes and the voucher amounts. */
export const OCCASIONS: Occasion[] = [
  {
    name: "The chef's table",
    detail: "2 – 6 guests",
    note: "Six seats at the pass. The chef cooks the tasting menu in front of you and talks you through every course.",
  },
  {
    name: "The Boathouse",
    detail: "Up to 14 guests",
    note: "A private room at the end of the terrace with windows on three sides, used for birthdays, business dinners and family get-togethers.",
  },
  {
    name: "The terrace",
    detail: "Up to 60 guests",
    note: "The whole terrace for one evening, with its own bar. Good for engagements, launches and receptions.",
  },
  {
    name: "Celebrations",
    detail: "Any table",
    note: "If it's a birthday or an anniversary, tell us when you book and we'll put a candle on the dessert.",
  },
  {
    name: "Gift vouchers",
    detail: "From Rs. 10,000",
    note: "Any amount you like, or the tasting menu for two with the wine pairing.",
  },
];

/* ---------------------------------------------------------------- Wood oven */

export type Pizza = { name: string; note: string; price: number };

/** ASSUMED: the oven, the dough and the timings. The pizzas and prices are
 *  the menu's own (services/mock/menuMock.ts), 10 inch. */
export const OVEN = {
  title: "Pizza from our wood-fired oven.",
  text: "The dough is flour, water, salt and yeast, left to rise for two days. We stretch each base by hand, keep the toppings simple (San Marzano tomatoes, fior di latte, olive oil) and bake it on the oven floor at 450°C for about a minute and a half.",
  facts: [
    { value: "450°", label: "on the oven floor" },
    { value: "90 s", label: "from peel to plate" },
    { value: "48 h", label: "for the dough to rise" },
  ],
} as const;

export const PIZZAS: Pizza[] = [
  { name: "Margherita", note: "tomato, fior di latte, basil and olive oil", price: 2450 },
  { name: "Prawn, garlic & curry leaf", note: "lagoon prawns and lime on a thin coconut-milk béchamel", price: 3850 },
  { name: "Hot butter cuttlefish", note: "crisp cuttlefish, garlic butter, spring onion and chilli flakes", price: 3450 },
  { name: "Caramelised onion & three cheese", note: "sweet, spicy onions with mozzarella, cheddar and buffalo yoghurt", price: 2950 },
];

/* ---------------------------------------------------------------- Bar */

export type BarItem = { name: string; note: string; price: number };

/** ASSUMED drinks list, wines and prices. */
export const BAR: { group: string; items: BarItem[] }[] = [
  {
    group: "Cocktails",
    items: [
      { name: "Lakeside sour", note: "aged arrack, lime, palm syrup, egg white", price: 1800 },
      { name: "Cinnamon old fashioned", note: "bourbon, cinnamon syrup, orange bitters, one large cube", price: 2200 },
      { name: "Terrace spritz", note: "Aperol, prosecco, soda and a slice of blood orange", price: 1950 },
    ],
  },
  {
    group: "Wine by the glass",
    items: [
      { name: "Champagne, brut", note: "non-vintage, crisp and fine, for the first toast", price: 4200 },
      { name: "Sancerre", note: "Loire sauvignon blanc: flinty, lemon, made for the fish", price: 3600 },
      { name: "Pinot noir, Central Otago", note: "cherry and spice, light enough for the terrace", price: 3900 },
    ],
  },
  {
    group: "Without alcohol",
    items: [
      { name: "King coconut", note: "chilled, cut open at the table", price: 450 },
      { name: "Fresh lime soda", note: "salted or sweet, you choose", price: 350 },
      { name: "Uva highland tea", note: "by the pot, with or without milk and sugar", price: 600 },
    ],
  },
];

/* ---------------------------------------------------------------- Delivery */

export type DeliveryStep = { time: string; title: string; note: string };

/** Display-only illustration of live tracking. Stage names are not yet a
 *  server contract (the orders module has no status field yet). */
export const DELIVERY_STEPS: DeliveryStep[] = [
  { time: "19.06", title: "Order received", note: "The kitchen has accepted it" },
  { time: "19.08", title: "In the pot", note: "Your food is being cooked" },
  { time: "19.24", title: "Packed", note: "Sauces packed in separate tubs" },
  { time: "19.27", title: "On the way", note: "With your rider, 3.2 km out" },
  { time: "19.41", title: "At your door", note: "Delivered" },
];
