// Cada animacion devuelve el desplazamiento de un disco y termina en reposo.
// p: avance 0..1 · i: posicion del disco (0..n-1) · n: cantidad de discos.

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const arc = (p) => Math.sin(Math.PI * clamp(p));
// -1 en un extremo, 0 en el centro, 1 en el otro.
const depth = (i, n) => (i - (n - 1) / 2) / ((n - 1) / 2);
// Desfase: cada disco arranca segun `order` (0..1) y usa `span` del tiempo total.
const stagger = (p, order, span) => clamp((p - order * (1 - span)) / span);

const side = (i) => (i % 2 === 0 ? 1 : -1);

export const ANIMATIONS = {
    breathe: {
        label: 'Respiración',
        ms: 3200,
        run: (p, i, n) => {
            const open = arc(smooth(stagger(p, Math.abs(depth(i, n)), 0.7)));
            return { z: depth(i, n) * open * 260, scale: 1 + open * 0.12 };
        },
    },
    domino: {
        label: 'Dominó',
        ms: 2800,
        run: (p, i, n) => {
            const local = stagger(p, i / (n - 1), 0.3);
            return { ry: smooth(local) * 360, z: arc(local) * 70 };
        },
    },
    gyroscope: {
        label: 'Giroscopio',
        ms: 4000,
        run: (p, i, n) => {
            const turn = smooth(stagger(p, Math.abs(depth(i, n)), 0.75)) * 360;
            return i % 2 === 0 ? { rx: turn } : { ry: -turn };
        },
    },
    vortex: {
        label: 'Vórtice',
        ms: 3500,
        run: (p, i, n) => {
            const local = stagger(p, i / (n - 1), 0.6);
            const radius = arc(local) * (60 + Math.abs(depth(i, n)) * 160);
            const angle = smooth(local) * Math.PI * 2 + i * 0.6;
            return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, rz: smooth(local) * 360 };
        },
    },
    burst: {
        label: 'Explosión',
        ms: 2600,
        run: (p, i) => {
            const out = p < 0.3 ? 1 - (1 - p / 0.3) ** 3 : 1 - smooth((p - 0.3) / 0.7);
            const angle = i * 2.39996; // angulo aureo: reparte sin amontonar
            const radius = 140 + (i % 5) * 45;
            return {
                x: Math.cos(angle) * radius * out,
                y: Math.sin(angle) * radius * out,
                z: ((i % 3) - 1) * 180 * out,
                rx: Math.sin(angle) * 70 * out,
                ry: Math.cos(angle) * 70 * out,
                scale: 1 - out * 0.35,
            };
        },
    },
    drop: {
        label: 'Gota',
        ms: 2400,
        run: (p, i, n) => {
            const distance = Math.abs(depth(i, n));
            const local = stagger(p, distance, 0.4);
            const ripple = Math.sin(local * Math.PI * 3) * (1 - local);
            const strength = 1 - distance * 0.5;
            return { z: ripple * 130 * strength, scale: 1 + ripple * 0.35 * strength };
        },
    },
    wave: {
        label: 'Onda',
        ms: 2000,
        run: (p, i) => {
            const w = Math.sin(p * Math.PI * 4 + i * 0.3) * arc(p);
            return { z: w * 30, rx: w * 8, ry: w * 18, scale: 1 + w * 0.1 };
        },
    },
    spiral: {
        label: 'Espiral',
        ms: 2000,
        run: (p, i, n) => ({
            rz: smooth(p) * 360 * (i < n / 2 ? 1 : -1),
            z: arc(p) * 60 * side(i),
            scale: 1 + arc(p) * 0.1,
        }),
    },
    accordion: {
        label: 'Acordeón',
        ms: 2000,
        run: (p, i) => ({ z: arc(p) * 60 * side(i), ry: arc(p) * 25 * side(i), opacity: 1 - arc(p) * 0.3 }),
    },
    flip: { label: 'Volteo', ms: 2000, run: (p) => ({ ry: smooth(p) * 360 }) },
    bounce: {
        label: 'Rebote',
        ms: 2000,
        run: (p) => ({ y: -Math.abs(Math.sin(p * Math.PI * 4)) * 90 * (1 - p) }),
    },
    float: {
        label: 'Flotación',
        ms: 2000,
        run: (p, i) => {
            const h = Math.sin(p * Math.PI * 2 + i * 0.3) * 20 * arc(p);
            return { y: h, rx: h * 0.3 };
        },
    },
};

// levels: graves, medios y agudos entre 0 y 1. enabled: las marcadas en el panel.
export function pickAnimation(levels, random = Math.random, enabled = Object.keys(ANIMATIONS)) {
    let preferred = [];
    if (levels.bass > 0.6) preferred = ['drop', 'burst', 'breathe', 'bounce', 'accordion', 'spiral'];
    else if (levels.high > 0.35) preferred = ['domino', 'gyroscope', 'wave', 'flip'];
    else if (levels.mid > 0.35) preferred = ['vortex', 'breathe', 'wave', 'float'];
    const match = preferred.filter((name) => enabled.includes(name));
    const names = match.length ? match : enabled;
    return names.length ? names[Math.floor(random() * names.length)] : null;
}
