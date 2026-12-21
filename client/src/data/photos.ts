// Ownership: Member 1 (project owner) — UI/UX.
//
// Photograph registry. PLACEHOLDERS: licensed stand-ins from Unsplash (Unsplash
// License), saved locally — never hot-linked. Replace the files in
// src/assets/photos/ with the restaurant's own shoot, keeping the names.
import allDayWattalappam from "../assets/photos/allday-wattalappam.webp";
import allDayWattalappam800 from "../assets/photos/allday-wattalappam-800.webp";
import barBackShelf from "../assets/photos/bar-back-shelf.webp";
import barBackShelf800 from "../assets/photos/bar-back-shelf-800.webp";
import deliveryRider from "../assets/photos/delivery-rider-night.webp";
import deliveryRider800 from "../assets/photos/delivery-rider-night-800.webp";
import breakfastHoppers from "../assets/photos/breakfast-hoppers.webp";
import breakfastHoppers800 from "../assets/photos/breakfast-hoppers-800.webp";
import breakfastSpread from "../assets/photos/breakfast-spread.webp";
import breakfastSpread800 from "../assets/photos/breakfast-spread-800.webp";
import dinnerDarkBowl from "../assets/photos/dinner-dark-bowl.webp";
import dinnerDarkBowl800 from "../assets/photos/dinner-dark-bowl-800.webp";
import dishCaramelPudding from "../assets/photos/dish-caramel-pudding.webp";
import dishCaramelPudding800 from "../assets/photos/dish-caramel-pudding-800.webp";
import dishClayPotCurry from "../assets/photos/dish-clay-pot-chicken-curry.webp";
import dishClayPotCurry800 from "../assets/photos/dish-clay-pot-chicken-curry-800.webp";
import dishFishCurry from "../assets/photos/dish-fish-curry.webp";
import dishFishCurry800 from "../assets/photos/dish-fish-curry-800.webp";
import dishPolRoti from "../assets/photos/dish-pol-roti.webp";
import dishPolRoti800 from "../assets/photos/dish-pol-roti-800.webp";
import dishYellowRice from "../assets/photos/dish-yellow-rice-curry.webp";
import dishYellowRice800 from "../assets/photos/dish-yellow-rice-curry-800.webp";
import heroDarkBowl from "../assets/photos/hero-dark-bowl.webp";
import heroDarkBowl800 from "../assets/photos/hero-dark-bowl-800.webp";
import heroDuskEnd from "../assets/photos/hero-dusk-end.webp";
import heroDuskEnd800 from "../assets/photos/hero-dusk-end-800.webp";
import heroDuskStart from "../assets/photos/hero-dusk-start.webp";
import heroDuskStart800 from "../assets/photos/hero-dusk-start-800.webp";
import kitchenClayPot from "../assets/photos/kitchen-clay-pot.webp";
import kitchenClayPot800 from "../assets/photos/kitchen-clay-pot-800.webp";
import kitchenCook from "../assets/photos/kitchen-cook.webp";
import kitchenCook800 from "../assets/photos/kitchen-cook-800.webp";
import reserveLakeView from "../assets/photos/reserve-lake-view.webp";
import reserveLakeView800 from "../assets/photos/reserve-lake-view-800.webp";
import ovenPizza from "../assets/photos/oven-pizza.webp";
import ovenPizza800 from "../assets/photos/oven-pizza-800.webp";
import storyTastingCourse from "../assets/photos/story-tasting-course.webp";
import storyTastingCourse800 from "../assets/photos/story-tasting-course-800.webp";
import lunchRiceAndCurry from "../assets/photos/lunch-rice-and-curry.webp";
import lunchRiceAndCurry800 from "../assets/photos/lunch-rice-and-curry-800.webp";
import placeDiningRoom from "../assets/photos/place-dining-room.webp";
import placeDiningRoom800 from "../assets/photos/place-dining-room-800.webp";

export type Photo = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  alt: string;
  /** Unsplash photographer, shown in the footer credit line. */
  credit: string;
};

function photo(large: string, small: string, largeWidth: number, width: number, height: number, alt: string, credit: string): Photo {
  return { src: large, srcSet: `${small} 800w, ${large} ${largeWidth}w`, width, height, alt, credit };
}

