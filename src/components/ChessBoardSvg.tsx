import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';
import { Eye, EyeOff } from 'lucide-react';
import type { VisibilityMode } from '../hooks/useBlindfoldGame';

interface ChessPieceSvgProps {
  type: PieceSymbol;
  color: Color;
  x: number;
  y: number;
  size?: number;
}

function ChessPieceSvg({ type, color, x, y, size = 44 }: ChessPieceSvgProps) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#f8fafc' : '#18181b';
  const stroke = isWhite ? '#0f172a' : '#e2e8f0';
  const detailStroke = isWhite ? '#0f172a' : '#cbd5e1';
  const scale = size / 45;

  return (
    <g
      transform={`translate(${x + (50 - size) / 2}, ${y + (50 - size) / 2}) scale(${scale})`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'p' && (
        <path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      )}

      {type === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M11 14h23" fill="none" stroke={detailStroke} strokeWidth="1.3" />
        </g>
      )}

      {type === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6">
          <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
          <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
          <circle cx="15" cy="15.5" r="1" fill={detailStroke} stroke="none" />
        </g>
      )}

      {type === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.4"
          />
        </g>
      )}

      {type === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6">
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="14" cy="9" r="2.2" />
          <circle cx="22.5" cy="8" r="2.2" />
          <circle cx="31" cy="9" r="2.2" />
          <circle cx="39" cy="12" r="2.2" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path
            d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </g>
      )}

      {type === 'k' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={stroke} strokeWidth="1.8" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </g>
      )}
    </g>
  );
}

interface ChessBoardSvgProps {
  fen: string;
  playerColor: Color;
  visibilityMode: VisibilityMode;
  isPeeking: boolean;
  lastMove: Move | null;
  onTriggerPeek: () => void;
}

export function ChessBoardSvg({
  fen,
  playerColor,
  visibilityMode,
  isPeeking,
  lastMove,
  onTriggerPeek,
}: ChessBoardSvgProps) {
  const showPieces =
    visibilityMode === 'visible' || (visibilityMode === 'peek' && isPeeking);
  const showGrid =
    visibilityMode === 'empty' ||
    visibilityMode === 'visible' ||
    (visibilityMode === 'peek' && isPeeking);

  if (!showGrid) {
    return (
      <div className="flex aspect-square w-full max-w-[380px] flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center shadow-inner">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-zinc-400">
          <EyeOff className="h-7 w-7" />
        </div>
        <h3 className="text-base font-semibold text-zinc-200">
          {visibilityMode === 'peek' ? 'Modo Vistazo (Oculto)' : 'Modo Ciego Total'}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          {visibilityMode === 'peek'
            ? 'Pulsa el botón o la tecla V para ver la posición durante 3 segundos.'
            : 'Juega completamente de memoria guiándote por la voz.'}
        </p>
        {visibilityMode === 'peek' && (
          <button
            type="button"
            onClick={onTriggerPeek}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/25"
          >
            <Eye className="h-4 w-4" />
            Vistazo 3s (Tecla V)
          </button>
        )}
      </div>
    );
  }

  const chess = new Chess(fen);
  const board = chess.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const displayRanks = playerColor === 'w' ? ranks : [...ranks].reverse();
  const displayFiles = playerColor === 'w' ? files : [...files].reverse();

  return (
    <div className="relative w-full max-w-[380px]">
      {visibilityMode === 'peek' && isPeeking && (
        <div className="absolute top-2 right-2 z-10 rounded-full bg-amber-500/90 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-950 shadow">
          Vistazo activo (3s)
        </div>
      )}
      <svg
        viewBox="0 0 400 400"
        className="w-full overflow-hidden rounded-2xl border border-zinc-800 shadow-2xl select-none"
        role="img"
        aria-label="Tablero de ajedrez"
      >
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, fIdx) => {
            const square = `${file}${rank}`;
            const actualRow = 8 - Number(rank);
            const actualCol = files.indexOf(file);
            const isLight = (actualRow + actualCol) % 2 === 0;
            const isLastMove =
              showPieces &&
              lastMove &&
              (lastMove.from === square || lastMove.to === square);

            const x = fIdx * 50;
            const y = rIdx * 50;

            let fill = isLight ? '#e7e5e4' : '#52525b';
            if (isLastMove) {
              fill = isLight ? '#fde047' : '#ca8a04';
            }

            const piece = showPieces ? board[actualRow]?.[actualCol] : null;

            return (
              <g key={square}>
                <rect x={x} y={y} width={50} height={50} fill={fill} />
                {fIdx === 0 && (
                  <text
                    x={x + 4}
                    y={y + 13}
                    fontSize="10"
                    fontWeight="700"
                    fill={isLight ? '#52525b' : '#d4d4d8'}
                  >
                    {rank}
                  </text>
                )}
                {rIdx === 7 && (
                  <text
                    x={x + 40}
                    y={y + 46}
                    fontSize="10"
                    fontWeight="700"
                    fill={isLight ? '#52525b' : '#d4d4d8'}
                  >
                    {file}
                  </text>
                )}
                {piece && (
                  <ChessPieceSvg
                    type={piece.type}
                    color={piece.color}
                    x={x}
                    y={y}
                  />
                )}
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}
