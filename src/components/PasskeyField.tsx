import { PASSKEY_LENGTH } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';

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
        placeholder="••••"
        autoCapitalize="none"
        autoComplete="off"
        autoFocus={autoFocus}
        spellCheck={false}
        required
      />
      <span className="field-error">{messages().setup.passkeyInvalid(PASSKEY_LENGTH)}</span>
    </label>
  );
}
