// Ownership: Member 1 (project owner) — UI/UX.
//
// The heat and vegetarian marks from the spice key, on a dish. Icons are
// hidden from screen readers; one plain sentence says the same thing.
import { ChilliIcon, LeafIcon } from "../../components/ui/icons";
import type { MenuItem, SpiceLevel } from "../../types/menu";

const HEAT: Record<SpiceLevel, { chillies: number; name: string }> = {
  none: { chillies: 0, name: "No heat" },
  mild: { chillies: 1, name: "Mild" },
  medium: { chillies: 2, name: "Medium" },
  hot: { chillies: 3, name: "Hot" },
  extra_hot: { chillies: 4, name: "Extra hot" },
};

export function DishMarks({ item }: { item: MenuItem }) {
  const heat = HEAT[item.spiceLevel];
  const diet = item.isVegan ? "vegan" : item.isVegetarian ? "vegetarian" : null;
  const spoken = [heat.name, diet].filter(Boolean).join(", ");

  if (heat.chillies === 0 && !diet) return <span className="visually-hidden">{spoken}</span>;

  return (
    <span className="marks">
      {heat.chillies > 0 && (
        <span className="marks__heat" aria-hidden="true">
          {Array.from({ length: heat.chillies }, (_, i) => (
            <ChilliIcon key={i} />
          ))}
        </span>
      )}
      {diet && (
        <span className="marks__veg" aria-hidden="true">
          <LeafIcon />
          {item.isVegan && <span className="marks__vegan">Vegan</span>}
        </span>
      )}
      <span className="visually-hidden">{spoken}</span>
    </span>
  );
}
