// Ownership: Member 1 (project owner) — UI/UX.
//
// Home page content. Service times mirror server/src/modules/menu/mealSchedule.ts
// (Asia/Colombo). Prices are ASSUMED placeholders until the menu API exists;
// they are display-only and never sent to the server.
//
// Copy rules (see DESIGN.md, "Content"):
// - Each dish is named in one place only. The meals, the signatures, the
//   larder and the bar never list the same thing twice.
// - Name the ingredient and the place (goraka, not "spices"; Matale, not
//   "the hills"). Short, factual sentences; sensory words only where earned.
// - ASSUMED marks content the owners must confirm before launch.
import { PHOTOS, type Photo } from "./photos";

export type SpiceLevel = 0 | 1 | 2 | 3 | 4;

export const SPICE_LEVELS: { level: SpiceLevel; name: string; note: string }[] = [
  { level: 0, name: "No heat", note: "Sweet, mild, made for children and for finishing a meal" },
  { level: 1, name: "Mild", note: "Warm spice, black pepper, no chilli bite" },
  { level: 2, name: "Medium", note: "The everyday heat of a home kitchen" },
  { level: 3, name: "Hot", note: "Roasted chilli you'll still feel after the next bite" },
  { level: 4, name: "Extra hot", note: "Kochchi and dried chilli. Keep a king coconut close" },
];

/* ---------------------------------------------------------------- Story */

/** ASSUMED: location and kitchen practices. */
export const STORY = {
  title: "A dining room on the lake, and a kitchen that cooks the whole island.",
  paragraphs: [
    "Lakeside Restaurant sits at the water's edge in Colombo: timber floors, lime-washed walls and a verandah that opens onto the lake. In the evening the lamps come on, the water turns copper, and the room fills.",
    "Sri Lanka is a small island that cooks like a continent. The north uses its own dark curry powder; the south sours its fish with goraka; Colombo's Burgher families kept Dutch recipes alive in banana leaf. We cook each the way it is cooked at home there, with nothing toned down.",
  ],
} as const;

export const PRINCIPLES: { title: string; text: string }[] = [
  {
    title: "Spices roasted every morning",
    text: "Curry powders are roasted and ground in our kitchen each day: dark-roasted for meat, raw for fish and vegetables.",
  },
  {
    title: "Coconut pressed by hand",
    text: "We scrape and press our own. The thick first milk finishes a curry; the thin second milk simmers it.",
  },
  {
    title: "Cooked in clay",
    text: "Curries go into clay chattis, which hold a low, even heat and season a little more with every use.",
  },
  {
    title: "Nothing toned down",
    text: "We'll make any dish milder if you ask. We never do it without asking.",
  },
];

/* ---------------------------------------------------------------- The day */

export type MealDish = { name: string; note: string };

export type Service = {
  id: "breakfast" | "lunch" | "dinner" | "all_day";
  name: string;
  sinhala: string;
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
    sinhala: "උදේ කෑම",
    hours: "8.00 – 11.00",
    intro: "The kitchen opens soft: steam, coconut and sweet milk tea.",
    dishes: [
      { name: "Kiribath", note: "milk rice cut into diamonds, with lunu miris" },
      { name: "Pittu", note: "rice flour and coconut steamed in bamboo, with coconut milk" },
      { name: "String hoppers", note: "with kiri hodi and pol sambol" },
    ],
    photo: PHOTOS.breakfastHoppers,
  },
  {
    id: "lunch",
    name: "Lunch",
    sinhala: "දවල් කෑම",
    hours: "11.30 – 15.00",
    intro: "Noon is rice and curry, the way the island eats it: a full table, chosen that morning.",
    dishes: [
      { name: "Red rice and five curries", note: "whatever the market gave us today" },
      { name: "Parippu", note: "red lentils tempered with mustard seed and curry leaf" },
      { name: "Gotukola mallung", note: "pennywort shredded with coconut and lime" },
    ],
    photo: PHOTOS.lunchRiceAndCurry,
  },
  {
    id: "dinner",
    name: "Dinner",
    sinhala: "රෑ කෑම",
    hours: "17.00 – 22.00",
    intro: "After dark the wok and the hopper pans come out.",
    dishes: [
      { name: "Devilled prawns", note: "wok-tossed with onion, capsicum and chilli paste" },
      { name: "Mutton varuval", note: "dry-fried with Jaffna curry powder and curry leaf" },
      { name: "Egg hoppers", note: "crisp at the rim, soft in the bowl" },
    ],
    photo: PHOTOS.dinnerDarkBowl,
  },
  {
    id: "all_day",
    name: "All day",
    sinhala: "දවස පුරා",
    hours: "8.00 – 22.00",
    intro: "Between meals there's always the counter.",
    dishes: [
      { name: "Isso vadai", note: "lentil fritters, a whole prawn pressed on top" },
      { name: "Fish cutlets", note: "spiced mackerel, crumbed and fried" },
      { name: "Love cake", note: "semolina, cashew and rosewater, the Burgher birthday cake" },
    ],
    photo: PHOTOS.allDayWattalappam,
  },
];

/* ---------------------------------------------------------------- Signatures */

