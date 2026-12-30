import { MAX_NAME_LENGTH } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';

interface NameFieldProps {
  value: string;
  onChange: (name: string) => void;
  autoFocus?: boolean;
}

export function NameField({ value, onChange, autoFocus = false }: NameFieldProps) {
  const t = messages().setup;
  return (
    <label className="field">
      {t.name}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_NAME_LENGTH}
        pattern=".*\S.*"
        autoComplete="nickname"
        autoFocus={autoFocus}
        required
      />
      <span className="field-error">{t.nameMissing}</span>
    </label>
  );
}
