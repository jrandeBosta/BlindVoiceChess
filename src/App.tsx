import { useState, type FormEvent } from 'react';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Grid3X3,
  LayoutGrid,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings,
  Volume2,
  Cpu,
} from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ChessBoardSvg } from './components/ChessBoardSvg';
import { SettingsModal } from './components/SettingsModal';
import {
  useBlindfoldGame,
  type VisibilityMode,
} from './hooks/useBlindfoldGame';

export function App() {
  const game = useBlindfoldGame();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugInput, setDebugInput] = useState('');
  const [copiedPgn, setCopiedPgn] = useState(false);

  const handleDebugSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!debugInput.trim()) return;
    void game.handleUserInput(debugInput);
    setDebugInput('');
  };

  const handleCopyPgn = async () => {
    const text = game.pgn || '*';
    await navigator.clipboard.writeText(text);
    setCopiedPgn(true);
    setTimeout(() => setCopiedPgn(false), 2000);
  };

  const phaseBadge = (() => {
    switch (game.phase) {
      case 'listening':
        return {
          label: 'Escuchando...',
          cls: 'bg-rose-500/15 text-rose-300 ring-rose-500/40',
        };
      case 'interpreting':
        return {
          label: `Interpretando con ${game.activeModelLabel}...`,
          cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/40',
        };
      case 'engine':
        return {
          label: 'Stockfish pensando...',
          cls: 'bg-sky-500/15 text-sky-300 ring-sky-500/40',
        };
      case 'speaking':
        return {
          label: 'Hablando...',
          cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/40',
        };
      default:
        return {
          label:
            game.micMode === 'hands-free'
              ? 'Manos Libres listo'
              : 'Pulsa Espacio o el micrófono',
          cls: 'bg-zinc-800/80 text-zinc-300 ring-zinc-700',
        };
    }
  })();

  const visibilityOptions: {
    id: VisibilityMode;
    label: string;
    icon: typeof EyeOff;
  }[] = [
    { id: 'blind', label: 'Ciego Total', icon: EyeOff },
    { id: 'empty', label: 'Tablero Vacío', icon: Grid3X3 },
    { id: 'peek', label: 'Vistazo (V)', icon: Eye },
    { id: 'visible', label: 'Visible', icon: LayoutGrid },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Volume2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-zinc-100 sm:text-lg">
                BlindVoice Chess
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3 text-emerald-400" />
                  {game.engineReady ? `${game.engineName} (${game.elo})` : 'Stockfish desconectado'}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Brain className="h-3 w-3 text-amber-400" />
                  {game.preferredModel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void game.startNewGame(game.colorChoice)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Nueva Partida</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ajustes</span>
            </button>
          </div>
        </div>
      </header>

      {game.engineError && (
        <div className="mx-auto mt-3 max-w-6xl px-4">
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            Error de Stockfish: {game.engineError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Left / Center: Voice & Board */}
        <section className="flex flex-col items-center gap-5 lg:col-span-7">
          {/* Status + Visibility Bar */}
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  game.playerColor === 'w' ? 'bg-zinc-100' : 'bg-zinc-600 ring-1 ring-zinc-400'
                }`}
              />
              <span className="text-xs font-semibold text-zinc-200">
                {game.gameStatusText}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {visibilityOptions.map((opt) => {
                const Icon = opt.icon;
                const active = game.visibilityMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      game.setVisibilityMode(opt.id);
                      if (opt.id === 'peek') game.triggerPeek();
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board / Blindfold Card */}
          <ChessBoardSvg
            fen={game.fen}
            playerColor={game.playerColor}
            visibilityMode={game.visibilityMode}
            isPeeking={game.isPeeking}
            lastMove={game.lastMove}
            onTriggerPeek={game.triggerPeek}
          />

          {/* Giant Microphone Controls */}
          <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => game.setMicMode('push-to-talk')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  game.micMode === 'push-to-talk'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Push-to-Talk (Espacio)
              </button>
              <button
                type="button"
                onClick={() => game.setMicMode('hands-free')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  game.micMode === 'hands-free'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Manos Libres
              </button>
            </div>

            <div className="relative flex items-center justify-center py-2">
              {game.isListening && (
                <span className="animate-pulse-ring absolute h-28 w-28 rounded-full bg-rose-500/35" />
              )}
              <button
                type="button"
                onClick={game.toggleMic}
                disabled={game.phase === 'interpreting' || game.phase === 'engine'}
                aria-label={game.isListening ? 'Detener micrófono' : 'Activar micrófono'}
                className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-xl transition active:scale-95 disabled:opacity-50 ${
                  game.isListening
                    ? 'bg-rose-500 text-white ring-4 ring-rose-500/30'
                    : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 ring-4 ring-emerald-500/20'
                }`}
              >
                {game.isListening ? (
                  <MicOff className="h-10 w-10" />
                ) : (
                  <Mic className="h-10 w-10" />
                )}
              </button>
            </div>

            <div
              className={`rounded-full px-3.5 py-1 text-xs font-medium ring-1 ${phaseBadge.cls}`}
            >
              {phaseBadge.label}
            </div>

            {game.interimTranscript && (
              <p className="text-center text-sm italic text-zinc-300">
                “{game.interimTranscript}”
              </p>
            )}
          </div>
        </section>

        {/* Right: Logs, History, Debug Box */}
        <section className="flex flex-col gap-4 lg:col-span-5">
          {/* Voice Commands Cheat Sheet */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Comandos de Voz
            </h2>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-zinc-300">
              {[
                '“Repite”',
                '“Deshacer”',
                '“Ver tablero”',
                '“¿Dónde está mi dama?”',
                '“¿Qué hay en e4?”',
                '“Me rindo”',
              ].map((cmd) => (
                <span
                  key={cmd}
                  className="rounded-lg bg-zinc-800/90 px-2.5 py-1 text-zinc-300"
                >
                  {cmd}
                </span>
              ))}
            </div>
          </div>

          {/* Conversation / Move Log */}
          <div className="flex flex-1 flex-col rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Registro de Voz y Jugadas
              </h2>
              <button
                type="button"
                onClick={handleCopyPgn}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
              >
                {copiedPgn ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    PGN Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copiar PGN
                  </>
                )}
              </button>
            </div>

            <div className="max-h-64 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
              {game.logs.map((entry) => {
                const styles =
                  entry.sender === 'user'
                    ? 'ml-6 bg-emerald-500/15 text-emerald-200 border-emerald-500/25'
                    : entry.sender === 'bot'
                      ? 'mr-6 bg-zinc-800 text-zinc-100 border-zinc-700'
                      : entry.sender === 'error'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-zinc-950/60 text-zinc-400 border-zinc-800';
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border px-3 py-2 ${styles}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{entry.text}</span>
                      {entry.detail && (
                        <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                          {entry.detail}
                        </code>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {game.pgn && (
              <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 font-mono text-[11px] text-zinc-400">
                {game.pgn}
              </div>
            )}
          </div>

          {/* Collapsible Debug Text Input */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60">
            <button
              type="button"
              onClick={() => setDebugOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold text-zinc-300 hover:text-zinc-100"
            >
              <span>Caja de texto de depuración (sin micrófono)</span>
              {debugOpen ? (
                <ChevronUp className="h-4 w-4 text-zinc-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              )}
            </button>

            {debugOpen && (
              <form
                onSubmit={handleDebugSubmit}
                className="flex gap-2 border-t border-zinc-800 p-3"
              >
                <input
                  type="text"
                  value={debugInput}
                  onChange={(e) => setDebugInput(e.target.value)}
                  placeholder='Ej: "cabayo efe tres", "enroque corto"...'
                  className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!debugInput.trim() || game.phase === 'interpreting'}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Probar
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <ApiKeyModal
        open={game.showApiKeyModal}
        initialKey={game.apiKey}
        onSave={game.saveApiKey}
        onClose={() => game.setShowApiKeyModal(false)}
        canClose={Boolean(game.apiKey)}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        colorChoice={game.colorChoice}
        setColorChoice={game.setColorChoice}
        elo={game.elo}
        setElo={game.setElo}
        preferredModel={game.preferredModel}
        setPreferredModel={game.setPreferredModel}
        ttsRate={game.ttsRate}
        setTtsRate={game.setTtsRate}
        ttsVoiceURI={game.ttsVoiceURI}
        setTtsVoiceURI={game.setTtsVoiceURI}
        spanishVoices={game.spanishVoices}
        onStartNewGame={(c) => void game.startNewGame(c)}
        onOpenApiKey={() => game.setShowApiKeyModal(true)}
      />
    </div>
  );
}

export default App;
