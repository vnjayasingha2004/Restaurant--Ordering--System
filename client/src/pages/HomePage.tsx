// Ownership: Member 1 (project owner) — UI/UX.
//
// Home. Structure and reasoning: client/DESIGN.md ("Page structure: Home").
import { BRAND } from "../config/brand";
import { useSlideIn } from "../lib/useSlideIn";
import { BarBoard } from "./home/BarBoard";
import { DayChapters } from "./home/DayChapters";
import { Delivery } from "./home/Delivery";
import { Hero } from "./home/Hero";
import { Occasions } from "./home/Occasions";
import { ReserveDoor } from "./home/ReserveDoor";
import { WoodOven } from "./home/WoodOven";
import { Signatures } from "./home/Signatures";
import { SpiceKey } from "./home/SpiceKey";
import { Story } from "./home/Story";

export function HomePage() {
  useSlideIn();

  return (
    <>
      <title>{`${BRAND.name} · By the lake, Colombo`}</title>
      <Hero />
      <Story />
      <DayChapters />
      {/* The heat and vegetarian key comes before the dishes that use it. */}
      <SpiceKey />
      <Signatures />
      <WoodOven />
      <Occasions />
      <ReserveDoor />
      <BarBoard />
      <Delivery />
    </>
  );
}
