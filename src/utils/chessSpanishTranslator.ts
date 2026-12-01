import type { Move, PieceSymbol } from 'chess.js';

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Peón',
  n: 'Caballo',
  b: 'Alfil',
  r: 'Torre',
  q: 'Dama',
  k: 'Rey',
};

const FILE_NAMES: Record<string, string> = {
  a: 'a',
  b: 'be',
  c: 'ce',
  d: 'de',
  e: 'e',
  f: 'efe',
  g: 'ge',
  h: 'hache',
};

const RANK_NAMES: Record<string, string> = {
  '1': 'uno',
  '2': 'dos',
  '3': 'tres',
  '4': 'cuatro',
  '5': 'cinco',
  '6': 'seis',
  '7': 'siete',
  '8': 'ocho',
};

export function squareToSpanish(square: string): string {
  if (!square || square.length < 2) return square;
  const file = FILE_NAMES[square[0].toLowerCase()] ?? square[0];
  const rank = RANK_NAMES[square[1]] ?? square[1];
  return `${file} ${rank}`;
}

export function pieceToSpanish(piece: PieceSymbol): string {
  return PIECE_NAMES[piece] ?? piece;
}

function getDisambiguationText(moveVerbose: Move): string {
  // Check SAN for disambiguation characters between piece letter and capture/destination
  const sanClean = moveVerbose.san.replace(/[+#!?]/g, '');
  if (moveVerbose.piece === 'p') return '';
  // e.g. Nbd2, R1e2, Qh4e1
  const match = sanClean.match(/^[NBRQK]([a-h1-8]{1,2})?x?[a-h][1-8]/);
  const disambig = match?.[1];
  if (!disambig) return '';
  if (disambig.length === 2) {
    return ` de ${squareToSpanish(disambig)}`;
  }
  if (/[a-h]/.test(disambig)) {
    return ` de ${FILE_NAMES[disambig] ?? disambig}`;
  }
  return ` del ${RANK_NAMES[disambig] ?? disambig}`;
}

export function sanToNaturalSpanish(
  moveVerbose: Move,
  isCheck: boolean,
  isCheckmate: boolean
): string {
  const sanBase = moveVerbose.san.replace(/[+#]/g, '');
  let phrase = '';

  if (sanBase === 'O-O') {
    phrase = 'Enroque corto';
  } else if (sanBase === 'O-O-O') {
    phrase = 'Enroque largo';
  } else {
    const pieceName = pieceToSpanish(moveVerbose.piece);
    const disambig = getDisambiguationText(moveVerbose);
    const targetSquare = squareToSpanish(moveVerbose.to);
    const isCapture = Boolean(moveVerbose.captured);

    if (isCapture) {
      phrase = `${pieceName}${disambig} por ${targetSquare}`;
    } else {
      phrase = `${pieceName}${disambig} a ${targetSquare}`;
    }

    if (moveVerbose.promotion) {
      const promoPiece = pieceToSpanish(moveVerbose.promotion).toLowerCase();
      phrase += `, corona ${promoPiece}`;
    }
  }

  if (isCheckmate) {
    phrase += ', jaque mate';
  } else if (isCheck) {
    phrase += ', jaque';
  }

  return phrase;
}

const SPANISH_PIECE_TO_SAN: Record<string, string> = {
  caballo: 'N',
  cabayo: 'N',
  caballos: 'N',
  alfil: 'B',
  alfiles: 'B',
  torre: 'R',
  torres: 'R',
  dama: 'Q',
  reina: 'Q',
  rey: 'K',
};

const SPANISH_NUMBERS: Record<string, string> = {
  uno: '1',
  una: '1',
  dos: '2',
  tres: '3',
  cuatro: '4',
  cinco: '5',
  seis: '6',
  siete: '7',
  ocho: '8',
};

const SPANISH_FILES: Record<string, string> = {
  be: 'b',
  ve: 'b',
  ce: 'c',
  se: 'c',
  de: 'd',
  eh: 'e',
  efe: 'f',
  ef: 'f',
  ge: 'g',
  je: 'g',
  hache: 'h',
  ache: 'h',
};

export function tryLocalSpanishMove(
  transcript: string,
  legalMoves: string[]
): string | null {
  let norm = transcript
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?¿¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Common multi-word STT corrections
  norm = norm
    .replace(/\bal fin\b/g, 'alfil')
    .replace(/\bel fil\b/g, 'alfil')
    .replace(/\bla ama\b/g, 'dama')
    .replace(/\benrocar\b/g, 'enroque');

  if ((norm.includes('enroque corto') || norm === 'corto') && legalMoves.includes('O-O')) {
    return 'O-O';
  }
  if ((norm.includes('enroque largo') || norm === 'largo') && legalMoves.includes('O-O-O')) {
    return 'O-O-O';
  }
  if (norm === 'enroque') {
    const castles = legalMoves.filter((m) => m === 'O-O' || m === 'O-O-O');
    if (castles.length === 1) return castles[0];
  }

  // Strip leading filler verbs
  norm = norm.replace(/^(muevo|juego|mueve|juega|pon|coloca|lleva)\s+/, '');

  const rawTokens = norm.split(' ');
  const tokens = rawTokens.map((t, idx) => {
    if (SPANISH_NUMBERS[t]) return SPANISH_NUMBERS[t];
    if (SPANISH_FILES[t]) return SPANISH_FILES[t];
    // "en 4" -> "e4" when "en" is followed by 1-8
    if (t === 'en' && rawTokens[idx + 1] && /^[1-8]$/.test(SPANISH_NUMBERS[rawTokens[idx + 1]] ?? rawTokens[idx + 1])) {
      return 'e';
    }
    return t;
  });

  // Remove preposition "a" when followed by a file+rank (e.g. "caballo a e 4" -> "caballo e 4")
  const filteredTokens = tokens.filter((t, idx) => {
    if (t !== 'a') return true;
    const next = tokens[idx + 1];
    if (!next) return true;
    if (/^[a-h][1-8]?$/.test(next)) return false;
    return true;
  });

  const joined = filteredTokens.join(' ');

  // Match square like "e4" or "e 4" (take the last square mentioned as target)
  const sqMatches = [...joined.matchAll(/\b([a-h])\s*([1-8])\b/g)];
  if (sqMatches.length === 0) return null;
  const lastSq = sqMatches[sqMatches.length - 1];
  const targetSquare = `${lastSq[1]}${lastSq[2]}`;

  // Check if a piece was named
  let pieceSan = '';
  for (const [word, letter] of Object.entries(SPANISH_PIECE_TO_SAN)) {
    if (filteredTokens.includes(word)) {
      pieceSan = letter;
      break;
    }
  }

  const isCapture =
    filteredTokens.includes('por') ||
    filteredTokens.includes('captura') ||
    filteredTokens.includes('como') ||
    filteredTokens.includes('toma') ||
    filteredTokens.includes('mata') ||
    filteredTokens.includes('x');

  const candidates = legalMoves.filter((m) => {
    const clean = m.replace(/[+#]/g, '');
    if (!clean.endsWith(targetSquare)) return false;
    if (pieceSan) {
      if (!clean.startsWith(pieceSan)) return false;
    } else if (/^[NBRQK]/.test(clean)) {
      return false;
    }
    if (isCapture && !clean.includes('x')) return false;
    return true;
  });

  return candidates.length === 1 ? candidates[0] : null;
}
