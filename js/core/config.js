import { ANIMATIONS } from './animations.js';
import { FIGURES, CARDS, FINISHES } from './styles.js';

// Unica fuente de configuracion: valores por defecto, limites y guardado.
export const STORAGE_KEY = 'wallpapar.settings';

export const DEFAULTS = Object.freeze({
    theme: 'default',
    speed: 1,
    size: 170,
    separation: 20,
    spiral: 25,
    layers: 10,
    fps: 60,
    sensitivity: 1,
    autoEvery: 20, // segundos; 0 = apagado
    cursor: 1, // 0 = sin efecto
    beat: true,
    figure: 'stack',
    card: 'disc',
    finish: 'flat',
    shine: 45,
    grain: 0.3,
    shape: 0.6,
    animations: Object.freeze(Object.keys(ANIMATIONS)),
});

export const LIMITS = Object.freeze({
    speed: [0, 4],
    size: [100, 320],
    separation: [4, 40],
    spiral: [0, 45],
    layers: [3, 10],
    fps: [15, 60],
    sensitivity: [0.5, 3],
    autoEvery: [0, 120],
    cursor: [0, 2],
    shine: [10, 90],
    grain: [0, 1],
    shape: [0, 1],
});

const RENAMED_THEMES = { amanezerDesértico: 'amanecerDesértico' };

export function sanitize(raw = {}) {
    const result = { ...DEFAULTS };
    for (const [key, [min, max]] of Object.entries(LIMITS)) {
        const value = Number(raw?.[key]);
        if (raw?.[key] !== undefined && Number.isFinite(value)) {
            result[key] = Math.min(max, Math.max(min, value));
        }
    }
    result.layers = Math.round(result.layers);
    if (typeof raw?.theme === 'string') result.theme = RENAMED_THEMES[raw.theme] ?? raw.theme;
    if (typeof raw?.beat === 'boolean') result.beat = raw.beat;
    for (const [key, options] of Object.entries({ figure: FIGURES, card: CARDS, finish: FINISHES })) {
        if (Object.hasOwn(options, raw?.[key] ?? '')) result[key] = raw[key];
    }
    // Lista vacia = ninguna automatica.
    result.animations = Array.isArray(raw?.animations)
        ? DEFAULTS.animations.filter((name) => raw.animations.includes(name))
        : [...DEFAULTS.animations];
    return result;
}

export function loadSettings(storage) {
    try {
        const saved = storage.getItem(STORAGE_KEY);
        if (saved) return sanitize(JSON.parse(saved));
        // Version anterior: solo guardaba el tema.
        return sanitize({ theme: storage.getItem('currentTheme') ?? undefined });
    } catch {
        return sanitize();
    }
}

export function saveSettings(storage, settings) {
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
        console.warn('No se pudo guardar la configuración', error);
    }
}
