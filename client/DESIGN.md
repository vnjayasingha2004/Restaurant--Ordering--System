# Design direction: customer website

Ownership: Member 1 (project owner), UI/UX.

## The world: a Colombo garden house after dark

Not a tourist poster (elephants, flags, saffron gradients). The reference is Sri Lankan
tropical modernism, the Geoffrey Bawa tradition: lime-washed walls, dark timber, a courtyard
garden seen through tall windows, wicker lamps, brass. It is quiet and confident, and the
food is the only loud thing on the page.

What the three reference sites taught us, and what we take (ideas, never layouts or assets):

| Site | What makes it feel expensive | What we take |
|---|---|---|
| Dialed | One hero object that the page turns around; huge type the object sits in front of; colour bands that wipe over each other | One authored moment per section, not five; type at a scale that feels confident |
| Tacos Aquí | Strict two-colour system; real food photographed in warm raking light; a "menu board" list of what's on | A disciplined palette; a board of service times on screen two |
| Blanchette | Restraint: tiny letter-spaced nav, a script/serif voice, parchment ground, one deep green; lots of air | The calm: small UI type, a serif voice, generous space, one green |

## Colour, and the psychology behind it

| Token | Hex | Role |
|---|---|---|
| `--lime` | `#F3EDE2` | Ground: a lime-washed wall, warm but not yellow |
| `--linen` | `#E8DFCF` | Raised surface, dividers |
| `--timber` | `#1D1611` | Text and dark grounds: ebony, not black |
| `--timber-soft` | `#5A4A3D` | Secondary text (7:1 on lime) |
| `--garden` | `#1F3B2E` | Brand: courtyard green. Buttons, bands, the page curtain |
| `--garden-night` | `#10211A` | Night bands behind the photo chapters |
| `--wicker` | `#C7A465` | Hairlines, numerals and details on dark grounds |
| `--amber` | `#F0B46A` | The main button on dark grounds and photos. Never text on lime |
| `--garden-pale` | `#A9CDB6` | The edge and tick of a selected option on dark grounds |
| `--chilli` | `#B4432B` | Spice level only. Never a background, never a button |

Why these, from the research:

