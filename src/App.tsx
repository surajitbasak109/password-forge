import { useReducer, useRef } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

type CharSetKey = 'uppercase' | 'lowercase' | 'numbers' | 'symbols';

interface CharSetConfig {
  label: string;
  chars: string;
  example: string;
}

interface Options {
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

interface StrengthInfo {
  label: string;
  pct: number;
  color: string;
  glow: string;
}

interface AppState {
  options: Options;
  length: number;
  password: string;
  copied: boolean;
  spin: boolean;
  flash: boolean;
}

type AppAction =
  | { type: 'REGEN' }
  | { type: 'SET_LENGTH'; payload: number }
  | { type: 'TOGGLE_OPTION'; payload: CharSetKey }
  | { type: 'SET_COPIED'; payload: boolean }
  | { type: 'SET_SPIN'; payload: boolean }
  | { type: 'SET_FLASH'; payload: boolean };

// ─── Constants ────────────────────────────────────────────────────────────────

const CHAR_SETS: Record<CharSetKey, CharSetConfig> = {
  uppercase: {
    label: 'Uppercase',
    chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    example: 'A–Z',
  },
  lowercase: {
    label: 'Lowercase',
    chars: 'abcdefghijklmnopqrstuvwxyz',
    example: 'a–z',
  },
  numbers: { label: 'Numbers', chars: '0123456789', example: '0–9' },
  symbols: {
    label: 'Symbols',
    chars: '!@#$%^&*()_+-=[]{}|;:,.<>?',
    example: '!@#',
  },
};

const DEFAULT_OPTIONS: Options = {
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
};

// ─── Utilities ────────────────────────────────────────────────────────────────

function generatePassword(length: number, options: Options): string {
  const activeKeys = (Object.keys(options) as CharSetKey[]).filter(
    (k) => options[k],
  );
  if (!activeKeys.length) return '';
  const pool = activeKeys.map((k) => CHAR_SETS[k].chars).join('');
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (v) => pool[v % pool.length]).join('');
}

function calcEntropy(length: number, options: Options): number {
  const activeKeys = (Object.keys(options) as CharSetKey[]).filter(
    (k) => options[k],
  );
  const poolSize = activeKeys.reduce(
    (s, k) => s + CHAR_SETS[k].chars.length,
    0,
  );
  if (!poolSize) return 0;
  return Math.floor(length * Math.log2(poolSize));
}

function strengthFromEntropy(entropy: number): StrengthInfo {
  if (entropy < 28)
    return {
      label: 'Very weak',
      pct: 10,
      color: '#ff3b3b',
      glow: 'rgba(255,59,59,0.4)',
    };
  if (entropy < 40)
    return {
      label: 'Weak',
      pct: 28,
      color: '#ff8c00',
      glow: 'rgba(255,140,0,0.4)',
    };
  if (entropy < 60)
    return {
      label: 'Fair',
      pct: 52,
      color: '#f5c518',
      glow: 'rgba(245,197,24,0.4)',
    };
  if (entropy < 80)
    return {
      label: 'Strong',
      pct: 76,
      color: '#39d98a',
      glow: 'rgba(57,217,138,0.4)',
    };
  return {
    label: 'Very strong',
    pct: 100,
    color: '#00e5ff',
    glow: 'rgba(0,229,255,0.4)',
  };
}

// ─── Reducer ─────────────────────────────────────────────────────────────────

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'REGEN':
      return {
        ...state,
        password: generatePassword(state.length, state.options),
        spin: true,
        flash: true,
      };

    case 'SET_LENGTH': {
      const length = action.payload;
      return {
        ...state,
        length,
        password: generatePassword(length, state.options),
      };
    }

    case 'TOGGLE_OPTION': {
      const key = action.payload;
      const active = (Object.keys(state.options) as CharSetKey[]).filter(
        (k) => state.options[k],
      );
      if (state.options[key] && active.length === 1) return state;
      const options = { ...state.options, [key]: !state.options[key] };
      return {
        ...state,
        options,
        password: generatePassword(state.length, options),
      };
    }

    case 'SET_COPIED':
      return { ...state, copied: action.payload };
    case 'SET_SPIN':
      return { ...state, spin: action.payload };
    case 'SET_FLASH':
      return { ...state, flash: action.payload };

    default:
      return state;
  }
}

