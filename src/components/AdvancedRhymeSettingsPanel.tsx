import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_RHYME_SETTINGS,
  RHYME_TYPES,
  settingsForPreset,
  type AdvancedRhymeSettings,
  type RhymePresetId,
  type RhymeType,
} from '../phonetics/rhymePattern';

export const PRESET_LABELS: Array<{ id: RhymePresetId; label: string; hint: string }> = [
  { id: 'classic', label: 'Classic', hint: 'The original perfect + slant lists' },
  { id: 'perfect', label: 'Perfect', hint: 'Same sounds from the last stressed vowel' },
  { id: 'slant', label: 'Slant', hint: 'Close vowels and related consonants' },
  { id: 'assonance', label: 'Assonance', hint: 'Same vowel sounds, any consonants' },
  { id: 'consonance', label: 'Consonance', hint: 'Same consonants, any vowels' },
  { id: 'multi', label: 'Multi-syllable', hint: 'Last two syllables line up' },
  { id: 'custom', label: 'Custom', hint: 'Your own advanced settings' },
];

export const RHYME_TYPE_LABELS: Record<RhymeType, string> = {
  identical: 'Identical',
  perfect: 'Perfect',
  slant: 'Slant',
  assonance: 'Assonance',
  consonance: 'Consonance',
  other: 'Other',
};

type SelectField = Exclude<
  keyof AdvancedRhymeSettings,
  'preset' | 'checkAllPronunciations' | 'exclude' | 'order'
>;

const SELECTS: Array<{
  field: SelectField;
  label: string;
  help: string;
  options: Array<[string, string]>;
}> = [
  {
    field: 'extractor',
    label: 'Sound extractor',
    help: 'Which part of the word to match',
    options: [
      ['endRhyme', 'End rhyme'],
      ['lastSyllable', 'Last syllable'],
      ['lastTwoSyllables', 'Last 2 syllables'],
      ['lastThreeSyllables', 'Last 3 syllables'],
      ['vowels', 'Vowels only'],
      ['consonants', 'Consonants only'],
      ['firstSyllable', 'First syllable'],
      ['wholeWord', 'Whole word'],
    ],
  },
  {
    field: 'consonantMatch',
    label: 'Consonant match',
    help: 'How strictly each consonant must match',
    options: [
      ['exact', 'Exact'],
      ['voicing', 'Voicing mate'],
      ['family', 'Same family'],
      ['any', 'Any consonant'],
      ['deleted', 'Deleted'],
    ],
  },
  {
    field: 'vowelMatch',
    label: 'Vowel match',
    help: 'How strictly each vowel must match',
    options: [
      ['exact', 'Exact'],
      ['shifted', 'Shifted vowels'],
      ['any', 'Any vowel'],
      ['deleted', 'Deleted'],
    ],
  },
  {
    field: 'stress',
    label: 'Stress',
    help: "Whether a vowel's stress must match",
    options: [
      ['ignore', 'Ignore'],
      ['stressedUnstressed', 'Stressed/unstressed'],
      ['exact', 'Exact stress'],
    ],
  },
  {
    field: 'allowBetween',
    label: 'Allow between',
    help: 'Extra sounds allowed inside the pattern',
    options: [
      ['none', 'Nothing'],
      ['consonants', 'Consonants'],
      ['vowels', 'Vowels'],
      ['any', 'Any sounds'],
    ],
  },
  {
    field: 'anchor',
    label: 'Anchor position',
    help: 'Where the pattern must sit in the word',
    options: [
      ['end', 'End'],
      ['start', 'Start'],
      ['inside', 'Inside'],
      ['whole', 'Whole word'],
    ],
  },
  {
    field: 'anchorEdge',
    label: 'Anchor edge',
    help: 'Extra sounds allowed at the anchored edge',
    options: [
      ['none', 'Nothing'],
      ['consonants', 'Consonants'],
      ['vowels', 'Vowels'],
      ['any', 'Any sounds'],
    ],
  },
];

const selectClass =
  'w-full px-2 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-[#171C26] border border-slate-200 dark:border-[#262E3D] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer';

interface PresetChipsProps {
  settings: AdvancedRhymeSettings;
  onChange: (next: AdvancedRhymeSettings) => void;
}