- **Food sells itself by contrast, not by a red interface.** Spence's lab found that the same
  dessert tasted sweeter and more enjoyable on a plate that contrasted with it, and that red
  *surroundings* tend to make people eat less (red reads as "stop"). So the warm reds, oranges
  and yellows live in the food photographs, and the interface around them is deep green and dark
  timber, the complementary colours that make curry and chilli look richer.
  ([BBC Science Focus](https://www.sciencefocus.com/the-human-body/the-strange-science-of-gastrophysics),
  [Frontiers in Psychology 2020](https://www.frontiersin.org/articles/10.3389/fpsyg.2020.589826/full))
- **Pictures should invite the hand.** People want food more when the picture makes it easy to
  imagine eating it: a first-person, at-the-table view, with the spoon or handle on the right
  (Elder & Krishna 2012, the "visual depiction effect"). We crop photographs close and from the
  diner's side, and prefer overhead "your plate" views for the meal chapters.
  ([review, Frontiers 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8056120/))
- **Describe dishes with the senses and the place.** Descriptive labels (geographic, nostalgic,
  sensory) raised sales of identical dishes in a field study. The headline figure (27%) comes from
  Wansink's lab and should be treated as weak evidence, but the direction is widely replicated in
  practice. ([Wansink et al. 2001](https://www.researchgate.net/publication/317165845_Descriptive_Menu_Labels'_Effect_on_Sales))
- **Prices without the currency sign on browsing surfaces.** Diners spent more when menus showed
  `1250` rather than `$12.50`-style prices (Yang, Kimes & Sessarego 2009, Cornell). Home, where
  people browse, shows plain numerals. The Menu page, basket and checkout show `Rs. 1,250` (the
  project brief requires it there, and that is where people are deciding and paying).
  ([summary of the evidence](https://en.wikipedia.org/wiki/Menu_engineering))
- **People read menus top to bottom.** Eye-tracking does not support the "golden triangle"; diners
  scan sequentially, so order matters: signatures first.

## Type

- **Abhaya Libre** for display and dish names: a calm, high-contrast serif, designed in Sri Lanka.
  The site is English only; dishes carry English names.
- **Pinyon Script** only as the restaurant's own hand: its name on the opening scene, the curtain
  between pages and the waiting states (`src/components/motion/Signature.tsx`), the line across the
  hero, and the sign-off on a confirmed booking.
- **Schibsted Grotesk** for interface text: sturdy and plain, with a little newspaper character.
- Navigation and small labels: 12–13px, uppercase, +0.14em tracking, like a printed menu.
- No eyebrow labels above headings. A heading carries its own weight.

## Buttons and selected options

One button for the whole site (`.button` in `src/styles/base.css`): square shoulders, 48px high,
small capitals. The colours come from the ground it stands on (`data-surface`, in `tokens.css`).

| | On light | On dark and on photos |
|---|---|---|
| Main | `--garden` with `--lime` text (10.5:1) | `--amber` with `--timber` text (9.7:1) |
| Second (`.button--ghost`) | green outline | cream outline |
| Selected option | pale green tint, green edge, tick | pale green tint, `--garden-pale` edge, tick |

- The filled button is the one thing on a screen that should stand out: "Order now" in the header,
  "Place order" at checkout. A second choice beside it is always the outline.
- States: a darker fill under the pointer, `scale(0.97)` when pressed, a focus ring, faded when
  disabled, and a turning ring with new words while it waits (`aria-busy`).
- **Selected is not "press me".** A chosen option (delivery, payment, guests, cellar shelf) never
  wears the solid button colour, and the tick means it does not depend on colour alone.
- The last button of an order carries its price: "Place order · Rs. 2,350". It follows the delivery
  charge, and shows no amount until that charge is known.
- Every control gives a finger about 44px. Links set as small text keep their size and get an unseen
  area around them (`.link-draw` and `.tap` in `interactions.css`).

## Motion rules (Emil Kowalski's design-engineering rules, applied)

- Eases: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for things entering;
  `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` for things moving on screen. Never `ease-in`.
- Interface feedback under 250ms; buttons press to `scale(0.97)`; exits faster than entrances.
- Hover effects only behind `(hover: hover) and (pointer: fine)`.
- Nothing grows from `scale(0)`: start at 0.95 or higher, with opacity.
- **One idea per section, never the same entrance everywhere.** The hero has the one authored
  entrance (the arched doorway opens onto the dish); every other section owns a single, different
  idea and is readable before any animation runs.
- Reduced motion: no movement, short fades only, the same content.

## Opening scene, page changes and waiting

- **Opening**: "Lakeside Restaurant" is written slowly by hand on a night-green ground, the
  tagline fades in under it, then the scene lifts onto the home page. The first visit in a
  session writes slowly (about 3 s); a reload writes it quicker. Any click or key skips it.
- **Between pages**: a click on a link drops the same night-green curtain on that frame (the click
  is caught before the router), the new page is built behind it, the name is written once in about
  1.25 s and the curtain lifts (`RouteCurtain.tsx`). No React view transitions: they stalled the
  click for about a second.
- **Waiting** (menu loading, the 3D room loading): the name writes itself on a loop instead of a
  spinner or skeleton.
- Reduced motion: none of the above; pages simply change.

## Liquid glass

The material for controls that float over content, never for content itself: the header once
scrolled (tinted with the section underneath), its menu button on phones, the menu's sticky category bar,
the basket pill, the panels and table tags over the 3D room, and the opening's Skip button. One
recipe in `src/styles/glass.css`: the backdrop blurred and saturated, a thin tint in the site's
colours, a specular sheen from the top-left and a lit top rim. With "reduce transparency" or no
`backdrop-filter` support the tint goes nearly opaque, so contrast never depends on what is behind.
Panels with small text over the 3D room use the darker `--glass-smoked`: at least 4.5:1 even in
front of a lamp.

## Rolling figures

Figures roll into place like the wheels of a phone's time picker (`RollingNumber.tsx`): each
digit is a reel that spins upward, slows, overshoots a hair and snaps on, landing left to right.
Used for the wood oven's 450° / 90 s / 48 h. Screen readers read the plain value; with reduced
motion the reels already rest on their digits.

## Page structure: Home

Every section has its own job; nothing is listed twice (the services appear once, in the day
chapters; each dish is named in one place only).

1. **Hero**: a window table as the sky over the lake turns from blue to gold. The clip plays once
   and rests on its last frame; phones, reduced motion and Save-Data get that frame as a still.
   "Lakeside" sits in the dark of the table edge with "Stay for the sunset" written across it. Two
   actions, no more: "Order now" (filled) and "Reserve a table" (outline), bottom right on wide
   screens and along the bottom on phones, clear of the word and the candle. On arrival the arched
   doorway opens, the letters rise, the script is written in and the buttons fade up.
2. **Story**: the room beside the lake (window tables, sunset), the food, and four promises.
   The words light up as you read down (scrubbed, like a lamp carried along the line).
3. **The day**: pinned photo chapters, one meal per screen, with its hours, one line on the mood
   of the kitchen at that hour and three dishes that belong to that meal only. Mobile: stacked.
4. **Spice key**: five heat levels and the vegetarian mark, placed *before* any dish list so the
   marks already mean something when the diner reaches them (also on the Menu page).
5. **Signatures**: six dishes we are known for, each with the meal it is served at; the photograph follows the cursor;
   tap to open on touch.
6. **The wood oven**: about the pizzas. A photograph of a wood-fired pizza opens from an oven-mouth
   arch as you scroll in, with a warm glow behind it; beside it the dough, the 450°C floor and four
   pizzas with prices.
7. **Beyond the dining room** (Occasions): the chef's table, the Boathouse private room, the
   terrace, celebrations and gift vouchers, set as a ledger. The row you are reading is in full
   ink; the rest rest lighter.
8. **Reserve**: a still rendered from our own 3D room (a window table at dusk, the lake outside),
   behind a door that opens as you scroll, so the photo matches the walk-in.
9. **The bar**: cocktails, wine by the glass and drinks without alcohol on a printed board;
   dotted leaders draw in.
10. **Delivery**: the live order card customers actually get, moving through its stages as you
   scroll (received, in the pot, packed, on the way, at your door). Replaces the earlier drawn
   street map, which read as a sketch.
11. **Footer**: uncovered from beneath the page.

## Page structure: Menu

1. **Head and "Now serving"**: which meal the kitchen is cooking, as the server says
   (`activePeriod`); between services, only the all-day dishes. Service hours are listed, but no
   dishes from later meals.
2. **Heat key**: the one-line version of the Home key, before any dish.
3. **Category bar**: sticky under the header; a hairline slides to the section being read;
   clicking glides there (Lenis) and moves focus to its heading.
4. **Sections**: dishes with photographs are cards (the frame opens as it scrolls in; it lifts
   and the photo zooms on hover); dishes without one follow as a printed list with dotted
   leaders. Sold out: greyed, a "Sold out" ribbon, no add button. On phones each card is a short
   row: a small photo, then the name, spice, price and add button. The description waits in the
   dialog. This took the menu from about 40 phone screens to 13.
5. **Dish dialog**: the card's photo flies into the dialog (Flip); options respect min/max;
   the price on the button is an estimate.
6. **Most ordered this week**: shown only with three dishes or more. One lonely dish looks as if
   nobody orders.
7. **Basket**: a bar rises once something is added; the drawer holds the lines and an estimated
   total. At checkout on phones, the button and its total stay at the foot of the screen. Checkout needs sign-in; until accounts exist it shows "Sign in required"
   (`src/services/session.ts` is the integration point).

Data comes only through `src/services/menuService.ts` (mock today). In development, add
`?period=breakfast|lunch|dinner|none` to the menu URL to see another service.

## Page structure: Reserve (the walk-in)

You book a table by walking into the dining room at blue hour.

1. **The question first**: date, time (30-minute slots inside service hours, Colombo time),
   guests (1–6; more is a phone call) and how long you stay (1–4 hours). Asked over the closed
   door, before anything heavy loads.
2. **The walk-in**: the doors open and you walk in (about 3 seconds). Skip is there the whole
   time. Free tables have their candle lit; taken ones are dark and dimmed. Pointing at a table,
   or focusing it in the hidden keyboard list, shows its name and seats.
3. **Looking around**: press, hold and drag (mouse or finger). The view turns like a head and
   stays where you leave it. Moving the mouse alone never moves the view, and you never walk
   freely.
4. **Sitting down**: choosing a table glides you to the chair nearest the door. The confirm
   panel slides in (a bottom sheet on phones, with the picture shifted up so the table stays in
   view). The URL keeps the choice (`?date&time&guests&for&table`).
5. **Confirming**: the booking is made only by the server. Not signed in: "Sign in to confirm",
   with a link that brings you back to the same table. Lost connection: it says so and asks
   you to press Confirm again; the server never books the same table twice for you. Booked: that table's candle warms up and
   the panel turns into the reserved card that waits on the table, with the table, day, time and
   guests large enough to read at a glance. "Back to home" walks you out through the door.

**The simple view.** A 2D floor plan (`FloorPlan.tsx`) with the same tables as real buttons.
It is used when there is no WebGL, when the device asks for reduced motion, on low-end devices
(under 4 GB memory or 4 cores), or by choice ("Switch to simple view", remembered for the visit).
Booking never needs the 3D room.

**The model.** `public/models/lakeside.glb` (desktop, about 4 MB) and `lakeside-mobile.glb`
(phones, about 1.3 MB, without bevels or the far street, with half-size textures). They are
exported from the Blender file by an export script, which also writes
`src/pages/reserve/floorPlan.json` (the plan, tables and camera views) and bakes the floor
shadows in Cycles. Re-run it after changing the .blend.

The room shows what the home page talks about: the wood-fired oven behind a kitchen pass in the
back wall, the bar, two signature dishes framed on the wall, and through the lake windows the
terrace (string lights and bistro tables on the boardwalk), a rowing boat at the jetty, the far
shore of Beira Lake and the sunset sky, which wraps all the way round. Out of the front windows
is the street: street lamps, coconut palms in the park and a row of
two- to four-storey shophouses with lit windows and rooftop water tanks. Wood, velvet, plaster,
terrazzo, brick and tile use Poly Haven textures (CC0), tinted to the palette above and saved as
WebP inside the model.

The Blender scripts (the export, and the render of the lake-view still) are Python, which the
module brief does not allow in the system, so they are kept outside this repository, next to the
.blend. They only produce assets; the running system never uses them. Table names (`Table_T01`…)
must match the server's `tableNumber`.

**Performance.** The 3D code is its own chunk, loaded (with the model, at low priority) when
the pointer or focus reaches a Reserve link. The canvas renders only while something moves.
Resolution is capped at 2× and drops if the walk-in stutters. Lenis is paused while the room is
open. GSAP owns every camera move.

In development, when the API isn't running, the room shows seeded demo tables and says so.
Production never fakes availability or a booking.

## Content

Studied before writing the copy. Sri Lankan: [Hoppers](https://hoppersrestaurants.com/),
[Kolamba](https://www.kolamba.co.uk/), [Ministry of Crab](https://www.ministryofcrab.com/) and
press on [Rambutan](https://www.timeout.com/london/restaurants/rambutan). Beyond Sri Lanka:
[Dishoom](https://www.dishoom.com/), [Ikoyi](https://www.ikoyilondon.com/),
[Brigadiers](https://www.brigadierslondon.com/), [Eleven Madison Park](https://www.elevenmadisonpark.com/)
and [Noma](https://noma.dk/).

What the strong ones do, and where it shows up here:

| Seen at | What they do | Here |
| --- | --- | --- |
| Ministry of Crab | Publishes its principles as house rules | Four promises in the Story |
| Eleven Madison Park, Noma | Private dining, the chef's table and gifts as part of the offer | Beyond the dining room |
| Brigadiers | Drinks get equal weight | The bar board |
| Ikoyi, Hoppers | Plain, factual booking information | Reserve |
| Ikoyi | Short, declarative sentences; no hyperbole | Tone of all copy |

Rules for this site:

- A premium restaurant, not a traditional or tourist one: no lessons about the island, no
  "authentic", no "journey", no Sinhala.
- The restaurant is **beside** the lake, never "on the water": window tables and a terrace with a
  lake view.
- Write like a person: talk about the food (bought that morning, made from scratch) and the view
  (the light going at sunset), in short, plain sentences.
- Every dish has an English name a first-time guest can read ("Coconut milk rice", "Milk tea",
  "Flaky paratha & chicken curry"); words diners already know stay (curry, dosa, biryani, hoppers, kottu).
- Each dish is named once on Home, with the same name as on the menu.

The story, the rooms, the promises and the prices are ASSUMED (`src/data/home.ts`) and need the
owners' confirmation.

## Never

Eyebrow labels, gradient text, glass on content (dish cards, text blocks; glass is for floating
controls only), unicode glyphs as icons, same-size icon cards as page
structure, red buttons or red grounds, a percentage-counter preloader, a marquee of dish names,
system fonts as the display face, hot-linked images.

Also never the template "tells" that pile up into a site nobody designed (each looks harmless
alone; together they make a site look generic):
- An arrow on every button. Only the one main action in a section gets one, and never a button that already shows a price.
- Numbered sections or lists ("01", "02") when the order means nothing.
- Dots between words in visible copy. Write it as a sentence ("Tue 15 Dec at 19.00, 2 guests");
  the browser tab title and the price on a button ("Place order · Rs. 2,350") are the only places
  for "·".
- A coloured bar down the left of a callout. Use a hairline above it, as the rest of the site does.
- Made-up figures. Every number on the page (the oven's 450°, 90 s, 48 h) must be one the kitchen
  can stand behind.
The test for anything new: would it exist if a template hadn't put it there?

## Photography

Placeholder photographs come from Unsplash (photographers in `src/data/photos.ts`) and are saved
in `src/assets/photos/`. This is a student project that is not published, so the site itself
shows no photo credits. They are stand-ins: swap them for the restaurant's own
shoot, keeping the file names.

Every menu dish has its own photo, chosen to show that dish (800 x 600 WebP in
`src/assets/menu/<dish-id>.webp`, mapped in `src/data/menuPhotos.ts`). A few are close stand-ins
where no free photo of the exact dish exists (kiribath, lamprais, wood apple juice, cream soda,
string hopper kottu). The kottu
photos come from Wikimedia Commons (CC BY-SA 4.0): Kotthu.jpg by Hasindu pabasara, Kottu.jpg by
Janice99999999999, Kottu_Roti_(mit_Meeresfrüchten).jpg by Dankesie, Chicken_Kottu.jpg by Dan arndt
and Veg_Kothu_Parotta_served_in_Tamil_Nadu_(cropped).JPG by KARTY JazZ, cropped and resized. Replace a
file with the restaurant's own shot of the dish, keeping its name.
