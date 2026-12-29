import { PASSKEY_LENGTH } from '../../shared/protocol.ts';

interface PasskeyFieldProps {
  label: string;
  value: string;
  onChange: (passkey: string) => void;
  autoFocus?: boolean;
}

export function PasskeyField({ label, value, onChange, autoFocus = false }: PasskeyFieldProps) {
  return (
    <label className="field">
      {label}
      <input
        className="passkey-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={PASSKEY_LENGTH}
        pattern={`\\S{${PASSKEY_LENGTH}}`}
        title={`${PASSKEY_LENGTH} karakter tanpa spasi`}
        placeholder="••••"
        autoCapitalize="none"
        autoComplete="off"
        autoFocus={autoFocus}
        spellCheck={false}
        required
      />
    </label>
  );
}
