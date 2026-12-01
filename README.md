# BlindVoice Chess

Aplicación web de ajedrez a la ciega por voz en español impulsada por **Gemini** + **Stockfish** + **chess.js**.

## Características

- **Pipeline híbrido de voz a jugada legal:**
  `Voz (Web Speech API / Audio Directo) -> Fast-path español + Gemini (con lista exacta de jugadas legales y baja latencia) -> Validación estricta (chess.js) -> Stockfish UCI -> Síntesis de voz natural en español (TTS)`.
- **4 modos de visibilidad:** Ciego Total, Tablero Vacío, Vistazo de 3 segundos (tecla `V`) y Tablero Visible con piezas Staunton SVG.
- **Modos de micrófono:** Push-to-Talk (`Espacio`) y Manos Libres con pausa automática mientras el bot habla.
- **Stockfish configurable:** Selector de Elo (600–2600) y color (Blancas / Negras / Aleatorio).
- **Comandos de voz:** *"Repite"*, *"Deshacer"*, *"Ver tablero"*, *"¿Dónde está mi [pieza]?"*, *"¿Qué hay en [casilla]?"*, *"Me rindo"*.

## Puesta en marcha

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Configura la ruta a tu binario de Stockfish (opcional si ya usas la ruta por defecto):
   ```bash
   set STOCKFISH_PATH=C:\ruta\a\stockfish.exe
   ```
3. Arranca backend de Stockfish + frontend Vite:
   ```bash
   npm run dev
   ```
4. Abre `http://localhost:5173` y pega tu `GEMINI_API_KEY` en el modal inicial (se guarda en `localStorage`).
