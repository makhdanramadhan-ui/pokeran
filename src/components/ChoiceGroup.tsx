import type { ReactNode } from 'react';

interface ChoiceGroupProps<Value extends string> {
  legend: string;
  name: string;
  value: Value;
  choices: { value: Value; label: ReactNode; detail?: string }[];
  onChange: (value: Value) => void;
}

export function ChoiceGroup<Value extends string>({
  legend,
  name,
  value,
  choices,
  onChange,
}: ChoiceGroupProps<Value>) {
  const selected = choices.find((choice) => choice.value === value);
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div className="choices-row">
        {choices.map((choice) => (
          <label key={choice.value} className="choice">
            <input
              type="radio"
              name={name}
              value={choice.value}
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
