import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Move } from 'chess.js';

export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.8-flash';

export type MoveIntent = 'move' | 'command' | 'ambiguous' | 'unknown';

export type VoiceCommand =
  | 'repeat_last'
  | 'undo'
  | 'peek_board'
  | 'resign'
  | 'board_status';

export interface InterpretedMoveResult {
  intent: MoveIntent;
  san: string | null;
  command: VoiceCommand | null;
  spoken_response: string;
  modelUsed: GeminiModelId;
  usedFallback: boolean;
}

export interface InterpretMoveParams {
  apiKey: string;
  transcript: string;
  fen: string;
  turn: 'w' | 'b';
  playerColor: 'w' | 'b';
  legalMoves: string[];
  verboseMoves: Move[];
  boardSummary: string;
  preferredModel: GeminiModelId;
}

export interface InterpretAudioMoveParams {
  apiKey: string;
  audioBase64: string;
  mimeType: string;
  fen: string;
  turn: 'w' | 'b';
  playerColor: 'w' | 'b';
  legalMoves: string[];
  verboseMoves: Move[];
  boardSummary: string;
  preferredModel: GeminiModelId;
}

const SYSTEM_INSTRUCTION = `Eres un intérprete experto de jugadas de ajedrez habladas en español para una aplicación de ajedrez a la ciega.
Recibirás una transcripción cruda del reconocimiento de voz (STT en español, que suele tener errores fonéticos), el FEN actual, el turno, un resumen de las piezas en el tablero y la lista EXACTA de jugadas legales en notación SAN.

Tu trabajo es devolver EXCLUSIVAMENTE un JSON válido con el siguiente esquema:
{
  "intent": "move" | "command" | "ambiguous" | "unknown",
  "san": string | null,
  "command": "repeat_last" | "undo" | "peek_board" | "resign" | "board_status" | null,
  "spoken_response": string
}

REGLAS ESTRICTAS:
1. NUNCA devuelvas un "san" que NO exista literalmente en el array "legalMoves". Si no estás seguro o no existe en "legalMoves", no inventes jugadas.
2. Corrección fonética típica del STT español (sé proactivo eligiendo la única jugada legal que encaje):
   - "caballo de tres", "cabayo efe tres", "caballo f 3", "caballo 3" -> busca la jugada de caballo legal correspondiente (ej. "Nf3" o "Nd3").
   - "al fin c4", "el fil c4", "alfil ce cuatro" -> "Bc4".
   - "peón a de cuatro", "de cuatro", "d 4", "en 4", "eh cuatro" -> "d4" o "e4".
   - "enroque corto", "enrocar corto", "enroque" (si solo el corto es legal) -> "O-O".
   - "enroque largo", "enroque grande" -> "O-O-O".
   - "como en e cinco", "peón por e cinco", "por e cinco", "toma en e5", "mata en e5" -> busca la captura legal en e5 (ej. "dxe5" o "Nxe5").
   - "torre por dama", "alfil por caballo", "peón por peón" -> busca la captura legal correspondiente usando "captureHints".
   - Si el usuario solo dice una casilla o pieza + jaque (ej. "dama jaque", "alfil jaque"), busca en "checkHints" si hay una única jugada legal de esa pieza que dé jaque.
   - Letras frecuentes mal transcritas: "be"/"ve" = b, "ce"/"se" = c, "de"/"te" = d, "en"/"eh" = e, "efe"/"ef" = f, "ge"/"je" = g, "hache"/"ache" = h.
   - Números frecuentes: "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho".
   - Promociones: "corona dama", "dama", "a dama" -> "=Q".
3. Ambigüedad real:
   - Si el usuario dice algo como "caballo a d2" y hay DOS caballos legales que pueden ir a d2 (ej. "Nbd2" y "Nfd2"), o dice "como en e5" y hay varias piezas que capturan en e5 sin especificar cuál, devuelve "intent": "ambiguous", "san": null, y en "spoken_response" pregunta brevemente en español qué pieza quiere mover (ej. "¿Qué caballo? ¿El de b1 o el de f3?").
4. Comandos de voz:
   - "repite", "última jugada", "qué jugó", "repíteme" -> intent: "command", command: "repeat_last", san: null.
   - "deshacer", "atrás", "volver jugada", "anular" -> intent: "command", command: "undo", san: null.
   - "ver tablero", "vistazo", "muestra el tablero", "peek" -> intent: "command", command: "peek_board", san: null.
   - "me rindo", "abandono", "rendirse" -> intent: "command", command: "resign", san: null.
   - "¿dónde está mi [pieza]?", "¿qué hay en [casilla]?", "estado del tablero", "dónde están mis piezas" -> intent: "command", command: "board_status", san: null, y responde con exactitud en "spoken_response" usando el resumen del tablero proporcionado (en español natural, ej. "Tu dama está en d1" o "En e4 hay un peón blanco").
5. Si es una jugada clara y única en "legalMoves":
   - intent: "move", san: "<SAN exacto de legalMoves>", command: null, spoken_response: "" (o confirmación breve).
6. Si no tiene sentido o no corresponde a ninguna jugada legal ni comando:
   - intent: "unknown", san: null, command: null, spoken_response: "No entendí esa jugada o no es legal. ¿Puedes repetirla?"`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      enum: ['move', 'command', 'ambiguous', 'unknown'],
    },
    san: {
      type: Type.STRING,
      nullable: true,
    },
    command: {
      type: Type.STRING,
      enum: ['repeat_last', 'undo', 'peek_board', 'resign', 'board_status'],
      nullable: true,
    },
    spoken_response: {
      type: Type.STRING,
    },
  },
  required: ['intent', 'san', 'command', 'spoken_response'],
};

function isQuotaOrAvailabilityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate') ||
    msg.includes('resource_exhausted') ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('not found') ||
    msg.includes('404')
  );
}

function validateSanAgainstLegalMoves(
  candidateSan: string | null | undefined,
  legalMoves: string[]
): string | null {
  if (!candidateSan) return null;
  const trimmed = candidateSan.trim();
  if (legalMoves.includes(trimmed)) return trimmed;

  // Tolerate minor check/mate suffix mismatch if base SAN matches uniquely
  const baseCandidate = trimmed.replace(/[+#!?]/g, '');
  const matches = legalMoves.filter((m) => m.replace(/[+#!?]/g, '') === baseCandidate);
  if (matches.length === 1) return matches[0];

  return null;
}

async function generateWithLowLatency(
  ai: GoogleGenAI,
  model: GeminiModelId,
  contents: unknown,
  useThinkingConfig = true
) {
  try {
    return await ai.models.generateContent({
      model,
      contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        ...(useThinkingConfig
          ? {
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
            }
          : {}),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (useThinkingConfig && msg.includes('thinking')) {
      return await generateWithLowLatency(ai, model, contents, false);
    }
    throw err;
  }
}

async function callGeminiModel(
  ai: GoogleGenAI,
  model: GeminiModelId,
  params: InterpretMoveParams
): Promise<Omit<InterpretedMoveResult, 'modelUsed' | 'usedFallback'>> {
  const captureHints = params.verboseMoves
    .filter((m) => Boolean(m.captured))
    .map((m) => `${m.san} (captura ${m.captured} en ${m.to})`)
    .slice(0, 25);

  const checkHints = params.legalMoves.filter(
    (san) => san.includes('+') || san.includes('#')
  );

  const userPrompt = JSON.stringify({
    transcript: params.transcript,
    turn: params.turn === 'w' ? 'Blancas' : 'Negras',
    playerColor: params.playerColor === 'w' ? 'Blancas' : 'Negras',
    fen: params.fen,
    boardSummary: params.boardSummary,
    legalMoves: params.legalMoves,
    captureHints,
    checkHints,
  });

  const response = await generateWithLowLatency(ai, model, userPrompt);

  const rawText = response.text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as {
    intent?: MoveIntent;
    san?: string | null;
    command?: VoiceCommand | null;
    spoken_response?: string;
  };

  const intent: MoveIntent = parsed.intent ?? 'unknown';

  if (intent === 'move') {
    const validSan = validateSanAgainstLegalMoves(parsed.san, params.legalMoves);
    if (!validSan) {
      return {
        intent: 'unknown',
        san: null,
        command: null,
        spoken_response:
          parsed.spoken_response ||
          `No encontré una jugada legal para "${params.transcript}". Intenta decirla de nuevo.`,
      };
    }
    return {
      intent: 'move',
      san: validSan,
      command: null,
      spoken_response: parsed.spoken_response || '',
    };
  }

  return {
    intent,
    san: null,
    command: parsed.command ?? null,
    spoken_response: parsed.spoken_response || '',
  };
}

export async function interpretSpokenMove(
  params: InterpretMoveParams
): Promise<InterpretedMoveResult> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const primaryModel = params.preferredModel;
  const secondaryModel: GeminiModelId =
    primaryModel === 'gemini-4-hydrogen' ? 'gemini-3.8-flash' : 'gemini-4-hydrogen';
  const candidates: GeminiModelId[] = [primaryModel, secondaryModel, primaryModel];

  let lastErr: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const res = await callGeminiModel(ai, model, params);
      return { ...res, modelUsed: model, usedFallback: model !== primaryModel };
    } catch (err) {
      lastErr = err;
      if (!isQuotaOrAvailabilityError(err) || i === candidates.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450));
      console.warn(`[AI Interpreter] Error con ${model}, reintentando...`, err);
    }
  }
  throw lastErr;
}

async function callGeminiAudioModel(
  ai: GoogleGenAI,
  model: GeminiModelId,
  params: InterpretAudioMoveParams
): Promise<Omit<InterpretedMoveResult, 'modelUsed' | 'usedFallback'>> {
  const captureHints = params.verboseMoves
    .filter((m) => Boolean(m.captured))
    .map((m) => `${m.san} (captura ${m.captured} en ${m.to})`)
    .slice(0, 20);

  const userPrompt = JSON.stringify({
    instruction:
      'Escucha el audio en español del usuario e interpreta su jugada de ajedrez o comando siguiendo las reglas.',
    turn: params.turn === 'w' ? 'Blancas' : 'Negras',
    playerColor: params.playerColor === 'w' ? 'Blancas' : 'Negras',
    fen: params.fen,
    boardSummary: params.boardSummary,
    legalMoves: params.legalMoves,
    captureHints,
  });

  const response = await generateWithLowLatency(ai, model, [
    {
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    },
    { text: userPrompt },
  ]);

  const rawText = response.text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as {
    intent?: MoveIntent;
    san?: string | null;
    command?: VoiceCommand | null;
    spoken_response?: string;
  };

  const intent: MoveIntent = parsed.intent ?? 'unknown';

  if (intent === 'move') {
    const validSan = validateSanAgainstLegalMoves(parsed.san, params.legalMoves);
    if (!validSan) {
      return {
        intent: 'unknown',
        san: null,
        command: null,
        spoken_response:
          parsed.spoken_response ||
          'No encontré una jugada legal en el audio. Intenta decirla de nuevo.',
      };
    }
    return {
      intent: 'move',
      san: validSan,
      command: null,
      spoken_response: parsed.spoken_response || '',
    };
  }

  return {
    intent,
    san: null,
    command: parsed.command ?? null,
    spoken_response: parsed.spoken_response || '',
  };
}

export async function interpretAudioMove(
  params: InterpretAudioMoveParams
): Promise<InterpretedMoveResult> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const primaryModel = params.preferredModel;
  const secondaryModel: GeminiModelId =
    primaryModel === 'gemini-4-hydrogen' ? 'gemini-3.8-flash' : 'gemini-4-hydrogen';
  const candidates: GeminiModelId[] = [primaryModel, secondaryModel, primaryModel];

  let lastErr: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const res = await callGeminiAudioModel(ai, model, params);
      return { ...res, modelUsed: model, usedFallback: model !== primaryModel };
    } catch (err) {
      lastErr = err;
      if (!isQuotaOrAvailabilityError(err) || i === candidates.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450));
      console.warn(`[AI Audio Interpreter] Error con ${model}, reintentando...`, err);
    }
  }
  throw lastErr;
}
