import { X, KeyRound } from 'lucide-react';
import type { GeminiModelId } from '../services/aiMoveInterpreter';
import type { ColorChoice } from '../hooks/useBlindfoldGame';

const ELO_PRESETS = [800, 1200, 1500, 1800, 2200];

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  colorChoice: ColorChoice;
  setColorChoice: (c: ColorChoice) => void;
  elo: number;
  setElo: (e: number) => void;
  preferredModel: GeminiModelId;
  setPreferredModel: (m: GeminiModelId) => void;
  ttsRate: number;
  setTtsRate: (r: number) => void;
  ttsVoiceURI: string;
  setTtsVoiceURI: (v: string) => void;
  spanishVoices: SpeechSynthesisVoice[];
  onStartNewGame: (choice: ColorChoice) => void;
  onOpenApiKey: () => void;
}

export function SettingsModal({
  open,
  onClose,
  colorChoice,
  setColorChoice,
  elo,
  setElo,
  preferredModel,
  setPreferredModel,
  ttsRate,
  setTtsRate,
  ttsVoiceURI,
  setTtsVoiceURI,
  spanishVoices,
  onStartNewGame,
  onOpenApiKey,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-100">
            Ajustes de Partida e IA
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Cerrar ajustes"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Color */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Tu Color
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'w', label: 'Blancas' },
                  { id: 'b', label: 'Negras' },
                  { id: 'random', label: 'Aleatorio' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setColorChoice(opt.id)}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                    colorChoice === opt.id
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Elo */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Elo de Stockfish
              </label>
              <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-400">
                {elo}
              </span>
            </div>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {ELO_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setElo(preset)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    elo === preset
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={600}
              max={2600}
              step={50}
              value={elo}
              onChange={(e) => setElo(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>

          {/* AI Model */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Modelo Intérprete IA (Baja Latencia)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
                  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreferredModel(m.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    preferredModel === m.id
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Si un modelo devuelve error de cuota, la app cambia automáticamente al
              alternativo.
            </p>
          </div>

          {/* TTS */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Velocidad de Voz
                </label>
                <span className="font-mono text-xs text-zinc-300">
                  {ttsRate.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={ttsRate}
                onChange={(e) => setTtsRate(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Voz Español
              </label>
              <select
                value={ttsVoiceURI}
                onChange={(e) => setTtsVoiceURI(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200 outline-none focus:border-emerald-500"
              >
                <option value="">Automática (es-ES)</option>
                {spanishVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenApiKey();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-700"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Cambiar API Key
            </button>

            <button
              type="button"
              onClick={() => {
                onStartNewGame(colorChoice);
                onClose();
              }}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Aplicar y Nueva Partida
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
