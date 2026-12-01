export type MicMode = 'push-to-talk' | 'hands-free';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

class SoundEffects {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainValue = 0.08,
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playBeep() {
    this.playTone(720, 0.09, 'sine', 0.07);
  }

  playMove() {
    this.playTone(210, 0.07, 'triangle', 0.14);
    this.playTone(140, 0.05, 'sine', 0.1, 0.02);
  }

  playCapture() {
    this.playTone(260, 0.06, 'sawtooth', 0.09);
    this.playTone(130, 0.09, 'triangle', 0.14, 0.03);
  }

  playCheck() {
    this.playTone(520, 0.1, 'sine', 0.08);
    this.playTone(680, 0.14, 'sine', 0.08, 0.09);
  }

  playError() {
    this.playTone(190, 0.14, 'sine', 0.07);
    this.playTone(150, 0.18, 'sine', 0.06, 0.11);
  }
}

export const soundFx = new SoundEffects();

export class SpeechController {
  private recognition: SpeechRecognitionLike | null = null;
  private isListening = false;
  private isSpeaking = false;
  private shouldKeepHandsFree = false;
  private pausedForTts = false;
  private mode: MicMode = 'push-to-talk';

  private onTranscriptCb: ((text: string, isFinal: boolean) => void) | null = null;
  private onAudioCb: ((base64: string, mimeType: string) => void) | null = null;
  private onStateChangeCb: ((listening: boolean) => void) | null = null;
  private onErrorCb: ((err: string) => void) | null = null;
  private onInfoCb: ((msg: string) => void) | null = null;

  private useMediaRecorderFallback = false;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioChunks: BlobPart[] = [];
  private isStartingMedia = false;
  private stopRequestedWhileStarting = false;

  isSttSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  isTtsSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  getSpanishVoices(): SpeechSynthesisVoice[] {
    if (!this.isTtsSupported()) return [];
    return window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith('es'));
  }

  setCallbacks(callbacks: {
    onTranscript: (text: string, isFinal: boolean) => void;
    onAudioCaptured?: (base64: string, mimeType: string) => void;
    onStateChange: (listening: boolean) => void;
    onError: (err: string) => void;
    onInfo?: (msg: string) => void;
  }) {
    this.onTranscriptCb = callbacks.onTranscript;
    this.onAudioCb = callbacks.onAudioCaptured ?? null;
    this.onStateChangeCb = callbacks.onStateChange;
    this.onErrorCb = callbacks.onError;
    this.onInfoCb = callbacks.onInfo ?? null;
  }

  setMode(mode: MicMode) {
    this.mode = mode;
    if (mode === 'push-to-talk') {
      this.shouldKeepHandsFree = false;
      this.stopListening();
    }
  }

  private async startMediaRecorder() {
    if (this.isListening || this.isStartingMedia) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onErrorCb?.('Tu navegador no permite acceso al micrófono.');
      return;
    }

    this.isStartingMedia = true;
    this.stopRequestedWhileStarting = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.isStartingMedia = false;

      if (this.stopRequestedWhileStarting) {
        stream.getTracks().forEach((t) => t.stop());
        this.stopRequestedWhileStarting = false;
        this.onInfoCb?.('Mantén pulsado Espacio mientras hablas (o haz clic en el botón del micrófono).');
        return;
      }

      this.mediaStream = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      this.audioChunks = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.audioChunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const chunks = this.audioChunks;
        this.audioChunks = [];
        this.mediaStream?.getTracks().forEach((t) => t.stop());
        this.mediaStream = null;
        this.mediaRecorder = null;
        this.isListening = false;
        this.onStateChangeCb?.(false);

        if (chunks.length === 0) {
          this.onInfoCb?.('No se capturó audio. Mantén pulsado Espacio mientras hablas.');
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 300) {
          this.onInfoCb?.('Audio demasiado corto. Mantén pulsado Espacio mientras hablas.');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          const base64 = dataUrl.split(',')[1];
          if (base64) {
            this.onAudioCb?.(base64, mimeType.split(';')[0]);
          }
        };
        reader.readAsDataURL(blob);
      };

      this.mediaRecorder = recorder;
      soundFx.playBeep();
      recorder.start(100);
      this.isListening = true;
      this.onStateChangeCb?.(true);
    } catch (err) {
      this.isStartingMedia = false;
      this.stopRequestedWhileStarting = false;
      this.isListening = false;
      this.onStateChangeCb?.(false);
      const msg = err instanceof Error ? err.message : String(err);
      this.onErrorCb?.(`No se pudo acceder al micrófono del sistema: ${msg}`);
    }
  }

  startListening() {
    if (this.isSpeaking) {
      // Never start mic while TTS is speaking
      return;
    }

    if (this.isListening) return;

    const Ctor = getSpeechRecognitionCtor();
    if (this.useMediaRecorderFallback || !Ctor) {
      void this.startMediaRecorder();
      return;
    }

    if (this.mode === 'hands-free') {
      this.shouldKeepHandsFree = true;
    }

    const rec = new Ctor();
    rec.lang = 'es-ES';
    rec.continuous = this.mode === 'hands-free';
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
      this.onStateChangeCb?.(true);
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalTranscript += text;
        } else {
          interim += text;
        }
      }
      if (finalTranscript.trim()) {
        this.onTranscriptCb?.(finalTranscript.trim(), true);
      } else if (interim.trim()) {
        this.onTranscriptCb?.(interim.trim(), false);
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'aborted') {
        return;
      }
      if (event.error === 'no-speech') {
        this.onInfoCb?.('No se detectó voz. Mantén pulsado Espacio mientras hablas.');
        return;
      }
      if (event.error === 'network' || event.error === 'service-not-allowed') {
        this.useMediaRecorderFallback = true;
        this.shouldKeepHandsFree = false;
        this.isListening = false;
        this.onStateChangeCb?.(false);
        this.onInfoCb?.(
          'Web Speech API dio error de red en este navegador. Activado modo Audio Directo con Gemini: mantén Espacio (o pulsa el micrófono para empezar/terminar) y suelta al hablar.'
        );
        return;
      }
      if (event.error === 'not-allowed') {
        this.shouldKeepHandsFree = false;
        this.onErrorCb?.('Permiso de micrófono denegado.');
        return;
      }
      this.onErrorCb?.(`Error de micrófono: ${event.error}`);
    };

    rec.onend = () => {
      this.isListening = false;
      this.onStateChangeCb?.(false);

      if (this.mode === 'hands-free' && this.shouldKeepHandsFree && !this.isSpeaking && !this.pausedForTts) {
        setTimeout(() => {
          if (this.mode === 'hands-free' && this.shouldKeepHandsFree && !this.isSpeaking) {
            this.startListening();
          }
        }, 180);
      }
    };

    this.recognition = rec;
    try {
      soundFx.playBeep();
      rec.start();
    } catch {
      this.isListening = false;
      this.onStateChangeCb?.(false);
    }
  }

  stopListening(disableHandsFree = false) {
    if (disableHandsFree) {
      this.shouldKeepHandsFree = false;
    }
    if (this.isStartingMedia) {
      this.stopRequestedWhileStarting = true;
      return;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
      return;
    }
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening = false;
    this.onStateChangeCb?.(false);
  }

  speak(
    text: string,
    options?: { rate?: number; voiceURI?: string }
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!this.isTtsSupported() || !text.trim()) {
        resolve();
        return;
      }

      // Pause mic while TTS speaks to avoid echo loop
      const wasHandsFreeActive = this.mode === 'hands-free' && this.shouldKeepHandsFree;
      if (this.isListening) {
        this.pausedForTts = true;
        this.stopListening(false);
      }

      this.isSpeaking = true;
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-ES';
      utterance.rate = options?.rate ?? 1.05;

      if (options?.voiceURI) {
        const chosen = window.speechSynthesis
          .getVoices()
          .find((v) => v.voiceURI === options.voiceURI);
        if (chosen) utterance.voice = chosen;
      } else {
        const esVoice = this.getSpanishVoices()[0];
        if (esVoice) utterance.voice = esVoice;
      }

      const finish = () => {
        this.isSpeaking = false;
        this.pausedForTts = false;
        if (wasHandsFreeActive && this.mode === 'hands-free' && this.shouldKeepHandsFree) {
          setTimeout(() => {
            if (!this.isSpeaking && this.shouldKeepHandsFree) {
              this.startListening();
            }
          }, 220);
        }
        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    });
  }
}
