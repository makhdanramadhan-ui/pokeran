import { useId, type ReactNode } from 'react';

type ChoiceValue = string | number | null;

interface ChoiceGroupProps<Value extends ChoiceValue> {
  legend: string;
  value: Value;
  choices: { value: Value; label: ReactNode; detail?: string }[];
  onChange: (value: Value) => void;
}

export function ChoiceGroup<Value extends ChoiceValue>({
  legend,
  value,
  choices,
  onChange,
}: ChoiceGroupProps<Value>) {
  const name = useId();
  const selected = choices.find((choice) => choice.value === value);
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div className="choices-row">
        {choices.map((choice) => (
          <label key={String(choice.value)} className="choice">
            <input
              type="radio"
              name={name}
              value={String(choice.value)}
              checked={choice.value === value}
              onChange={() => onChange(choice.value)}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
      {selected?.detail && <p className="choices-detail">{selected.detail}</p>}
    </fieldset>
  );
}