export type Signature = {
  id: string;
  name: string;
  sinhala: string;
  /** The cooking tradition the dish comes from. */
  region: string;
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
    name: "Jaffna crab curry",
    sinhala: "යාපනය කකුළු කරිය",
    region: "Northern",
    description: "Lagoon crab cooked down with Jaffna curry powder, tamarind and murunga leaves. Eaten with your hands; we bring a finger bowl.",
    price: 3900,
    spice: 4,
    vegetarian: false,
    photo: PHOTOS.clayPotCurry,
  },
  {
    id: "black-pork-curry",
    name: "Black pork curry",
    sinhala: "ඌරු මස් කළු කරිය",
    region: "Southern",
    description: "Pork belly braised dark with goraka, roasted curry powder and black pepper until the sauce clings.",
    price: 2450,
    spice: 3,
    vegetarian: false,
    photo: PHOTOS.kitchenClayPot,
  },
  {
    id: "lamprais",
    name: "Lamprais",
    sinhala: "ලම්ප්‍රයිස්",
    region: "Colombo Burgher",
    description: "Ghee rice, frikkadels, seeni sambol, blachan and a boiled egg, wrapped in banana leaf and baked.",
    price: 2200,
    spice: 2,
    vegetarian: false,
    photo: PHOTOS.yellowRice,
  },
  {
    id: "seer-fish-white-curry",
    name: "Seer fish white curry",
    sinhala: "මාළු කිරි හොද්ද",
    region: "West coast",
    description: "Seer fish poached in first-press coconut milk with green chilli, rampe and fenugreek. Gentle and golden.",
    price: 2250,
    spice: 1,
    vegetarian: false,
    photo: PHOTOS.fishCurry,
  },
  {
    id: "polos-curry",
    name: "Young jackfruit curry",
    sinhala: "පොළොස් කරිය",
    region: "Village kitchen",
    description: "Polos simmered for hours with roasted spices and coconut until it eats like meat. With red rice.",
    price: 1650,
    spice: 2,
    vegetarian: true,
    photo: PHOTOS.breakfastSpread,
  },
  {
    id: "watalappan",
    name: "Watalappan",
    sinhala: "වටලප්පන්",
    region: "Island-wide",
    description: "Kithul jaggery and coconut custard, steamed with cardamom and nutmeg, served cold with cashews.",
    price: 750,
    spice: 0,
    vegetarian: true,
    photo: PHOTOS.caramelPudding,
  },
];

/* ---------------------------------------------------------------- Larder */

export type LarderItem = { name: string; sinhala: string; place: string; note: string };

/** ASSUMED sourcing: the regions are where these are grown or made in Sri
 *  Lanka; confirm the restaurant's actual suppliers before launch. */
export const LARDER: LarderItem[] = [
  {
    name: "Cinnamon",
    sinhala: "කුරුඳු",
    place: "Galle & Matara",
    note: "True Ceylon cinnamon, peeled and quilled by hand. Sweeter and softer than the cassia most kitchens use.",
  },
  {
    name: "Black pepper",
    sinhala: "ගම්මිරිස්",
    place: "Matale",
    note: "From the spice gardens north of Kandy, cracked the day we cook with it.",
  },
  {
    name: "Red rice",
    sinhala: "රතු කැකුළු හාල්",
    place: "Polonnaruwa",
    note: "Unpolished, nutty, from the old paddy country of the north-central plains.",
  },
  {
    name: "Coconut",
    sinhala: "පොල්",
    place: "Kurunegala",
    note: "From the coconut triangle, delivered whole. Scraped, pressed and used the same day.",
  },
  {
    name: "Kithul treacle",
    sinhala: "කිතුල් පැණි",
    place: "Sabaragamuwa",
    note: "Sap of the fishtail palm, tapped by hand and boiled down. The sweetness in every dessert.",
  },
  {
    name: "Goraka",
    sinhala: "ගොරකා",
    place: "The wet south-west",
    note: "Sun-dried garcinia. It sours fish and pork without vinegar and keeps them for days.",
  },
];

/* ---------------------------------------------------------------- Bar */

export type BarItem = { name: string; note: string; price: number };

/** ASSUMED drinks list and prices. */
export const BAR: { group: string; items: BarItem[] }[] = [
  {
    group: "Arrack & toddy",
    items: [
      { name: "Arrack sour", note: "coconut arrack, lime, kithul treacle, egg white", price: 1800 },
      { name: "Lakeside highball", note: "arrack, house ginger beer, a strip of cinnamon", price: 1650 },
      { name: "Fresh toddy", note: "palm sap, on the days the tappers bring it", price: 900 },
    ],
  },
  {
    group: "Without alcohol",
    items: [
      { name: "King coconut", note: "the orange thambili, cut open at the table", price: 450 },
      { name: "House ginger beer", note: "brewed here, properly hot", price: 500 },
      { name: "Faluda", note: "rose syrup, basil seeds, jelly and ice cream", price: 750 },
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
  { time: "19.24", title: "Packed", note: "Sealed hot, sambols packed separately" },
  { time: "19.27", title: "On the way", note: "With your rider, 3.2 km out" },
  { time: "19.41", title: "At your door", note: "Enjoy. Tell us how it was" },
];
