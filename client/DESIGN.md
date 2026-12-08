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
  `1250` rather than `$12.50`-style prices (Yang, Kimes & Sessarego 2009, Cornell). The home and
  menu lists show plain numerals with one "prices in rupees" note; the cart and checkout show
  `Rs. 1,250` because there the user must be certain.
  ([summary of the evidence](https://en.wikipedia.org/wiki/Menu_engineering))
- **People read menus top to bottom.** Eye-tracking does not support the "golden triangle"; diners
  scan sequentially, so order matters: signatures first.

## Type

- **Abhaya Libre** for display and dish names. It was designed in Sri Lanka and draws both Latin
  and Sinhala, so a dish can carry its Sinhala name in the same family (ආප්ප next to "Hoppers").
  That is the identity: real local typography instead of ornament.
- **Schibsted Grotesk** for interface text: sturdy and plain, with a little newspaper character.
- Navigation and small labels: 12–13px, uppercase, +0.14em tracking, like a printed menu.
- No eyebrow labels above headings. A heading carries its own weight.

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

## Opening scene

In Sri Lanka an opening begins by lighting the brass oil lamp (pol-thel pahana), so the site does
the same, once per browser session. The lake's waterline draws out from the centre; the lamp
traces itself upward as the page's real assets load; its five wicks catch from the centre
outward while light shimmers on the water; "ආයුබෝවන්" (Ayubowan, welcome) appears; then the scene
lifts away and the hero's arch opens where the lamp stood. About 3.3 s on a warm cache; any click
or key skips it (about 0.65 s). Not shown with reduced motion.

## Page structure: Home

Every section has its own job; nothing is listed twice (the services appear once, in the day
chapters; each dish is named in one place only).

1. **Hero**: the dish seen through an arched doorway that opens to full bleed on arrival.
2. **Story**: the restaurant by the lake, how the island's regions cook, and four kitchen rules.
   The words light up as you read down (scrubbed, like a lamp carried along the line).
3. **The day**: pinned photo chapters, one meal per screen, with its hours, one line on the mood
   of the kitchen at that hour and three dishes that belong to that meal only. Mobile: stacked.
4. **Spice key**: five heat levels and the vegetarian mark, placed *before* any dish list so the
   marks already mean something when the diner reaches them (also on the Menu page).
5. **Signatures**: six dishes from six cooking traditions; the photograph follows the cursor;
   tap to open on touch.
6. **The larder**: six ingredients and where on the island they come from, set as a ledger. The
   row you are reading is in full ink; the rest rest lighter.
7. **Reserve**: the dining room behind a door that opens as you scroll, plus private dining on
   the verandah.
8. **The bar**: arrack, toddy, tea and king coconut on a printed drinks board; dotted leaders draw
   in.
9. **Delivery**: the live order card customers actually get, moving through its stages as you
   scroll (received, in the pot, packed, on the way, at your door). Replaces the earlier drawn
   street map, which read as a sketch.
10. **Footer**: uncovered from beneath the page.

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
| Ministry of Crab | Publishes its principles as house rules | Four kitchen rules in the Story |
| Rambutan, Dishoom | Place is the philosophy; regional specificity | Each signature carries its tradition |
| Eleven Madison Park | Gives sourcing the homepage: named farms, named produce | The larder ledger |
| Brigadiers, Rambutan | Drinks get equal weight; local spirits | The bar board (arrack, toddy) |
| Ikoyi, Hoppers | Private dining and plain, factual booking information | Verandah room in Reserve |
| Ikoyi | Short, declarative sentences; no hyperbole | Tone of all copy |

Rules for this site: each dish is named once on Home; each section draws on a different part of
the island (Jaffna crab, southern black pork, Burgher lamprais, west-coast fish, hill-country
vegetables); ingredients are named (goraka, rampe, murunga, kithul, Maldive fish). The story, the
lakeside location, the kitchen rules and the prices are ASSUMED (`src/data/home.ts`) and need the
owners' confirmation.

## Never

Eyebrow labels, gradient text, glass cards, unicode glyphs as icons, same-size icon cards as page
structure, red buttons or red grounds, a percentage-counter preloader, a marquee of dish names,
system fonts as the display face, hot-linked images.

## Photography

Placeholder photographs are licensed from Unsplash (credits in `src/data/photos.ts` and the
footer) and saved in `src/assets/photos/`. They are stand-ins: swap them for the restaurant's own
shoot, keeping the file names.