export function RhymePresetChips({ settings, onChange }: PresetChipsProps) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rhyme presets">
      {PRESET_LABELS.map(({ id, label, hint }) => {
        const active = settings.preset === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            title={hint}
            onClick={() => onChange(settingsForPreset(id, settings))}
            className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full border transition-colors cursor-pointer ${
              active
                ? 'bg-amber-500 border-amber-500 text-slate-950'
                : 'border-slate-200 dark:border-[#262E3D] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

interface PanelProps {
  settings: AdvancedRhymeSettings;
  onChange: (next: AdvancedRhymeSettings) => void;
}

export function AdvancedRhymeSettingsPanel({ settings, onChange }: PanelProps) {
  // Any manual change turns the search into a Custom one
  const update = (patch: Partial<AdvancedRhymeSettings>) =>
    onChange({ ...settings, ...patch, preset: 'custom' });

  const toggleExclude = (type: RhymeType) => {
    const exclude = settings.exclude.includes(type)
      ? settings.exclude.filter((t) => t !== type)
      : [...settings.exclude, type];
    update({ exclude });
  };

  return (
    <section
      id="advanced-rhyme-settings"
      aria-label="Advanced rhyme settings"
      className="rounded-lg border border-slate-200 dark:border-[#262E3D] bg-slate-50/60 dark:bg-[#0F131C] p-3 space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Advanced settings
        </h3>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_RHYME_SETTINGS, exclude: [...DEFAULT_RHYME_SETTINGS.exclude] })}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          Reset to default
        </button>
      </div>

      {settings.preset === 'classic' && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Classic shows the original perfect and slant lists. Change any setting
          below to switch to a Custom search.
        </p>
      )}

      <div className="grid grid-cols-2 gap-x-2.5 gap-y-2">
        <label className="flex flex-col gap-1 col-span-2 sm:col-span-1">
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">Sound extractor</span>
          <SettingSelect field="extractor" settings={settings} update={update} />
        </label>

        <div className="flex flex-col gap-1 col-span-2 sm:col-span-1">
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400" id="order-label">
            Order
          </span>
          <div
            className="flex rounded-md border border-slate-200 dark:border-[#262E3D] overflow-hidden text-xs"
            role="radiogroup"
            aria-labelledby="order-label"
          >
            {(['normal', 'reversed'] as const).map((order) => (
              <button
                key={order}
                type="button"
                role="radio"
                aria-checked={settings.order === order}
                onClick={() => update({ order })}
                className={`flex-1 py-1.5 capitalize cursor-pointer ${
                  settings.order === order
                    ? 'bg-slate-900 text-white dark:bg-[#262E3D] dark:text-slate-50'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {order}
              </button>
            ))}
          </div>
        </div>

        {SELECTS.slice(1).map(({ field, label, help }) => (
          <label key={field} className="flex flex-col gap-1" title={help}>
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">{label}</span>
            <SettingSelect field={field} settings={settings} update={update} />
          </label>
        ))}
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
        <button
          type="button"
          role="switch"
          aria-checked={settings.checkAllPronunciations}
          onClick={() => update({ checkAllPronunciations: !settings.checkAllPronunciations })}
          className={`relative w-8 h-[18px] rounded-full transition-colors shrink-0 cursor-pointer ${
            settings.checkAllPronunciations ? 'bg-amber-500' : 'bg-slate-300 dark:bg-[#262E3D]'
          }`}
        >
          <span
            className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${
              settings.checkAllPronunciations ? 'left-[16px]' : 'left-[2px]'
            }`}
          />
        </button>
        Check all dictionary pronunciations
      </label>

      <div className="space-y-1">
        <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
          Exclude rhyme types
        </span>
        <div className="flex flex-wrap gap-1.5">
          {RHYME_TYPES.map((type) => {
            const excluded = settings.exclude.includes(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={excluded}
                onClick={() => toggleExclude(type)}
                title={excluded ? `Show ${RHYME_TYPE_LABELS[type]} matches` : `Hide ${RHYME_TYPE_LABELS[type]} matches`}
                className={`px-2 py-0.5 text-[11px] rounded-md border cursor-pointer ${
                  excluded
                    ? 'border-rose-400/60 text-rose-500 dark:text-rose-300 line-through'
                    : 'border-slate-200 dark:border-[#262E3D] text-slate-600 dark:text-slate-400'
                }`}
              >
                {RHYME_TYPE_LABELS[type]}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function SettingSelect({
  field,
  settings,
  update,
}: {
  field: SelectField;
  settings: AdvancedRhymeSettings;
  update: (patch: Partial<AdvancedRhymeSettings>) => void;
}) {
  const def = SELECTS.find((s) => s.field === field)!;
  return (
    <select
      value={settings[field]}
      onChange={(e) => update({ [field]: e.target.value } as Partial<AdvancedRhymeSettings>)}
      className={selectClass}
    >
      {def.options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
