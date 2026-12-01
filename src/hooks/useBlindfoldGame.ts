import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';
import {
  interpretAudioMove,
  interpretSpokenMove,
  type GeminiModelId,
  type InterpretedMoveResult,
} from '../services/aiMoveInterpreter';
import {
  checkStockfishHealth,
  requestBestMove,
} from '../services/stockfishService';
import {
  SpeechController,
  soundFx,
  type MicMode,
} from '../services/speechService';
import {
  pieceToSpanish,
  sanToNaturalSpanish,
  squareToSpanish,
  tryLocalSpanishMove,
} from '../utils/chessSpanishTranslator';

export type VisibilityMode = 'blind' | 'empty' | 'peek' | 'visible';
export type ColorChoice = 'w' | 'b' | 'random';
export type PipelinePhase =
  | 'idle'
  | 'listening'
  | 'interpreting'
  | 'engine'
  | 'speaking';

export interface LogEntry {
  id: string;
  sender: 'user' | 'bot' | 'system' | 'error';
  text: string;
  detail?: string;
}

const API_KEY_STORAGE = 'blindvoice_gemini_api_key';

function getInitialApiKey(): string {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (envKey && envKey.trim()) return envKey.trim();
  if (typeof window !== 'undefined') {
    return localStorage.getItem(API_KEY_STORAGE) || '';
  }
  return '';
}

function buildBoardSummary(chess: Chess, playerColor: Color): string {
  const board = chess.board();
  const whitePieces: string[] = [];
  const blackPieces: string[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const name = pieceToSpanish(cell.type as PieceSymbol);
      const entry = `${name} en ${cell.square}`;
      if (cell.color === 'w') whitePieces.push(entry);
      else blackPieces.push(entry);
    }
  }

  return `Jugador lleva ${playerColor === 'w' ? 'Blancas' : 'Negras'}. Blancas: ${whitePieces.join(', ')}. Negras: ${blackPieces.join(', ')}.`;
}

