// Ownership: Member 1 (project owner) — UI/UX.
//
// One photograph per menu dish, keyed by the dish id. PLACEHOLDERS: licensed
// stand-ins from Unsplash (Unsplash License), saved locally in
// src/assets/menu/ (800 x 600 WebP) and never hot-linked. Each was chosen to
// show the dish itself; replace a file with the restaurant's own shot of the
// same dish, keeping its name, and the photo changes everywhere.
//
// Dishes that would look the same on the plate share one photo (SHARED).
// Dishes without an entry here keep the photo set in the menu data.

const FILES = import.meta.glob<string>("../assets/menu/*.webp", { eager: true, import: "default" });

const byId: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -".webp".length), url]),
);

/** Dish id -> the id whose photo it uses. */
const SHARED: Record<string, string> = {
  "string-hopper-kottu": "chicken-kottu",
  "vegetable-kottu": "cheese-kottu",
};

/** The photo for a menu dish, if it has one of its own. */
export const menuPhoto = (id: string): string | undefined => byId[SHARED[id] ?? id];

/** Unsplash photographers whose work stands in for the menu photos. */
export const MENU_PHOTO_CREDITS = [
  "Alfonso Scarpa",
  "Amanda Lim",
  "Ambitious Studio* | Rick Barrett",
  "American Heritage Chocolate",
  "Ananthan Chithiraikani",
  "Anil Sharma",
  "Anton",
  "Anuja Tilj",
  "Attila Lisinszky",
  "Cheene Rubin",
  "Clark Douglas",
  "Deryn Macey",
  "Empreinte",
  "georgia z",
  "Gita",
  "Igor Bakbardin",
  "Imane",
  "Inc inductgroup",
  "Ivan Yerokhin",
  "Jacob Vathikulam",
  "Jana Ohajdova",
  "Janosch Lino",
  "Jason Leung",
  "Joanie Simon",
  "Jocelyn Morales",
  "Julia Perera",
  "kabir cheema",
  "Kalindu Waranga",
  "kaouther djouada",
  "Kevin kevin",
  "Kul Ponmongkolchat",
  "L.D.I.A",
  "Laura Paraschivescu",
  "Laure Noverraz",
  "Lee B. Vining",
  "Maggie Hung",
  "Mario Raj",
  "Mayur sharma",
  "micheile henderson",
  "Milada Vigerova",
  "Mohammad Fahim",
  "montatip lilitsanong",
  "Nathan Dumlao",
  "Neon Wang",
  "Pavan Reddy",
  "Planet Kuo",
  "prabhakaran sambandam",
  "Pranjall Kumar",
  "Prefix",
  "R Eris",
  "Rachel McDermott",
  "Rashpal Singh",
  "Ravi Sharma",
  "Ripple Qian",
  "Sanchit Singh",
  "Sarabjeet Singh",
  "shraga kopstein",
  "Snappr",
  "Sxanghai Joe",
  "Valentina Tamayo",
  "VD Photography",
  "Vinit Patel",
  "Vinitha V",
  "wood chen",
  "Zoshua Colah",
];
