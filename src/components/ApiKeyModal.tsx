import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';

interface ApiKeyModalProps {
  open: boolean;
  initialKey: string;
  onSave: (key: string) => void;
  onClose?: () => void;
  canClose: boolean;
}

export function ApiKeyModal({
  open,
  initialKey,
  onSave,
  onClose,
  canClose,
}: ApiKeyModalProps) {
  const [value, setValue] = useState(initialKey);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSave(value.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Configura tu API Key de Gemini
            </h2>
            <p className="text-xs text-zinc-400">
              Se guarda únicamente en tu navegador (localStorage).
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="gemini-api-key"
              className="mb-1.5 block text-xs font-medium text-zinc-300"
            >
              GEMINI_API_KEY
            </label>
            <input
              id="gemini-api-key"
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="AIzaSy..."
              autoFocus
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              La clave se usa directamente desde tu navegador para interpretar tus
              jugadas habladas con baja latencia.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {canClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={!value.trim()}
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Guardar y continuar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
