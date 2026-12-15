// Ownership: Member 1 (project owner) — UI/UX.
import { MinusIcon, PlusIcon } from "../../components/ui/icons";
import { MAX_QUANTITY } from "../../providers/cart";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  /** Names the group for screen readers, e.g. "Quantity of Egg hoppers". */
  label: string;
  min?: number;
  max?: number;
};

export function QuantityStepper({ value, onChange, label, min = 1, max = MAX_QUANTITY }: QuantityStepperProps) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="stepper__button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="One fewer"
      >
        <MinusIcon />
      </button>
      <output className="stepper__value numerals" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="stepper__button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="One more"
      >
        <PlusIcon />
      </button>
    </div>
  );
}
