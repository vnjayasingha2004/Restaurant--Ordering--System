// Ownership: Member 1 (project owner) — UI/UX.
//
// MOCK menu "server". Stands in for the customer menu API until it exists.
// Everything here plays the server's part, including working out which meal
// is being served now, so no component ever decides that itself. Delete this
// file once menuService talks to the real endpoint.
//
// Content: "Lakeside signatures" are the house's own dishes (the ones on the
// Home page). Every dish has an English name a first-time guest can read. The other sections follow what Colombo's online food
// stores actually sell, checked on their ordering sites and Uber Eats menus
// (Upali's, Green Cabin, Perera & Sons, Ananda Bawan, juice bars): thosai and
// kola kanda at breakfast, lunch packets and biriyani at noon, kottu and
// wok dishes at night, a tray of savoury bites all day.
// Prices are ASSUMED placeholders in the range those stores charge.
import { menuPhoto } from "../../data/menuPhotos";
import { PHOTOS, type Photo } from "../../data/photos";
import type { MealPeriod, MenuCategory, MenuItem, MenuOptionGroup, MenuResponse, ServicePeriod } from "../../types/menu";

type MockItem = MenuItem & { categoryId: string };
type Seed = Partial<MenuItem> &
  Pick<MenuItem, "id" | "name" | "description" | "price" | "mealPeriod"> & { categoryId: string };

/** The 800w image (cards are small); the API will return a sized URL. */
const image = (photo: Photo) => photo.srcSet.split(" ")[0];

const dish = (seed: Seed): MockItem => ({
  spiceLevel: "medium",
  isVegetarian: false,
  isVegan: false,
  allergens: [],
  preparationMinutes: 15,
  isSoldOut: false,
  isFeatured: false,
  optionGroups: [],
  isHouseFavorite: false,
  isBestSellerThisWeek: false,
  bestSellerRank: null,
  isMostOrderedByYou: false,
  mostOrderedByYouRank: null,
  ...seed,
  // The dish's own photo (data/menuPhotos.ts) wins over the shared stand-in.
  imageUrl: menuPhoto(seed.id) ?? seed.imageUrl ?? "",
});

/** Vegetarian and vegan in one go. */
const vegan = { isVegetarian: true, isVegan: true } as const;

const CATEGORIES: { id: string; name: string }[] = [
  { id: "signatures", name: "Lakeside signatures" },
  { id: "morning-counter", name: "The morning counter" },
  { id: "lunch-packets", name: "Lunch boxes" },
  { id: "biriyani", name: "Biryani" },
  { id: "kottu-and-parata", name: "Kottu & paratha" },
  { id: "from-the-wok", name: "From the wok" },
  { id: "wood-oven", name: "From the wood oven" },
  { id: "short-eats", name: "Savoury bites" },
  { id: "sweets", name: "Sweets" },
  { id: "tea-and-coffee", name: "Tea & coffee" },
  { id: "coolers", name: "Juices & coolers" },
  { id: "soft-drinks", name: "Soft drinks" },
];

/* -------------------------------------------------------------------- */
/* Shared option groups                                                  */

const HEAT: MenuOptionGroup = {
  id: "heat",
  name: "Heat",
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: "as-cooked", name: "As we cook it", priceDelta: 0, isAvailable: true },
    { id: "milder", name: "Milder", priceDelta: 0, isAvailable: true },
  ],
};

const PIZZA_SIZE: MenuOptionGroup = {
  id: "size",
  name: "Size",
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: "10in", name: "10 inch, for one", priceDelta: 0, isAvailable: true },
    { id: "13in", name: "13 inch, to share", priceDelta: 1200, isAvailable: true },
  ],
};

const PIZZA_EXTRAS: MenuOptionGroup = {
  id: "extras",
  name: "Extras",
  minSelect: 0,
  maxSelect: 2,
  options: [
    { id: "mozzarella", name: "Extra mozzarella", priceDelta: 450, isAvailable: true },
    { id: "kochchi-oil", name: "Bird's eye chilli oil", priceDelta: 150, isAvailable: true },
    { id: "egg", name: "A soft egg, baked on", priceDelta: 200, isAvailable: true },
  ],
};

const LUNCH_RICE: MenuOptionGroup = {
  id: "rice",
  name: "Rice",
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: "white", name: "White rice", priceDelta: 0, isAvailable: true },
    { id: "red", name: "Red rice", priceDelta: 0, isAvailable: true },
  ],
};