const initialState: AppState = {
  options: DEFAULT_OPTIONS,
  length: 10,
  password: generatePassword(10, DEFAULT_OPTIONS),
  copied: false,
  spin: false,
  flash: false,
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { options, length, password, copied, spin, flash } = state;
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const regen = (): void => {
    dispatch({ type: 'REGEN' });
    setTimeout(() => dispatch({ type: 'SET_SPIN', payload: false }), 400);
    setTimeout(() => dispatch({ type: 'SET_FLASH', payload: false }), 200);
  };

  const handleLengthChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    dispatch({ type: 'SET_LENGTH', payload: Number(e.target.value) });
  };

  const handleCopy = async (): Promise<void> => {
    if (!password) return;
    await navigator.clipboard.writeText(password);
    dispatch({ type: 'SET_COPIED', payload: true });
    if (copyTimeout.current) clearTimeout(copyTimeout.current);
    copyTimeout.current = setTimeout(
      () => dispatch({ type: 'SET_COPIED', payload: false }),
      1800,
    );
  };

  const entropy = calcEntropy(length, options);
  const strength = strengthFromEntropy(entropy);

  return (
    <div className="min-h-screen bg-[#080808] flex items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Noise overlay */}
      <div
        className="fixed inset-0 pointer-events-none opacity-40"
      />

      <div className="w-full max-w-120 lg:max-w-225 bg-[#111] border border-[#222] rounded-sm p-8 relative">
        {/* Header */}
        <div className="mb-8">
          <p className="font-mono text-[10px] tracking-[0.2em] text-[#444] mb-2">
            SECURE PASSWORD GENERATOR
          </p>
          <h1 className="font-sans text-[2.8rem] font-extrabold text-white leading-[0.95] tracking-tight">
            PASSWORD FORGE
          </h1>
        </div>

        {/* Password Display */}
        <div className="mb-4 bg-[#0d0d0d] border border-[#1e1e1e] rounded-sm px-5 py-4 flex items-center gap-3 min-h-18">
          <div
            className="flex-1 overflow-hidden transition-opacity duration-100"
            style={{ opacity: flash ? 0.3 : 1 }}
          >
            <span className="font-mono text-[1.1rem] text-[#e8e8e8] tracking-[0.06em] break-all leading-relaxed">
              {password || '—'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 shrink-0">
            {/* Regenerate */}
            <button
              onClick={regen}
              className="bg-transparent border border-[#2a2a2a] rounded-sm p-1.5 text-[#888] flex items-center justify-center transition-colors duration-150 hover:bg-[#1a1a1a] hover:text-[#aaa] active:scale-95"
              title="Regenerate"
              aria-label="Regenerate password"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  transform: spin ? 'rotate(360deg)' : 'rotate(0deg)',
                  transition: 'transform 0.4s cubic-bezier(0.4,0,0.2,1)',
                }}
              >
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
            </button>

            {/* Copy */}
            <button
              onClick={handleCopy}
              className={`border rounded-sm p-1.5 flex items-center justify-center transition-all duration-150 active:scale-95 ${
                copied
                  ? 'bg-[#39d98a10] border-[#39d98a40] text-[#39d98a]'
                  : 'bg-transparent border-[#2a2a2a] text-[#888] hover:bg-[#1a1a1a] hover:text-[#aaa]'
              }`}
              title="Copy"
              aria-label="Copy password"
            >
              {copied ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Strength Bar */}
        <div className="mb-6">
          <div className="h-0.5 bg-[#1e1e1e] rounded-full overflow-hidden mb-2">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${strength.pct}%`,
                background: strength.color,
                boxShadow: `0 0 12px ${strength.glow}`,
              }}
            />
          </div>
          <div className="flex justify-between items-center">
            <span
              className="font-mono text-[11px] tracking-widest uppercase transition-colors duration-300"
              style={{ color: strength.color }}
            >
              {strength.label}
            </span>
            <span className="font-mono text-[11px] text-[#444] tracking-wide">
              {entropy} bits
            </span>
          </div>
        </div>

        <div className="border-t border-[#1a1a1a] mb-6" />

        {/* Length Slider */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-3">
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#444] uppercase">
              LENGTH
            </span>
            <span className="font-mono text-[12px] text-[#00e5ff] tracking-wide">
              {length} chars
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#333] min-w-[16px] text-center">
              4
            </span>
            <input
              type="range"
              min={4}
              max={64}
              step={1}
              value={length}
              onChange={handleLengthChange}
              className="slider-thumb flex-1"
            />
            <span className="font-mono text-[11px] text-[#333] min-w-[16px] text-center">
              64
            </span>
          </div>
        </div>

        <div className="border-t border-[#1a1a1a] mb-6" />

        {/* Character Toggles */}
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-[#444] uppercase mb-3">
            CHARACTER SETS
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CHAR_SETS) as CharSetKey[]).map((key) => {
              const cfg = CHAR_SETS[key];
              const active = options[key];
              return (
                <button
                  key={key}
                  onClick={() =>
                    dispatch({ type: 'TOGGLE_OPTION', payload: key })
                  }
                  aria-pressed={active}
                  className={`flex flex-col items-start px-3.5 py-3 rounded-sm border text-left transition-all duration-150 relative ${
                    active
                      ? 'bg-[#141414] border-[#00e5ff20]'
                      : 'bg-[#0d0d0d] border-[#1a1a1a] opacity-50 hover:opacity-70'
                  }`}
                >
                  <span className="font-mono text-[15px] font-medium text-[#555] tracking-wide">
                    {cfg.example}
                  </span>
                  <span className="font-sans text-[12px] font-semibold tracking-widest uppercase text-[#666]">
                    {cfg.label}
                  </span>
                  <span
                    className="absolute top-2.5 right-3 w-1.5 h-1.5 rounded-full transition-colors duration-200"
                    style={{ background: active ? '#00e5ff' : '#333' }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