export const PHOTOS = {
  heroDarkBowl: photo(heroDarkBowl, heroDarkBowl800, 2400, 2400, 3600, "A dark lacquered bowl of shredded curry with egg, tomato, red chilli and herbs on a timber table", "abror alifiano"),
  heroDuskStart: photo(heroDuskStart, heroDuskStart800, 1920, 1920, 1080, "A candlelit window table with two cups, looking out over Beira Lake to palms and lit apartment towers at dusk", ""),
  heroDuskEnd: photo(heroDuskEnd, heroDuskEnd800, 1920, 1920, 1080, "A candlelit window table looking out over Beira Lake as the sky over the far shore turns pink and gold", ""),
  breakfastHoppers: photo(breakfastHoppers, breakfastHoppers800, 1600, 1600, 2133, "Two crisp-edged hoppers on a leaf-lined basket above yellow rice, lotus-root curry and gotukola sambol", "Zoshua Colah"),
  lunchRiceAndCurry: photo(lunchRiceAndCurry, lunchRiceAndCurry800, 1600, 1600, 1200, "Rice and curry served on a banana leaf, seen from above", "Zoshua Colah"),
  dinnerDarkBowl: photo(dinnerDarkBowl, dinnerDarkBowl800, 1600, 1600, 1067, "Close view of a curry bowl with egg and sliced red chilli in low evening light", "abror alifiano"),
  allDayWattalappam: photo(allDayWattalappam, allDayWattalappam800, 1600, 1600, 2400, "A set custard pudding with cream and citrus zest in a pool of dark syrup", "Kouji Tsuru"),
  polRoti: photo(dishPolRoti, dishPolRoti800, 1600, 1600, 1194, "Pol roti on a wooden plate with lunu miris, dhal and curry leaves", "Nilantha Sanjeewa"),
  clayPotCurry: photo(dishClayPotCurry, dishClayPotCurry800, 1200, 1200, 2134, "A deep red curry in a black clay pot with a red spoon", "Naveen Varghese"),
  fishCurry: photo(dishFishCurry, dishFishCurry800, 1600, 1600, 2400, "A yellow coconut fish curry in a dark bowl, scattered with herbs", "Bruna Branco"),
  yellowRice: photo(dishYellowRice, dishYellowRice800, 1600, 1600, 1067, "A rich curry beside yellow rice and flatbread", "Lola Azizada"),
  caramelPudding: photo(dishCaramelPudding, dishCaramelPudding800, 1600, 1600, 1067, "A caramel custard pudding in a small glass dish", "Genri Kura"),
  breakfastSpread: photo(breakfastSpread, breakfastSpread800, 1600, 1600, 896, "A banana leaf spread with hoppers, sambols and curries", "Anil Sharma"),
  kitchenCook: photo(kitchenCook, kitchenCook800, 1600, 1600, 2125, "A cook stirring a pot at a home stove", "Raveesha Nethmina"),
  kitchenClayPot: photo(kitchenClayPot, kitchenClayPot800, 1600, 1600, 2400, "Hands pouring into a clay cooking pot over a wood fire", "Morgan Nott"),
  ovenPizza: photo(ovenPizza, ovenPizza800, 1600, 1600, 1067, "A Margherita with a blistered, leopard-spotted crust in the mouth of a wood-fired oven, logs burning behind it", "Fabrizio Pullara"),
  tastingCourse: photo(storyTastingCourse, storyTastingCourse800, 1600, 1600, 2400, "A chef holding a course of raw tuna with herbs on a white stoneware plate, in a shaft of evening light", "Tommaso Ubezio"),
  /** Rendered in Blender from our own 3D room, so it matches the walk-in. */
  lakeView: photo(reserveLakeView, reserveLakeView800, 1200, 1200, 1760, "A table for two by the tall windows at dusk, a candle lit, the lake and a jetty outside", ""),
  diningRoom: photo(placeDiningRoom, placeDiningRoom800, 1600, 1600, 2400, "A dark timber dining table under a wicker lamp, in front of tall windows onto a rain-wet garden", "Ivenory"),
  barShelf: photo(barBackShelf, barBackShelf800, 1600, 1600, 1061, "A long back bar lit warm from below, its shelves full of spirit bottles", "Edgar Chaparro"),
  deliveryRider: photo(deliveryRider, deliveryRider800, 1600, 1600, 1140, "A rider with a delivery box on a red scooter, moving fast along a lit city street at night", "Rowan Freeman"),
} satisfies Record<string, Photo>;
