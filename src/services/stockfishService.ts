export interface StockfishHealthResponse {
  ok: boolean;
  engine?: string;
  path?: string;
  error?: string;
}

export interface StockfishBestMoveResponse {
  bestmove: string;
  ponder: string | null;
  engine: string;
  elo: number;
}

export async function checkStockfishHealth(): Promise<StockfishHealthResponse> {
  const res = await fetch('/api/stockfish/health');
  const data = (await res.json()) as StockfishHealthResponse;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'No se pudo conectar con Stockfish local.');
  }
  return data;
}

export async function requestBestMove(
  fen: string,
  elo: number,
  movetimeMs = 450
): Promise<StockfishBestMoveResponse> {
  const res = await fetch('/api/stockfish/bestmove', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, elo, movetimeMs }),
  });

  const data = (await res.json()) as StockfishBestMoveResponse & { error?: string };
  if (!res.ok || !data.bestmove) {
    throw new Error(data.error || 'Stockfish no devolvió ninguna jugada.');
  }
  return data;
}
