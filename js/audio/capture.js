import { levelsFrom, SILENCE } from '../core/audio-levels.js';

// Captura SOLO el audio del sistema. Nunca recurre al microfono.
export class SystemAudio {
    #stream = null;
    #context = null;
    #analyser = null;
    #data = null;
    #smooth = SILENCE;

    constructor(onStop = () => {}) {
        this.onStop = onStop;
    }

    get active() {
        return this.#stream !== null;
    }

    async start() {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        stream.getVideoTracks().forEach((track) => track.stop());
        const tracks = stream.getAudioTracks();
        if (!tracks.length) {
            throw new Error('La fuente elegida no comparte audio. Marca "compartir audio".');
        }
        this.#stream = stream;
        this.#context = new AudioContext();
        this.#analyser = this.#context.createAnalyser();
        this.#analyser.fftSize = 1024;
        this.#analyser.smoothingTimeConstant = 0.8;
        this.#context.createMediaStreamSource(new MediaStream(tracks)).connect(this.#analyser);
        this.#data = new Uint8Array(this.#analyser.frequencyBinCount);
        tracks.forEach((track) => track.addEventListener('ended', () => this.stop()));
    }

    stop() {
        if (!this.#stream) return;
        this.#stream.getTracks().forEach((track) => track.stop());
        this.#context.close();
        this.#stream = this.#context = this.#analyser = this.#data = null;
        this.#smooth = SILENCE;
        this.onStop();
    }

    levels(sensitivity) {
        if (!this.#analyser) return SILENCE;
        this.#analyser.getByteFrequencyData(this.#data);
        const now = levelsFrom(this.#data, sensitivity);
        this.#smooth = Object.fromEntries(
            Object.keys(now).map((key) => [key, this.#smooth[key] * 0.7 + now[key] * 0.3]),
        );
        return this.#smooth;
    }
}
