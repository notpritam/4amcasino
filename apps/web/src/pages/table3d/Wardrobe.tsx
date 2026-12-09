import { useRef, useState } from 'react';
import { Check, Shuffle, X } from '@phosphor-icons/react';
import { api } from '../../shared/api.ts';
import { useStore } from '../../shared/store.ts';
import { CharacterPreview } from './CharacterPreview.tsx';
import {
  BEARDS,
  COLORS,
  FEMALE_HAIRS,
  FX,
  GENDERS,
  GLASSES,
  HAIR_COLORS,
  HEADWEAR,
  MALE_HAIRS,
  OUTFITS,
  PRESETS,
  SKIN_TONES,
  parseAvatar,
  resolveHumanLook,
  type Avatar3D,
} from './avatar.ts';

function materialize(cfg: Avatar3D): Avatar3D {
  const look = resolveHumanLook(cfg);
  return {
    ...cfg,
    c: look.suitColor,
    t: look.accentColor,
    gender: look.gender,
    skin: look.skin,
    outfit: look.outfit,
    hair: look.hair,
    hairColor: look.hairColor,
    beard: look.beard,
    glasses: look.glasses,
    headwear: look.headwear,
  };
}

export function Wardrobe({ initial, onClose }: { initial: Avatar3D; onClose(): void }) {
  const [draft, setDraft] = useState<Avatar3D>(() => materialize(initial));
  const [saved, setSaved] = useState<Avatar3D>(() => materialize(initial));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const saving = useRef(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const look = resolveHumanLook(draft);
  const hairOptions = look.gender === 'male' ? MALE_HAIRS : FEMALE_HAIRS;

  const update = (next: Avatar3D) => {
    setDraft(next);
    setMessage('');
    setError('');
  };

  const save = async () => {
    if (saving.current) return;
    const savingUserId = useStore.getState().auth.userId;
    saving.current = true;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api.updateProfile({ avatar3d: JSON.stringify(draft) });
      const store = useStore.getState();
      if (store.room && store.auth.userId === savingUserId)
        store.setRoom({
          ...store.room,
          players: store.room.players.map((p) =>
            p.userId === store.auth.userId ? { ...p, avatar3d: JSON.stringify(draft) } : p,
          ),
        });
      setSaved(draft);
      setMessage('Saved. Your character is ready for the table.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const shuffle = () => {
    const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)]!;
    const gender = pick(GENDERS);
    const hairs = gender === 'male' ? MALE_HAIRS : FEMALE_HAIRS;
    update({
      ...draft,
      gender,
      skin: pick(SKIN_TONES).value,
      outfit: pick(OUTFITS).value,
      c: pick(COLORS).value,
      hair: pick(hairs).value,
      hairColor: pick(HAIR_COLORS).value,
      beard: gender === 'male' ? pick(BEARDS).value : 'none',
      headwear: pick(HEADWEAR).value,
      glasses: pick(GLASSES).value,
      fx: pick(FX),
    });
  };

  return (
    <section className="lounge-panel wardrobe" aria-label="Character studio">
      <div className="panel-heading">
        <div>
          <h2>Character Studio</h2>
          <p>Tailor your look for the high-stakes room.</p>
        </div>
        <button
          autoFocus
          className="lounge-icon"
          aria-label="Close character studio"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <CharacterPreview cfg={draft} />
      <div className="wardrobe-scroll">
        <div className="wardrobe-section">
          <div className="field-heading">
            <h3>Signature looks</h3>
            <button className="text-button" onClick={shuffle} disabled={busy}>
              <Shuffle size={14} /> Shuffle
            </button>
          </div>
          <div className="preset-grid">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                disabled={busy}
                aria-pressed={
                  draft.outfit === preset.cfg.outfit &&
                  draft.gender === preset.cfg.gender &&
                  draft.c === preset.cfg.c
                }
                onClick={() => update(materialize(preset.cfg))}
              >
                <span className="preset-colors">
                  <i style={{ background: preset.cfg.c }} />
                  <i style={{ background: preset.cfg.hairColor ?? preset.cfg.t }} />
                </span>
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Character</legend>
          <div className="segment-control">
            {GENDERS.map((g) => (
              <button
                key={g}
                aria-pressed={look.gender === g}
                onClick={() => {
                  const nextHairs = g === 'male' ? MALE_HAIRS : FEMALE_HAIRS;
                  update({
                    ...draft,
                    gender: g,
                    hair: nextHairs[0]!.value,
                    beard: g === 'male' ? (draft.beard ?? 'none') : 'none',
                  });
                }}
              >
                {g === 'male' ? 'Gentleman' : 'Lady'}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Complexion</legend>
          <div className="swatches">
            {SKIN_TONES.map(({ value, name, swatch }) => (
              <button
                key={value}
                className="color-swatch"
                title={name}
                aria-label={`Complexion ${name}`}
                aria-pressed={look.skin === value}
                style={{ background: swatch }}
                onClick={() => update({ ...draft, skin: value })}
              >
                {look.skin === value && <Check size={16} weight="bold" />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Attire</legend>
          <div className="preset-grid">
            {OUTFITS.map((o) => (
              <button
                key={o.value}
                aria-pressed={look.outfit === o.value}
                onClick={() => update({ ...draft, outfit: o.value })}
              >
                {o.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Suit fabric</legend>
          <div className="swatches">
            {COLORS.map(({ value, name }) => (
              <button
                key={value}
                className="color-swatch"
                title={name}
                aria-label={`Suit color ${name}`}
                aria-pressed={look.suitColor.toLowerCase() === value.toLowerCase()}
                style={{ background: value }}
                onClick={() => update({ ...draft, c: value })}
              >
                {look.suitColor.toLowerCase() === value.toLowerCase() && (
                  <Check size={16} weight="bold" />
                )}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Hair style</legend>
          <div className="preset-grid">
            {hairOptions.map((h) => (
              <button
                key={h.value}
                aria-pressed={look.hair === h.value}
                onClick={() => update({ ...draft, hair: h.value })}
              >
                {h.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Hair color</legend>
          <div className="swatches">
            {HAIR_COLORS.map(({ value, name }) => (
              <button
                key={value}
                className="color-swatch"
                title={name}
                aria-label={`Hair color ${name}`}
                aria-pressed={look.hairColor.toLowerCase() === value.toLowerCase()}
                style={{ background: value }}
                onClick={() => update({ ...draft, hairColor: value })}
              >
                {look.hairColor.toLowerCase() === value.toLowerCase() && (
                  <Check size={16} weight="bold" />
                )}
              </button>
            ))}
          </div>
        </fieldset>

        {look.gender === 'male' && (
          <fieldset className="wardrobe-section" disabled={busy}>
            <legend>Facial hair</legend>
            <div className="segment-control">
              {BEARDS.map((b) => (
                <button
                  key={b.value}
                  aria-pressed={look.beard === b.value}
                  onClick={() => update({ ...draft, beard: b.value })}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Headwear</legend>
          <div className="preset-grid">
            {HEADWEAR.map((h) => (
              <button
                key={h.value}
                aria-pressed={look.headwear === h.value}
                onClick={() => update({ ...draft, headwear: h.value })}
              >
                {h.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Eyewear</legend>
          <div className="preset-grid">
            {GLASSES.map((g) => (
              <button
                key={g.value}
                aria-pressed={look.glasses === g.value}
                onClick={() => update({ ...draft, glasses: g.value })}
              >
                {g.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="wardrobe-section" disabled={busy}>
          <legend>Exit effect</legend>
          <div className="segment-control">
            {FX.map((fx) => (
              <button
                key={fx}
                aria-pressed={draft.fx === fx}
                onClick={() => update({ ...draft, fx })}
              >
                {fx}
              </button>
            ))}
          </div>
          <p className="field-hint">Your send-off when your stack reaches zero.</p>
        </fieldset>
      </div>
      <div className="wardrobe-footer">
        {error && (
          <p className="lounge-error" role="alert">
            Couldn’t save: {error} Try again.
          </p>
        )}
        {message && (
          <p className="save-feedback" role="status">
            <Check size={15} />
            {message}
          </p>
        )}
        <div className="wardrobe-actions">
          <button
            className="lounge-button"
            disabled={!dirty || busy}
            onClick={() => update(materialize(parseAvatar(JSON.stringify(saved))))}
          >
            Reset
          </button>
          <button
            className="lounge-button primary"
            disabled={!dirty || busy}
            onClick={() => void save()}
          >
            {busy ? 'Saving…' : message ? 'Saved' : 'Save character'}
          </button>
        </div>
        <p className="field-hint">
          {dirty
            ? 'Unsaved changes. Save to wear this at the table.'
            : 'Seen by everyone at your table.'}
        </p>
      </div>
    </section>
  );
}
