import { MAX_NAME_LENGTH } from '../../shared/protocol.ts';

interface NameFieldProps {
  value: string;
  onChange: (name: string) => void;
  autoFocus?: boolean;
}

export function NameField({ value, onChange, autoFocus = false }: NameFieldProps) {
  return (
    <label className="field">
      Nama kamu
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_NAME_LENGTH}
        pattern=".*\S.*"
        autoComplete="nickname"
        autoFocus={autoFocus}
        required
      />
      <span className="field-error">Isi nama kamu dulu.</span>
    </label>
  );
}
