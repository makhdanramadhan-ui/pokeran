import { MAX_PLAYERS_WITH_CHOSEN_HAND } from '../../shared/honesty.ts';
import {
  BANTING_HAND_SIZES,
  HONESTY_HAND_SIZES,
  PLAYER_LIMITS,
  STARTING_CHIPS,
  TURN_SECONDS,
  type BantingSettings,
  type GameSetup,
  type HoldemSettings,
  type HonestySettings,
} from '../../shared/settings.ts';
import { formatChips } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { RangeField } from './RangeField.tsx';

interface SettingsFieldsProps {
  setup: GameSetup;
  playerCount?: number;
  seatedCount?: number;
  onChange: (setup: GameSetup) => void;
}

export function SettingsFields({
  setup,
  playerCount,
  seatedCount = 0,
  onChange,
}: SettingsFieldsProps) {
  const { people, setup: t } = messages();
  const { turnSeconds } = setup.settings;
  const isOnline = playerCount === undefined;
  return (
    <>
      {isOnline && setup.game === 'banting' && <p className="choices-detail">{t.fourPlayers}</p>}
      {isOnline && setup.game !== 'banting' && (
        <RangeField
          label={t.playerLimit}
          value={setup.settings.playerLimit}
          valueText={people(setup.settings.playerLimit)}
          limits={{
            ...PLAYER_LIMITS[setup.game],
            min: Math.max(PLAYER_LIMITS[setup.game].min, seatedCount),
          }}
          onChange={(playerLimit) =>
            onChange({ ...setup, settings: { ...setup.settings, playerLimit } } as GameSetup)
          }
        />
      )}
      <RangeField
        label={t.turnTime}
        value={turnSeconds}
        valueText={t.seconds(turnSeconds)}
        limits={TURN_SECONDS}
        onChange={(seconds) =>
          onChange({ ...setup, settings: { ...setup.settings, turnSeconds: seconds } } as GameSetup)
        }
      />
      {setup.game === 'holdem' && (
        <HoldemFields
          settings={setup.settings}
          onChange={(settings) => onChange({ game: 'holdem', settings })}
        />
      )}
      {setup.game === 'banting' && (
        <BantingFields
          settings={setup.settings}
          onChange={(settings) => onChange({ game: 'banting', settings })}
        />
      )}
      {setup.game === 'honesty' && (
        <HonestyFields
          settings={setup.settings}
          isCrowded={(playerCount ?? 0) > MAX_PLAYERS_WITH_CHOSEN_HAND}
          onChange={(settings) => onChange({ game: 'honesty', settings })}
        />
      )}
    </>
  );
}

interface FieldsProps<Settings> {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

function HoldemFields({ settings, onChange }: FieldsProps<HoldemSettings>) {
  const t = messages().setup;
  return (
    <RangeField
      label={t.startingChips}
      value={settings.startingChips}
      valueText={t.chips(formatChips(settings.startingChips))}
      limits={STARTING_CHIPS}
      onChange={(startingChips) => onChange({ ...settings, startingChips })}
    />
  );
}

function BantingFields({ settings, onChange }: FieldsProps<BantingSettings>) {
  const t = messages().setup;
  return (
    <>
      <ChoiceGroup
        legend={t.cardsPerPlayer}
        name="hand-size"
        value={settings.handSize}
        onChange={(handSize) => onChange({ ...settings, handSize })}
        choices={BANTING_HAND_SIZES.map((size) => ({
          value: size,
          label: size,
          detail: t.bantingHandDetail[size],
        }))}
      />
      <ChoiceGroup
        legend={t.starter}
        name="starter"
        value={settings.starter}
        onChange={(starter) => onChange({ ...settings, starter })}
        choices={[
          { value: 'lowest', label: t.lowest, detail: t.lowestDetail },
          { value: 'champion', label: t.champion, detail: t.championDetail },
        ]}
      />
    </>
  );
}

function HonestyFields({
  settings,
  isCrowded,
  onChange,
}: FieldsProps<HonestySettings> & { isCrowded: boolean }) {
  const t = messages().setup;
  if (isCrowded) return <p className="choices-detail">{t.crowdedHand}</p>;
  return (
    <ChoiceGroup
      legend={t.cardsPerPlayer}
      name="hand-size"
      value={settings.handSize}
      onChange={(handSize) => onChange({ ...settings, handSize })}
      choices={[
        { value: null, label: t.automatic, detail: t.automaticDetail },
        ...HONESTY_HAND_SIZES.map((size) => ({
          value: size,
          label: size,
          detail: t.honestyHandDetail,
        })),
      ]}
    />
  );
}
