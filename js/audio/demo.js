// Musica simulada para la vista previa: no captura nada ni pide permisos.
import { SILENCE } from '../core/audio-levels.js';

export class DemoAudio {
    active = false;

    async start() {
        this.active = true;
    }

    stop() {
        this.active = false;
    }

    levels(sensitivity = 1) {
        if (!this.active) return SILENCE;
        const t = performance.now() / 1000;
        const level = (v) => Math.min(1, Math.max(0, v * sensitivity));
        const bass = level(Math.pow(Math.max(0, Math.sin(t * Math.PI * 4)), 4) * 0.8);
        const mid = level(0.3 + Math.sin(t * 3.1) * 0.2);
        const high = level(0.2 + Math.sin(t * 7.3) * 0.15);
        return { intensity: (bass + mid + high) / 3, bass, mid, high };
    }
}
