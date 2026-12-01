import express from 'express';
import cors from 'cors';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.STOCKFISH_PORT || 3001);
const DEFAULT_STOCKFISH_PATH =
  'C:\\Users\\Usuario\\Desktop\\Automatizaciones\\lichess-elo-coach\\stockfish\\stockfish-windows-x86-64-universal.exe';

const STOCKFISH_PATH = process.env.STOCKFISH_PATH || DEFAULT_STOCKFISH_PATH;

const app = express();
app.use(cors());
app.use(express.json());

class UciEngine {
  constructor(binaryPath) {
    this.binaryPath = binaryPath;
    this.proc = null;
    this.buffer = '';
    this.waiters = [];
    this.queue = Promise.resolve();
    this.engineName = 'Stockfish';
    this.ready = false;
  }

  async ensureStarted() {
    if (this.proc && !this.proc.killed && this.ready) return;

    if (!fs.existsSync(this.binaryPath)) {
      throw new Error(`No se encontró el binario de Stockfish en: ${this.binaryPath}`);
    }

    await new Promise((resolve, reject) => {
      const proc = spawn(this.binaryPath, [], {
        cwd: path.dirname(this.binaryPath),
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      this.proc = proc;
      this.buffer = '';
      this.ready = false;

      const onData = (chunk) => {
        this.buffer += chunk.toString('utf8');
        const lines = this.buffer.split(/\r?\n/);
        this.buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (trimmed.startsWith('id name ')) {
            this.engineName = trimmed.slice('id name '.length).trim();
          }
          this.dispatchLine(trimmed);
        }
      };

      proc.stdout.on('data', onData);
      proc.stderr.on('data', (err) => {
        console.error('[Stockfish stderr]', err.toString('utf8'));
      });

      proc.on('error', (err) => {
        this.ready = false;
        this.proc = null;
        reject(err);
      });

      proc.on('exit', (code) => {
        console.warn(`[Stockfish] proceso terminado con código ${code}`);
        this.ready = false;
        this.proc = null;
        while (this.waiters.length > 0) {
          const w = this.waiters.shift();
          w.reject(new Error(`Stockfish exited with code ${code}`));
        }
      });

      const uciWaiter = this.waitForLine((line) => line === 'uciok', 8000);
      this.send('uci');
      uciWaiter
        .then(() => {
          this.ready = true;
          resolve();
        })
        .catch(reject);
    });
  }

  dispatchLine(line) {
    for (let i = 0; i < this.waiters.length; i++) {
      const w = this.waiters[i];
      if (w.predicate(line)) {
        this.waiters.splice(i, 1);
        clearTimeout(w.timer);
        w.resolve(line);
        return;
      }
    }
  }

  waitForLine(predicate, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx !== -1) this.waiters.splice(idx, 1);
        reject(new Error('Timeout esperando respuesta de Stockfish'));
      }, timeoutMs);

      this.waiters.push({ predicate, resolve, reject, timer });
    });
  }

  send(cmd) {
    if (!this.proc || !this.proc.stdin.writable) {
      throw new Error('Stockfish stdin no disponible');
    }
    this.proc.stdin.write(`${cmd}\n`);
  }

  enqueue(taskFn) {
    const run = this.queue.then(taskFn, taskFn);
    this.queue = run.catch(() => {});
    return run;
  }

  async getBestMove({ fen, elo = 1500, movetimeMs = 450 }) {
    return this.enqueue(async () => {
      await this.ensureStarted();

      const clampedElo = Math.max(600, Math.min(2600, Number(elo) || 1500));
      if (clampedElo >= 1320) {
        this.send('setoption name UCI_LimitStrength value true');
        this.send(`setoption name UCI_Elo value ${Math.round(clampedElo)}`);
        this.send('setoption name Skill Level value 20');
      } else {
        // Stockfish 19 UCI_Elo minimum is 1320; map 600..1319 to Skill Level 0..6
        const skill = Math.max(0, Math.min(6, Math.round(((clampedElo - 600) / 720) * 6)));
        this.send('setoption name UCI_LimitStrength value false');
        this.send(`setoption name Skill Level value ${skill}`);
      }

      const readyPromise = this.waitForLine((l) => l === 'readyok', 5000);
      this.send('isready');
      await readyPromise;

      const bestMovePromise = this.waitForLine((l) => l.startsWith('bestmove '), 12000);
      this.send(`position fen ${fen}`);
      this.send(`go movetime ${Math.max(100, Math.min(3000, Number(movetimeMs) || 450))}`);

      const bestMoveLine = await bestMovePromise;
      const parts = bestMoveLine.split(/\s+/);
      const bestmove = parts[1] || null;
      const ponder = parts[3] || null;

      return { bestmove, ponder, engine: this.engineName, elo: clampedElo };
    });
  }
}

const engine = new UciEngine(STOCKFISH_PATH);

app.get('/api/stockfish/health', async (_req, res) => {
  try {
    await engine.ensureStarted();
    res.json({ ok: true, engine: engine.engineName, path: STOCKFISH_PATH });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/stockfish/bestmove', async (req, res) => {
  const { fen, elo, movetimeMs } = req.body ?? {};
  if (!fen || typeof fen !== 'string') {
    return res.status(400).json({ error: 'Se requiere un FEN válido.' });
  }
  try {
    const result = await engine.getBestMove({ fen, elo, movetimeMs });
    res.json(result);
  } catch (err) {
    console.error('[Stockfish bestmove error]', err);
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[Stockfish Server] Escuchando en http://127.0.0.1:${PORT}`);
  console.log(`[Stockfish Server] Binario: ${STOCKFISH_PATH}`);
});