/* -------------------------------------------------------------------- */
/* Dishes                                                                */

const ITEMS: MockItem[] = [
  /* ---------- Lakeside signatures: breakfast */
  dish({
    id: "kiribath",
    mealPeriod: "breakfast",
    categoryId: "signatures",
    name: "Coconut milk rice",
    description: "Rice cooked slowly in coconut milk, set and cut into diamonds. Served with a sharp red onion, chilli and lime relish.",
    price: 750,
    imageUrl: image(PHOTOS.breakfastSpread),
    spiceLevel: "hot",
    ...vegan,
    preparationMinutes: 10,
    isFeatured: true,
  }),
  dish({
    id: "string-hoppers",
    mealPeriod: "breakfast",
    categoryId: "signatures",
    name: "String hoppers with coconut milk curry",
    description: "Ten delicate steamed rice-noodle nests, a mild turmeric and coconut milk curry, and freshly grated coconut relish.",
    price: 900,
    imageUrl: image(PHOTOS.breakfastHoppers),
    spiceLevel: "mild",
    allergens: ["fish"],
    optionGroups: [
      {
        id: "add",
        name: "Add a curry",
        minSelect: 0,
        maxSelect: 2,
        options: [
          { id: "egg-curry", name: "Egg curry", priceDelta: 350, isAvailable: true },
          { id: "chicken-curry", name: "Chicken curry", priceDelta: 550, isAvailable: true },
          { id: "dhal", name: "Lentils", priceDelta: 250, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "pol-roti",
    mealPeriod: "breakfast",
    categoryId: "signatures",
    name: "Coconut flatbread with lentils",
    description: "Coconut flatbread straight off the griddle, a bowl of tempered red lentils and a crushed onion and chilli relish.",
    price: 650,
    imageUrl: image(PHOTOS.polRoti),
    spiceLevel: "hot",
    ...vegan,
    allergens: ["wheat"],
  }),
  dish({
    id: "pittu",
    mealPeriod: "breakfast",
    categoryId: "signatures",
    name: "Steamed rice & coconut with coconut milk",
    description: "Rice flour and grated coconut steamed in bamboo, broken open at the table and soaked with warm coconut milk.",
    price: 800,
    spiceLevel: "none",
    ...vegan,
  }),

  /* ---------- The morning counter (breakfast) */
  dish({
    id: "masala-thosai",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Masala dosa",
    description: "A crisp fermented rice and lentil crêpe folded over spiced potato, with lentil sambar and coconut chutney.",
    price: 650,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 12,
    optionGroups: [
      {
        id: "style",
        name: "Style",
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: "plain", name: "As it comes", priceDelta: 0, isAvailable: true },
          { id: "ghee", name: "Ghee roast", priceDelta: 120, isAvailable: true },
          { id: "paper", name: "Paper thin", priceDelta: 0, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "plain-thosai",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Plain dosa (2)",
    description: "Two soft dosas with lentil sambar, coconut chutney and a little red chilli relish.",
    price: 450,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 10,
  }),
  dish({
    id: "idli-sambar",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Steamed rice cakes with sambar (3)",
    description: "Three soft steamed rice cakes with lentil sambar and coconut chutney.",
    price: 480,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 8,
  }),
  dish({
    id: "ulundu-vadai",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Lentil doughnuts (2)",
    description: "Black lentil doughnuts with a crisp shell and a soft middle, for dipping in sambar.",
    price: 400,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 8,
  }),
  dish({
    id: "egg-roti",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Egg roti",
    description: "Paper-thin roti folded around beaten egg, onion and green chilli, with chilli onion relish.",
    price: 350,
    isVegetarian: true,
    allergens: ["wheat", "eggs"],
    preparationMinutes: 8,
  }),
  dish({
    id: "kola-kanda",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Green herb porridge",
    description: "A morning porridge of red rice, coconut milk and fresh pennywort, with a piece of palm sugar on the side.",
    price: 350,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 5,
  }),
  dish({
    id: "kadala",
    mealPeriod: "breakfast",
    categoryId: "morning-counter",
    name: "Tempered chickpeas",
    description: "Chickpeas tossed with mustard seed, dried chilli, curry leaves and fresh coconut.",
    price: 450,
    ...vegan,
    preparationMinutes: 6,
  }),

  /* ---------- Lakeside signatures: lunch */
  dish({
    id: "rice-and-five-curries",
    mealPeriod: "lunch",
    categoryId: "signatures",
    name: "Red rice & five curries",
    description: "Our lunch table: red rice with five curries chosen at the market that morning, a herb salad, pickle and poppadoms.",
    price: 1650,
    imageUrl: image(PHOTOS.lunchRiceAndCurry),
    isFeatured: true,
    preparationMinutes: 12,
    optionGroups: [
      {
        id: "rice",
        name: "Rice",
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: "red", name: "Red rice", priceDelta: 0, isAvailable: true },
          { id: "white", name: "White rice", priceDelta: 0, isAvailable: true },
          { id: "yellow", name: "Yellow rice", priceDelta: 150, isAvailable: true },
        ],
      },
      {
        id: "main",
        name: "Main curry",
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: "chicken", name: "Chicken", priceDelta: 0, isAvailable: true },
          { id: "fish", name: "Sour pepper tuna", priceDelta: 250, isAvailable: true },
          { id: "polos", name: "Young jackfruit (vegetarian)", priceDelta: -150, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "polos-curry",
    mealPeriod: "lunch",
    categoryId: "signatures",
    name: "Young jackfruit curry",
    description: "Young jackfruit simmered for hours with roasted spices and coconut until it's as rich as any meat. With red rice.",
    price: 1650,
    imageUrl: image(PHOTOS.breakfastSpread),
    ...vegan,
    preparationMinutes: 12,
  }),
  dish({
    id: "lamprais",
    mealPeriod: "lunch",
    categoryId: "signatures",
    name: "Banana leaf rice parcel",
    description: "Rice cooked in stock, meatballs, caramelised onion relish, a boiled egg and prawn paste, wrapped in banana leaf and baked.",
    price: 2200,
    imageUrl: image(PHOTOS.yellowRice),
    allergens: ["eggs", "shellfish", "dairy"],
    preparationMinutes: 25,
    isSoldOut: true,
  }),
  dish({
    id: "seer-fish-white-curry",
    mealPeriod: "lunch",
    categoryId: "signatures",
    name: "Seer fish in coconut milk",
    description: "Seer fish poached gently in thick coconut milk with green chilli, pandan and fenugreek. Mild.",
    price: 2250,
    imageUrl: image(PHOTOS.fishCurry),
    spiceLevel: "mild",
    allergens: ["fish"],
    preparationMinutes: 18,
  }),
  dish({
    id: "ambul-thiyal",
    mealPeriod: "lunch",
    categoryId: "signatures",
    name: "Sour pepper tuna",
    description: "Tuna cooked down with dried garcinia and black pepper until dark, tangy and almost dry.",
    price: 1950,
    spiceLevel: "hot",
    allergens: ["fish"],
  }),

  /* ---------- Lunch packets (lunch) */
  dish({
    id: "chicken-packet",
    mealPeriod: "lunch",
    categoryId: "lunch-packets",
    name: "Chicken rice & curry box",
    description: "Rice, chicken curry, three vegetables, a herb salad, poppadoms and chilli, packed to travel.",
    price: 1150,
    preparationMinutes: 8,
    optionGroups: [LUNCH_RICE],
  }),
  dish({
    id: "fish-packet",
    mealPeriod: "lunch",
    categoryId: "lunch-packets",
    name: "Fish rice & curry box",
    description: "Today's fish curry with rice, three vegetables, coconut relish and poppadoms.",
    price: 1150,
    allergens: ["fish"],
    preparationMinutes: 8,
    optionGroups: [LUNCH_RICE],
  }),
  dish({
    id: "egg-packet",
    mealPeriod: "lunch",
    categoryId: "lunch-packets",
    name: "Egg rice & curry box",
    description: "Two eggs in a red curry, with rice, lentils, green beans and coconut relish.",
    price: 950,
    isVegetarian: true,
    allergens: ["eggs"],
    preparationMinutes: 8,
    optionGroups: [LUNCH_RICE],
  }),
  dish({
    id: "vegetable-packet",
    mealPeriod: "lunch",
    categoryId: "lunch-packets",
    name: "Vegetable rice & curry box",
    description: "Rice with five vegetable curries, lentils and a pennywort salad.",
    price: 850,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 8,
    optionGroups: [LUNCH_RICE],
  }),

  /* ---------- Biriyani (lunch) */
  dish({
    id: "chicken-biriyani",
    mealPeriod: "lunch",
    categoryId: "biriyani",
    name: "Chicken biryani",
    description: "Long-grain rice and chicken layered and sealed with ghee, with a boiled egg, cashews, raita and mint chutney.",
    price: 1850,
    allergens: ["eggs", "dairy", "tree_nuts"],
  }),
  dish({
    id: "mutton-biriyani",
    mealPeriod: "lunch",
    categoryId: "biriyani",
    name: "Mutton biryani",
    description: "Slow-cooked mutton under saffron rice, with raita, mint chutney and a spoon of date chutney.",
    price: 2450,
    allergens: ["dairy", "tree_nuts"],
  }),
  dish({
    id: "vegetable-biriyani",
    mealPeriod: "lunch",
    categoryId: "biriyani",
    name: "Vegetable biryani",
    description: "Cashews, paneer and vegetables in fragrant spiced rice, with raita.",
    price: 1350,
    spiceLevel: "mild",
    isVegetarian: true,
    allergens: ["dairy", "tree_nuts"],
  }),

  /* ---------- Lakeside signatures: dinner */
  dish({
    id: "egg-hoppers",
    mealPeriod: "dinner",
    categoryId: "signatures",
    name: "Egg hoppers",
    description: "Two bowl-shaped rice pancakes, lacy and crisp at the rim, soft in the middle, an egg set in each.",
    price: 650,
    imageUrl: image(PHOTOS.breakfastHoppers),
    isVegetarian: true,
    allergens: ["eggs"],
    preparationMinutes: 10,
    optionGroups: [
      {
        id: "sambol",
        name: "Relishes",
        minSelect: 1,
        maxSelect: 2,
        options: [
          { id: "lunu-miris", name: "Red onion & chilli", priceDelta: 0, isAvailable: true },
          { id: "seeni", name: "Caramelised onion", priceDelta: 150, isAvailable: true },
          { id: "pol", name: "Coconut & chilli", priceDelta: 0, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "black-pork-curry",
    mealPeriod: "dinner",
    categoryId: "signatures",
    name: "Black pork curry",
    description: "Pork belly braised dark with dried garcinia, roasted spices and black pepper until the sauce clings.",
    price: 2450,
    imageUrl: image(PHOTOS.kitchenClayPot),
    spiceLevel: "hot",
    isFeatured: true,
    preparationMinutes: 20,
    optionGroups: [HEAT],
  }),
  dish({
    id: "jaffna-crab-curry",
    mealPeriod: "dinner",
    categoryId: "signatures",
    name: "Jaffna crab curry",
    description: "Lagoon crab cooked down with a dark northern curry powder, tamarind and moringa leaves. We bring a finger bowl.",
    price: 3900,
    imageUrl: image(PHOTOS.clayPotCurry),
    spiceLevel: "extra_hot",
    allergens: ["shellfish"],
    preparationMinutes: 30,
    optionGroups: [
      {
        id: "size",
        name: "Size",
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: "500g", name: "500 g", priceDelta: 0, isAvailable: true },
          { id: "750g", name: "750 g", priceDelta: 1500, isAvailable: true },
          { id: "1kg", name: "1 kg", priceDelta: 2900, isAvailable: false },
        ],
      },
      HEAT,
    ],
  }),
  dish({
    id: "devilled-prawns",
    mealPeriod: "dinner",
    categoryId: "signatures",
    name: "Devilled prawns",
    description: "Prawns tossed in a very hot wok with onion, peppers, tomato and a sweet-hot chilli sauce.",
    price: 2650,
    imageUrl: image(PHOTOS.dinnerDarkBowl),
    spiceLevel: "hot",
    allergens: ["shellfish", "soy"],
  }),
  dish({
    id: "mutton-varuval",
    mealPeriod: "dinner",
    categoryId: "signatures",
    name: "Dry-fried mutton with curry leaves",
    description: "Mutton fried dry with a northern curry powder, fennel and curry leaves.",
    price: 2550,
    spiceLevel: "extra_hot",
    preparationMinutes: 20,
  }),

  /* ---------- Kottu & parata (dinner) */
  dish({
    id: "chicken-kottu",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "Chicken kottu",
    description: "Kottu roti chopped on the hot plate with chicken curry, leeks, egg and carrot.",
    price: 1450,
    allergens: ["wheat", "eggs"],
    optionGroups: [
      {
        id: "style",
        name: "Style",
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: "dry", name: "Dry", priceDelta: 0, isAvailable: true },
          { id: "gravy", name: "Curry gravy on the side", priceDelta: 0, isAvailable: true },
          { id: "devilled", name: "Devilled", priceDelta: 150, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "cheese-kottu",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "Cheese kottu",
    description: "Our chicken kottu, folded through with melted cheese at the last minute.",
    price: 1850,
    spiceLevel: "mild",
    allergens: ["wheat", "eggs", "dairy"],
  }),
  dish({
    id: "dolphin-kottu",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "Dolphin kottu",
    description: "Chicken kottu with extra egg and extra cheese, a big plate for sharing.",
    price: 1950,
    spiceLevel: "mild",
    allergens: ["wheat", "eggs", "dairy"],
  }),
  dish({
    id: "string-hopper-kottu",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "String hopper kottu",
    description: "Steamed rice-noodle nests chopped with chicken curry, egg and leeks. Lighter than roti kottu.",
    price: 1650,
    allergens: ["eggs"],
  }),
  dish({
    id: "vegetable-kottu",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "Vegetable kottu",
    description: "Kottu roti, cabbage, leeks and carrot on the hot plate with a vegetable curry sauce.",
    price: 1250,
    ...vegan,
    allergens: ["wheat"],
  }),
  dish({
    id: "parata-chicken",
    mealPeriod: "dinner",
    categoryId: "kottu-and-parata",
    name: "Flaky paratha & chicken curry",
    description: "Two flaky parathas, stretched and griddled, with a bowl of red chicken curry.",
    price: 1150,
    allergens: ["wheat"],
    preparationMinutes: 12,
  }),

  /* ---------- From the wok (dinner) */
  dish({
    id: "nasi-goreng",
    mealPeriod: "dinner",
    categoryId: "from-the-wok",
    name: "Nasi goreng",
    description: "Sweet soy fried rice with a fried egg on top, chicken satay and prawn crackers.",
    price: 1950,
    spiceLevel: "mild",
    allergens: ["eggs", "soy", "shellfish", "peanuts"],
  }),
  dish({
    id: "mixed-fried-rice",
    mealPeriod: "dinner",
    categoryId: "from-the-wok",
    name: "Mixed fried rice",
    description: "Chicken, prawns and egg tossed through rice over the highest flame, with chilli paste.",
    price: 2250,
    spiceLevel: "mild",
    allergens: ["eggs", "shellfish", "soy"],
  }),
  dish({
    id: "hot-butter-cuttlefish",
    mealPeriod: "dinner",
    categoryId: "from-the-wok",
    name: "Hot butter cuttlefish",
    description: "Crisp-fried cuttlefish tossed in butter, garlic, spring onion and dried chilli flakes.",
    price: 2350,
    spiceLevel: "hot",
    allergens: ["shellfish", "dairy", "wheat"],
  }),
  dish({
    id: "devilled-chicken",
    mealPeriod: "dinner",
    categoryId: "from-the-wok",
    name: "Devilled chicken",
    description: "Chicken wok-fried with onion, peppers, tomato and a sweet-hot chilli sauce.",
    price: 1950,
    spiceLevel: "hot",
    allergens: ["soy"],
  }),
  dish({
    id: "chopsuey",
    mealPeriod: "dinner",
    categoryId: "from-the-wok",
    name: "Vegetable chop suey",
    description: "Seasonal vegetables in a glossy garlic and soy sauce.",
    price: 1250,
    spiceLevel: "none",
    ...vegan,
    allergens: ["soy"],
  }),

  /* ---------- From the wood oven (all day) */
  dish({
    id: "pizza-devilled-chicken",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Devilled chicken pizza",
    description: "Devilled chicken, red onion and peppers on tomato and mozzarella, blistered in the wood-fired oven.",
    price: 3150,
    spiceLevel: "hot",
    isFeatured: true,
    allergens: ["wheat", "dairy", "soy"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-hot-butter-cuttlefish",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Hot butter cuttlefish pizza",
    description: "The hot butter cuttlefish from our wok menu on a pizza: garlic butter, spring onion and chilli flakes.",
    price: 3450,
    allergens: ["wheat", "dairy", "shellfish"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-black-pork",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Black pork & pickled onion pizza",
    description: "Our black pork curry pulled over mozzarella, finished with red onion pickled in palm vinegar.",
    price: 3650,
    spiceLevel: "hot",
    allergens: ["wheat", "dairy"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-prawn-curry-leaf",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Prawn, garlic & curry leaf pizza",
    description: "Lagoon prawns, garlic, crisp curry leaves and a squeeze of lime over a thin coconut-milk béchamel.",
    price: 3850,
    spiceLevel: "mild",
    allergens: ["wheat", "dairy", "shellfish"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-seeni-sambol",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Caramelised onion & three cheese pizza",
    description: "Slow-cooked sweet and spicy onions with mozzarella, cheddar and buffalo yoghurt.",
    price: 2950,
    allergens: ["wheat", "dairy", "fish"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-polos",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Young jackfruit & coconut pizza",
    description: "No cheese: spiced young jackfruit, tomato, fresh coconut relish and coriander.",
    price: 2750,
    ...vegan,
    allergens: ["wheat"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE],
  }),
  dish({
    id: "pizza-kochchi",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Bird's eye chilli pizza",
    description: "Three cheeses and sliced bird's eye chillies, the small green ones that bite hardest.",
    price: 2850,
    spiceLevel: "extra_hot",
    isVegetarian: true,
    allergens: ["wheat", "dairy"],
    preparationMinutes: 12,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),
  dish({
    id: "pizza-margherita",
    mealPeriod: "all_day",
    categoryId: "wood-oven",
    name: "Margherita",
    description: "San Marzano tomato, fior di latte, basil and olive oil.",
    price: 2450,
    imageUrl: image(PHOTOS.ovenPizza),
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["wheat", "dairy"],
    preparationMinutes: 10,
    optionGroups: [PIZZA_SIZE, PIZZA_EXTRAS],
  }),

  /* ---------- Short eats (all day): the bakery tray */
  dish({
    id: "fish-bun",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Spiced fish bun",
    description: "A soft triangle of bread baked around spiced tuna and potato.",
    price: 180,
    allergens: ["wheat", "fish"],
    preparationMinutes: 3,
  }),
  dish({
    id: "chinese-roll",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Crumbed egg & fish roll",
    description: "A pancake rolled around fish, egg and potato, crumbed and fried until it crackles.",
    price: 260,
    allergens: ["wheat", "fish", "eggs"],
    preparationMinutes: 3,
  }),
  dish({
    id: "seeni-sambol-bun",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Caramelised onion bun",
    description: "Sweet, dark caramelised onion baked into a glazed bun.",
    price: 170,
    spiceLevel: "mild",
    allergens: ["wheat", "fish"],
    preparationMinutes: 3,
  }),
  dish({
    id: "isso-vadai",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Prawn lentil fritters (3)",
    description: "Crisp lentil fritters with a whole prawn pressed on top.",
    price: 550,
    allergens: ["shellfish"],
    preparationMinutes: 8,
  }),
  dish({
    id: "parippu-vadai",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Lentil fritters (3)",
    description: "Split-lentil fritters with green chilli and curry leaves, crunchy at the edges.",
    price: 300,
    ...vegan,
    preparationMinutes: 6,
  }),
  dish({
    id: "fish-cutlets",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Fish cutlets (4)",
    description: "Spiced mackerel and potato, crumbed and fried. With a chilli and garlic dip.",
    price: 500,
    allergens: ["fish", "wheat", "eggs"],
    preparationMinutes: 8,
    isSoldOut: true,
  }),
  dish({
    id: "chicken-patties",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Chicken pastries (3)",
    description: "Half-moon pastries filled with chicken, potato and leek, fried until blistered.",
    price: 600,
    spiceLevel: "mild",
    allergens: ["wheat"],
    preparationMinutes: 8,
  }),
  dish({
    id: "vegetable-roti",
    mealPeriod: "all_day",
    categoryId: "short-eats",
    name: "Vegetable roti",
    description: "A thin roti folded into a triangle around curried potato and leek.",
    price: 220,
    ...vegan,
    allergens: ["wheat"],
    preparationMinutes: 4,
  }),

  /* ---------- Sweets (all day) */
  dish({
    id: "watalappan",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Coconut & jaggery custard",
    description: "Palm sugar and coconut custard steamed with cardamom and nutmeg, served cold with cashews.",
    price: 750,
    imageUrl: image(PHOTOS.caramelPudding),
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["eggs", "tree_nuts"],
    preparationMinutes: 5,
    isFeatured: true,
  }),
  dish({
    id: "curd-and-treacle",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Buffalo yoghurt with palm treacle",
    description: "Thick buffalo-milk yoghurt set in a clay pot, with a pour of palm treacle.",
    price: 650,
    imageUrl: image(PHOTOS.allDayWattalappam),
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 3,
  }),
  dish({
    id: "biscuit-pudding",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Chocolate biscuit pudding",
    description: "Tea biscuits soaked in milk and layered with chocolate and butter cream, like at every Sri Lankan birthday party.",
    price: 650,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["wheat", "dairy", "eggs"],
    preparationMinutes: 3,
  }),
  dish({
    id: "love-cake",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Love cake",
    description: "Semolina, cashews, pumpkin preserve and rosewater. The cake we bake at Christmas.",
    price: 550,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["wheat", "eggs", "tree_nuts", "dairy"],
    preparationMinutes: 3,
  }),
  dish({
    id: "kavum-kokis",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Palm sugar cakes & rosette cookies",
    description: "Little fried cakes sweetened with palm treacle, and crisp, lacy rosette cookies.",
    price: 500,
    spiceLevel: "none",
    ...vegan,
    allergens: ["wheat"],
    preparationMinutes: 3,
  }),
  dish({
    id: "fruit-salad",
    mealPeriod: "all_day",
    categoryId: "sweets",
    name: "Fruit salad & ice cream",
    description: "Papaya, pineapple, banana and passion fruit, with a scoop of vanilla.",
    price: 650,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 4,
  }),

  /* ---------- Tea & coffee (all day) */
  dish({
    id: "uva-tea",
    mealPeriod: "all_day",
    categoryId: "tea-and-coffee",
    name: "Highland black tea",
    description: "A pot of high-grown Ceylon tea from Uva, bright and brisk.",
    price: 600,
    spiceLevel: "none",
    isVegetarian: true,
    preparationMinutes: 4,
    optionGroups: [
      {
        id: "milk",
        name: "Milk & sugar",
        minSelect: 0,
        maxSelect: 2,
        options: [
          { id: "milk", name: "Milk", priceDelta: 0, isAvailable: true },
          { id: "sugar", name: "Sugar", priceDelta: 0, isAvailable: true },
        ],
      },
    ],
  }),
  dish({
    id: "kiri-the",
    mealPeriod: "all_day",
    categoryId: "tea-and-coffee",
    name: "Milk tea",
    description: "Strong tea with milk, poured from jug to jug until it froths.",
    price: 350,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 3,
  }),
  dish({
    id: "inguru-the",
    mealPeriod: "all_day",
    categoryId: "tea-and-coffee",
    name: "Ginger tea",
    description: "Black tea brewed with crushed ginger, with a piece of palm sugar on the side.",
    price: 300,
    spiceLevel: "mild",
    ...vegan,
    preparationMinutes: 3,
  }),
  dish({
    id: "hill-coffee",
    mealPeriod: "all_day",
    categoryId: "tea-and-coffee",
    name: "Hill-country coffee",
    description: "Black coffee from the hills above Kandy, sweetened with palm treacle if you like.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 4,
  }),
  dish({
    id: "iced-coffee",
    mealPeriod: "all_day",
    categoryId: "tea-and-coffee",
    name: "Iced coffee",
    description: "Coffee, milk and a scoop of vanilla over ice.",
    price: 650,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 3,
  }),

  /* ---------- Juices, coolers & faluda (all day) */
  dish({
    id: "king-coconut",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "King coconut",
    description: "A chilled orange king coconut, opened and served with a straw.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 2,
  }),
  dish({
    id: "wood-apple",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Wood apple juice",
    description: "Wood apple pulp blended with palm sugar and ice. Tart and a little earthy.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 3,
  }),
  dish({
    id: "avocado-juice",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Avocado juice",
    description: "Blended with milk and a little sugar, thick enough for a spoon.",
    price: 550,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 3,
  }),
  dish({
    id: "passion-fruit",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Passion fruit juice",
    description: "Fresh passion fruit, seeds and all, over ice.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 3,
  }),
  dish({
    id: "lime-soda",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Fresh lime soda",
    description: "Lime, soda and a pinch of salt or sugar, your call.",
    price: 350,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 2,
  }),
  dish({
    id: "faluda",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Rose milk float",
    description: "Rose syrup, cold milk, basil seeds and jelly, with a scoop of ice cream on top.",
    price: 650,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy"],
    preparationMinutes: 4,
    isFeatured: true,
  }),
  dish({
    id: "iced-milo",
    mealPeriod: "all_day",
    categoryId: "coolers",
    name: "Iced chocolate malt",
    description: "Chocolate malt shaken with cold milk, with extra malt on top.",
    price: 550,
    spiceLevel: "none",
    isVegetarian: true,
    allergens: ["dairy", "wheat"],
    preparationMinutes: 3,
  }),
  /* Soft drinks: cold from the fridge, served with ice and lime on the side. */
  dish({
    id: "coca-cola",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Coca-Cola",
    description: "The classic glass bottle, 300 ml, ice-cold.",
    price: 400,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "coke-zero",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Coca-Cola Zero Sugar",
    description: "330 ml can, no sugar.",
    price: 400,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "sprite",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Sprite",
    description: "Lemon-lime, 330 ml can.",
    price: 400,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "cream-soda",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Cream soda",
    description: "Sweet vanilla soda, served very cold.",
    price: 350,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "tonic-water",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Tonic water",
    description: "Indian tonic water, 200 ml, with a wedge of lime.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "sparkling-water",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Sparkling mineral water",
    description: "750 ml bottle for the table.",
    price: 650,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
  dish({
    id: "still-water",
    mealPeriod: "all_day",
    categoryId: "soft-drinks",
    name: "Still mineral water",
    description: "750 ml bottle for the table.",
    price: 450,
    spiceLevel: "none",
    ...vegan,
    preparationMinutes: 1,
  }),
];

/* -------------------------------------------------------------------- */
/* The server's half: mirrors getCurrentMealPeriod() in                  */
/* server/src/modules/menu/mealSchedule.ts (Asia/Colombo).               */

const MEALS: MealPeriod[] = ["breakfast", "lunch", "dinner"];

const SCHEDULE: Record<MealPeriod, [start: number, end: number]> = {
  breakfast: [8 * 60, 11 * 60],
  lunch: [11 * 60 + 30, 15 * 60],
  dinner: [17 * 60, 23 * 60 + 55],
};

function colomboMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return value("hour") * 60 + value("minute");
}

function serverActivePeriod(minutes: number): MealPeriod | null {
  return MEALS.find((period) => minutes >= SCHEDULE[period][0] && minutes < SCHEDULE[period][1]) ?? null;
}

/** The next meal to start; after dinner, tomorrow's breakfast. */
function serverNextPeriod(minutes: number): MealPeriod {
  return MEALS.find((period) => SCHEDULE[period][0] > minutes) ?? "breakfast";
}

type MockOptions = {
  /** The meal the diner asked to see (GET /api/menu?period=). */
  requested?: MealPeriod;
  /** Dev-only test hook: pretend the server clock is in this service. */
  forceNow?: MealPeriod | "none";
};

/** Sample "best sellers this week", so the badges show without a database. */
const SAMPLE_BEST_SELLERS = ["chicken-kottu", "egg-hoppers", "rice-and-five-curries", "kiribath", "devilled-chicken", "fish-cutlets", "faluda", "chicken-biriyani"];

const withSampleRanks = (item: MenuItem): MenuItem => {
  const rank = SAMPLE_BEST_SELLERS.indexOf(item.id) + 1;
  return rank > 0 ? { ...item, isBestSellerThisWeek: true, bestSellerRank: rank } : item;
};

/** The photo the mock uses for a dish. The real API has no photos yet, so menuService borrows these. */
export function mockPhoto(id: string): string {
  return ITEMS.find((item) => item.id === id)?.imageUrl ?? "";
}

const shownWith = (mealPeriod: ServicePeriod, period: MealPeriod) => mealPeriod === "all_day" || mealPeriod === period;

/** What GET /api/menu would return. */
export function mockMenuResponse(now: Date, { requested, forceNow }: MockOptions = {}): MenuResponse {
  const minutes = colomboMinutes(now);
  const activePeriod = forceNow ? (forceNow === "none" ? null : forceNow) : serverActivePeriod(minutes);
  const nextPeriod = activePeriod ? null : forceNow === "none" ? "dinner" : serverNextPeriod(minutes);
  const period = requested ?? activePeriod ?? nextPeriod ?? "breakfast";

  const categories: MenuCategory[] = CATEGORIES.map((category) => ({
    ...category,
    // Strip the mock-only field so the payload matches the contract exactly.
    items: ITEMS.filter((item) => item.categoryId === category.id && shownWith(item.mealPeriod, period)).map(
      ({ categoryId: _categoryId, ...item }) => withSampleRanks(item),
    ),
  })).filter((category) => category.items.length > 0);

  return { timezone: "Asia/Colombo", activePeriod, nextPeriod, period, categories };
}
