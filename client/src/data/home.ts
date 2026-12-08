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
  { level: 0, name: "No heat", note: "Sweet, mild, made for children and for finishing a meal" },
  { level: 1, name: "Mild", note: "Warm spice, black pepper, no chilli bite" },
  { level: 2, name: "Medium", note: "The everyday heat of a home kitchen" },
  { level: 3, name: "Hot", note: "Roasted chilli you'll still feel after the next bite" },
  { level: 4, name: "Extra hot", note: "Bird's eye and dried chilli. Keep a king coconut close" },
];

/* ---------------------------------------------------------------- Story */

/** ASSUMED: the room, the tasting menu, the cellar and the service promises. */
export const STORY = {
  title: "The view gets you through the door. The food is why you come back.",
  paragraphs: [
    "We're a few steps from the lake in Colombo, in a long room with tall windows on the water side. Ask for a window table around six and you'll watch the light go gold, then pink, then out, somewhere between the starter and dessert.",
    "The kitchen is less romantic about it. Fish comes in from the morning market and is gone by night. Stocks simmer all day, the bread is baked here, and nothing is on the menu just to fill the page. If you can't choose, let the chef do it: seven courses, and a wine for each if you'd like.",
  ],
} as const;

export const PRINCIPLES: { title: string; text: string }[] = [
  {
    title: "Bought this morning",
    text: "Fish, greens and fruit come from the market at dawn. What we don't sell, we don't keep.",
  },
  {
    title: "Made from scratch",
    text: "Stocks, sauces, bread and ice cream, all made in our kitchen. It takes longer. It tastes like it.",
  },
  {
    title: "Your table, all evening",
    text: "We don't turn tables. Book at seven and it's yours until you're ready to go.",
  },
  {
    title: "Tell us what you need",
    text: "Allergies, a high chair, a quiet corner. Mention it when you book and it'll be sorted before you arrive.",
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
    intro: "The kitchen opens soft: steam, coconut and sweet milk tea.",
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
    intro: "Noon is rice and curry: a full table, chosen that morning.",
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
    hours: "17.00 – 22.00",
    intro: "After dark the wok and the hopper pans come out.",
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
    hours: "8.00 – 22.00",
    intro: "Between meals there's always the counter.",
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
    description: "Seer fish poached in thick coconut milk with green chilli, pandan and fenugreek. Gentle and golden.",
    price: 2250,
    spice: 1,
    vegetarian: false,
    photo: PHOTOS.fishCurry,
  },
  {
    id: "polos-curry",
    meal: "lunch",
    name: "Young jackfruit curry",
    description: "Young jackfruit simmered for hours with roasted spices and coconut until it's as rich as meat. With red rice.",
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
    note: "A private room at the end of the terrace, windows on three sides and the lake below. For birthdays, business dinners and family gatherings.",
  },
  {
    name: "The terrace",
    detail: "Up to 60 guests",
    note: "The whole terrace for one evening, lake in front of you: engagements, launches and receptions, with a bar of your own.",
  },
  {
    name: "Celebrations",
    detail: "Any table",
    note: "Tell us when you book. A candle on the dessert, a note from the kitchen, a bottle chilled and waiting.",
  },
  {
    name: "Gift vouchers",
    detail: "From Rs. 10,000",
    note: "An evening at Lakeside as a present: any amount, or the tasting menu for two with the wine pairing.",
  },
];

/* ---------------------------------------------------------------- Wood oven */

export type Pizza = { name: string; note: string; price: number };

/** ASSUMED: the oven, the dough and the timings. The pizzas and prices are
 *  the menu's own (services/mock/menuMock.ts), 10 inch. */
export const OVEN = {
  title: "Wood-fired pizza, ninety seconds from the flame.",
  text: "The dough is flour, water, salt and yeast, and two days of patience. We stretch every base by hand, keep the toppings few (San Marzano tomatoes, fior di latte, good olive oil) and slide it onto the floor of the oven at 450°C. A minute and a half later it comes out charred at the edge, soft in the middle and too hot to wait for. Nobody waits.",
  facts: [
    { value: "450°", label: "on the oven floor" },
    { value: "90 s", label: "from peel to plate" },
    { value: "48 h", label: "for the dough to rise" },
  ],
} as const;

export const PIZZAS: Pizza[] = [
  { name: "Margherita", note: "tomato, fior di latte, basil and olive oil; the oven does the rest", price: 2450 },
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
      { name: "House ginger beer", note: "brewed here, properly hot", price: 500 },
      { name: "Uva highland tea", note: "by the pot, with or without milk and sugar", price: 600 },
    ],
  },
];

/* ---------------------------------------------------------------- Delivery */

export type DeliveryStep = { time: string; title: string; note: string };

/** Display-only illustration of live tracking. Stage names are not yet a
 *  server contract (the orders module has no status field yet). */
export const DELIVERY_STEPS: DeliveryStep[] = [
  { time: "19.06", title: "Order received", note: "The kitchen has your ticket" },
  { time: "19.08", title: "In the pot", note: "Curries are ladled, rice is steaming" },
  { time: "19.24", title: "Packed", note: "Sealed hot, sauces packed separately" },
  { time: "19.27", title: "On the way", note: "With your rider, 3.2 km out" },
  { time: "19.41", title: "At your door", note: "Enjoy. Tell us how it was" },
];