export function useBlindfoldGame() {
  const chessRef = useRef<Chess>(new Chess());
  const speechRef = useRef<SpeechController>(new SpeechController());
  const peekTimerRef = useRef<number | null>(null);

  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [pgn, setPgn] = useState<string>('');
  const [history, setHistory] = useState<Move[]>([]);
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [colorChoice, setColorChoice] = useState<ColorChoice>('w');
  const [elo, setElo] = useState<number>(1200);
  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>('blind');
  const [isPeeking, setIsPeeking] = useState<boolean>(false);

  const [micMode, setMicMode] = useState<MicMode>('push-to-talk');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [phase, setPhase] = useState<PipelinePhase>('idle');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [lastBotPhrase, setLastBotPhrase] = useState<string>('');

  const [apiKey, setApiKey] = useState<string>(getInitialApiKey);
  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(() => !getInitialApiKey());
  const [preferredModel, setPreferredModel] =
    useState<GeminiModelId>('gemini-4-hydrogen');
  const [activeModelLabel, setActiveModelLabel] =
    useState<GeminiModelId>('gemini-4-hydrogen');

  const [ttsRate, setTtsRate] = useState<number>(1.05);
  const [ttsVoiceURI, setTtsVoiceURI] = useState<string>('');
  const [spanishVoices, setSpanishVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [engineName, setEngineName] = useState<string>('Stockfish');
  const [engineError, setEngineError] = useState<string | null>(null);
  const [resigned, setResigned] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'welcome',
      sender: 'system',
      text: 'Bienvenido a BlindVoice Chess. Pulsa Espacio o el botón central y di tu jugada en español.',
    },
  ]);

  const addLog = useCallback(
    (sender: LogEntry['sender'], text: string, detail?: string) => {
      setLogs((prev) => [
        ...prev.slice(-49),
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, sender, text, detail },
      ]);
    },
    []
  );

  const syncChessState = useCallback(() => {
    const c = chessRef.current;
    setFen(c.fen());
    setPgn(c.pgn());
    setHistory(c.history({ verbose: true }));
  }, []);

  const speakText = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setPhase('speaking');
      await speechRef.current.speak(text, {
        rate: ttsRate,
        voiceURI: ttsVoiceURI || undefined,
      });
      setPhase((prev) => (prev === 'speaking' ? 'idle' : prev));
    },
    [ttsRate, ttsVoiceURI]
  );

  const triggerPeek = useCallback(() => {
    if (peekTimerRef.current) {
      window.clearTimeout(peekTimerRef.current);
    }
    setIsPeeking(true);
    peekTimerRef.current = window.setTimeout(() => {
      setIsPeeking(false);
      peekTimerRef.current = null;
    }, 3000);
  }, []);

  const saveApiKey = useCallback((key: string) => {
    const trimmed = key.trim();
    if (!trimmed) return;
    localStorage.setItem(API_KEY_STORAGE, trimmed);
    setApiKey(trimmed);
    setShowApiKeyModal(false);
  }, []);

  // Load Stockfish health on mount
  useEffect(() => {
    checkStockfishHealth()
      .then((res) => {
        setEngineReady(true);
        setEngineName(res.engine || 'Stockfish 19');
        setEngineError(null);
      })
      .catch((err) => {
        setEngineReady(false);
        setEngineError(err instanceof Error ? err.message : String(err));
      });
  }, []);

  // Load Spanish TTS voices
  useEffect(() => {
    const loadVoices = () => {
      const voices = speechRef.current.getSpanishVoices();
      setSpanishVoices(voices);
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  const playBotTurn = useCallback(
    async (currentElo: number) => {
      const c = chessRef.current;
      if (c.isGameOver()) return;

      setPhase('engine');
      try {
        const res = await requestBestMove(c.fen(), currentElo, 450);
        const uci = res.bestmove;
        if (!uci || uci === '(none)') {
          setPhase('idle');
          return;
        }

        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? (uci[4] as PieceSymbol) : undefined;

        const move = c.move({ from, to, promotion });
        syncChessState();

        if (c.isCheck()) {
          soundFx.playCheck();
        } else if (move.captured) {
          soundFx.playCapture();
        } else {
          soundFx.playMove();
        }

        const phrase = sanToNaturalSpanish(move, c.inCheck(), c.isCheckmate());
        setLastBotPhrase(phrase);
        addLog('bot', phrase, move.san);
        await speakText(phrase);

        if (c.isGameOver()) {
          let endMsg = 'Fin de la partida.';
          if (c.isCheckmate()) endMsg = 'Jaque mate. He ganado esta partida.';
          else if (c.isStalemate()) endMsg = 'Tablas por ahogado.';
          else if (c.isThreefoldRepetition()) endMsg = 'Tablas por triple repetición.';
          else if (c.isInsufficientMaterial()) endMsg = 'Tablas por material insuficiente.';
          else if (c.isDraw()) endMsg = 'Tablas.';
          addLog('system', endMsg);
          await speakText(endMsg);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error con Stockfish';
        addLog('error', msg);
        soundFx.playError();
      } finally {
        setPhase((prev) => (prev === 'engine' ? 'idle' : prev));
      }
    },
    [addLog, speakText, syncChessState]
  );

  const processInterpretedResult = useCallback(
    async (result: InterpretedMoveResult) => {
      const c = chessRef.current;
      setActiveModelLabel(result.modelUsed);
      if (result.usedFallback) {
        addLog('system', `Fallback automático activado: usando ${result.modelUsed}`);
      }

      if (result.intent === 'move' && result.san) {
        if (c.turn() !== playerColor) {
          const waitMsg = 'Espera un segundo, aún es mi turno.';
          addLog('system', waitMsg);
          await speakText(waitMsg);
          return;
        }

        const move = c.move(result.san);
        syncChessState();

        if (c.isCheck()) {
          soundFx.playCheck();
        } else if (move.captured) {
          soundFx.playCapture();
        } else {
          soundFx.playMove();
        }

        const moveSpoken = sanToNaturalSpanish(move, c.inCheck(), c.isCheckmate());
        addLog('system', `Jugado: ${moveSpoken}`, move.san);

        if (c.isGameOver()) {
          let endMsg = 'Fin de la partida.';
          if (c.isCheckmate()) endMsg = '¡Jaque mate! Has ganado la partida.';
          else if (c.isDraw()) endMsg = 'Tablas.';
          addLog('system', endMsg);
          await speakText(endMsg);
          return;
        }

        await playBotTurn(elo);
        return;
      }

      if (result.intent === 'command') {
        switch (result.command) {
          case 'repeat_last': {
            const toSpeak = lastBotPhrase
              ? `Mi última jugada fue: ${lastBotPhrase}`
              : 'Todavía no he realizado ninguna jugada.';
            addLog('bot', toSpeak);
            await speakText(toSpeak);
            return;
          }
          case 'undo': {
            if (c.history().length === 0) {
              const msg = 'No hay jugadas para deshacer.';
              addLog('system', msg);
              await speakText(msg);
              return;
            }
            c.undo();
            if (c.turn() !== playerColor && c.history().length > 0) {
              c.undo();
            }
            syncChessState();
            const msg = 'Jugada deshecha. Es tu turno.';
            addLog('system', msg);
            await speakText(msg);
            return;
          }
          case 'peek_board': {
            triggerPeek();
            const msg = 'Mostrando el tablero durante tres segundos.';
            addLog('system', msg);
            await speakText(msg);
            return;
          }
          case 'resign': {
            setResigned(true);
            const msg = 'Has abandonado la partida. ¡Buena partida!';
            addLog('system', msg);
            await speakText(msg);
            return;
          }
          case 'board_status': {
            const msg =
              result.spoken_response ||
              'No pude resumir el estado del tablero en este momento.';
            addLog('bot', msg);
            await speakText(msg);
            return;
          }
        }
      }

      soundFx.playError();
      const fallbackMsg =
        result.spoken_response ||
        'No pude identificar una jugada legal. ¿Puedes repetirla?';
      addLog('bot', fallbackMsg);
      await speakText(fallbackMsg);
    },
    [
      addLog,
      elo,
      lastBotPhrase,
      playBotTurn,
      playerColor,
      speakText,
      syncChessState,
      triggerPeek,
    ]
  );

  const handleUserInput = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      const c = chessRef.current;
      if (resigned || c.isGameOver()) {
        addLog('system', 'La partida ha terminado. Inicia una nueva partida para seguir jugando.');
        return;
      }

      if (!apiKey) {
        setShowApiKeyModal(true);
        return;
      }

      addLog('user', text);
      setInterimTranscript('');

      // Fast-path for unambiguous direct SAN / clear Spanish moves like "D4" or "caballo f3"
      const legalMoves = c.moves();
      const cleaned = text.replace(/[.,!?¿¡]/g, '').trim();
      const directMatch = /^[a-hA-H][1-8]$/.test(cleaned)
        ? legalMoves.find((m) => m.replace(/[+#]/g, '') === cleaned.toLowerCase())
        : legalMoves.find((m) => m === cleaned) ?? tryLocalSpanishMove(cleaned, legalMoves);

      if (directMatch) {
        await processInterpretedResult({
          intent: 'move',
          san: directMatch,
          command: null,
          spoken_response: '',
          modelUsed: preferredModel,
          usedFallback: false,
        });
        return;
      }

      setPhase('interpreting');

      try {
        const result = await interpretSpokenMove({
          apiKey,
          transcript: text,
          fen: c.fen(),
          turn: c.turn(),
          playerColor,
          legalMoves: c.moves(),
          verboseMoves: c.moves({ verbose: true }),
          boardSummary: buildBoardSummary(c, playerColor),
          preferredModel,
        });
        await processInterpretedResult(result);
      } catch (err) {
        soundFx.playError();
        const msg =
          err instanceof Error
            ? `Error al interpretar jugada: ${err.message}`
            : 'Error desconocido al interpretar jugada.';
        addLog('error', msg);
        setPhase('idle');
      }
    },
    [addLog, apiKey, playerColor, preferredModel, processInterpretedResult, resigned]
  );

  const handleAudioInput = useCallback(
    async (audioBase64: string, mimeType: string) => {
      const c = chessRef.current;
      if (resigned || c.isGameOver()) {
        addLog('system', 'La partida ha terminado. Inicia una nueva partida para seguir jugando.');
        return;
      }

      if (!apiKey) {
        setShowApiKeyModal(true);
        return;
      }

      addLog('user', '🎤 Audio enviado a Gemini...');
      setPhase('interpreting');

      try {
        const result = await interpretAudioMove({
          apiKey,
          audioBase64,
          mimeType,
          fen: c.fen(),
          turn: c.turn(),
          playerColor,
          legalMoves: c.moves(),
          verboseMoves: c.moves({ verbose: true }),
          boardSummary: buildBoardSummary(c, playerColor),
          preferredModel,
        });
        await processInterpretedResult(result);
      } catch (err) {
        soundFx.playError();
        const msg =
          err instanceof Error
            ? `Error al interpretar audio: ${err.message}`
            : 'Error desconocido al interpretar audio.';
        addLog('error', msg);
        setPhase('idle');
      }
    },
    [addLog, apiKey, playerColor, preferredModel, processInterpretedResult, resigned]
  );

  // Wire SpeechController callbacks
  useEffect(() => {
    const sc = speechRef.current;
    sc.setCallbacks({
      onTranscript: (text, isFinal) => {
        if (!isFinal) {
          setInterimTranscript(text);
        } else {
          setInterimTranscript('');
          void handleUserInput(text);
        }
      },
      onAudioCaptured: (base64, mimeType) => {
        void handleAudioInput(base64, mimeType);
      },
      onStateChange: (listening) => {
        setIsListening(listening);
        setPhase((prev) => {
          if (listening) return 'listening';
          return prev === 'listening' ? 'idle' : prev;
        });
      },
      onError: (err) => {
        addLog('error', err);
        soundFx.playError();
      },
      onInfo: (msg) => {
        addLog('system', msg);
      },
    });
  }, [addLog, handleAudioInput, handleUserInput]);

  useEffect(() => {
    speechRef.current.setMode(micMode);
  }, [micMode]);

  const toggleMic = useCallback(() => {
    if (isListening) {
      speechRef.current.stopListening(micMode === 'hands-free');
    } else {
      speechRef.current.startListening();
    }
  }, [isListening, micMode]);

  // Keyboard shortcuts: Space for Push-to-Talk, V for Peek
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isTyping || showApiKeyModal) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (micMode === 'push-to-talk' && !e.repeat && !isListening) {
          speechRef.current.startListening();
        } else if (micMode === 'hands-free' && !e.repeat) {
          toggleMic();
        }
      } else if (e.key.toLowerCase() === 'v' && !e.repeat) {
        triggerPeek();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && micMode === 'push-to-talk') {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT');
        if (isTyping || showApiKeyModal) return;
        e.preventDefault();
        speechRef.current.stopListening(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isListening, micMode, showApiKeyModal, toggleMic, triggerPeek]);

  const startNewGame = useCallback(
    async (choice: ColorChoice = colorChoice) => {
      const resolvedColor: Color =
        choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;

      chessRef.current = new Chess();
      setPlayerColor(resolvedColor);
      setResigned(false);
      setLastBotPhrase('');
      syncChessState();

      const colorLabel = resolvedColor === 'w' ? 'blancas' : 'negras';
      const intro = `Nueva partida. Juegas con ${colorLabel}.`;
      addLog('system', intro);
      await speakText(intro);

      if (resolvedColor === 'b') {
        await playBotTurn(elo);
      }
    },
    [addLog, colorChoice, elo, playBotTurn, speakText, syncChessState]
  );

  const gameStatusText = useMemo(() => {
    const c = chessRef.current;
    if (resigned) return 'Partida abandonada';
    if (c.isCheckmate()) return '¡Jaque mate!';
    if (c.isStalemate()) return 'Tablas (ahogado)';
    if (c.isDraw()) return 'Tablas';
    if (c.inCheck()) return `Jaque — Turno de ${c.turn() === 'w' ? 'Blancas' : 'Negras'}`;
    return `Turno de ${c.turn() === 'w' ? 'Blancas' : 'Negras'}`;
  }, [fen, resigned]);

  const lastMove = history.length > 0 ? history[history.length - 1] : null;

  const isGameOver = resigned || chessRef.current.isGameOver();

  return {
    fen,
    pgn,
    history,
    playerColor,
    colorChoice,
    setColorChoice,
    elo,
    setElo,
    visibilityMode,
    setVisibilityMode,
    isPeeking,
    triggerPeek,
    micMode,
    setMicMode,
    isListening,
    toggleMic,
    phase,
    interimTranscript,
    logs,
    apiKey,
    saveApiKey,
    showApiKeyModal,
    setShowApiKeyModal,
    preferredModel,
    setPreferredModel,
    activeModelLabel,
    ttsRate,
    setTtsRate,
    ttsVoiceURI,
    setTtsVoiceURI,
    spanishVoices,
    engineReady,
    engineName,
    engineError,
    gameStatusText,
    lastMove,
    isGameOver,
    inCheck: chessRef.current.inCheck(),
    turn: chessRef.current.turn(),
    handleUserInput,
    startNewGame,
    squareToSpanish,
  };
}
