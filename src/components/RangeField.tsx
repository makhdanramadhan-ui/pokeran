interface RangeFieldProps {
  label: string;
  value: number;
  valueText: string;
  limits: { min: number; max: number; step: number };
  onChange: (value: number) => void;
}

export function RangeField({ label, value, valueText, limits, onChange }: RangeFieldProps) {
  return (
    <label className="field range-field">
      <span>{label}</span>
      <output>{valueText}</output>
      <input
        type="range"
        {...limits}
        value={value}
        aria-valuetext={valueText}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}
