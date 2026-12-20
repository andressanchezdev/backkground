import { project, freeBall, blend } from '../js/core/liquid.js';
import { figurePose, figureRotation, background } from '../js/core/styles.js';
import { sanitize as clean } from '../js/core/config.js';
import { createGestures } from '../js/core/gestures.js';
import { createBeatDetector, proximity, pull } from '../js/core/reactions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, loadSettings, sanitize, STORAGE_KEY } from '../js/core/config.js';
import { drag, discLevels, discScale, relaxVelocity, releaseVelocity, IDLE_VELOCITY } from '../js/core/motion.js';
import { ANIMATIONS, pickAnimation } from '../js/core/animations.js';
import { levelsFrom } from '../js/core/audio-levels.js';

const themes = JSON.parse(readFileSync(new URL('../js/themes/themes.json', import.meta.url), 'utf8'));
const storage = (values) => ({ getItem: (key) => values[key] ?? null });

test('la configuracion se limita y tolera basura', () => {
    assert.equal(sanitize({ size: 9999 }).size, 320);
    assert.equal(sanitize({ speed: 'x' }).speed, DEFAULTS.speed);
    assert.deepEqual(loadSettings(storage({ [STORAGE_KEY]: '{mal' })), DEFAULTS);
});

test('se conserva el tema de la version anterior', () => {
    assert.equal(loadSettings(storage({ currentTheme: 'ocean' })).theme, 'ocean');
    assert.ok(themes[loadSettings(storage({ currentTheme: 'amanezerDesértico' })).theme]);
});

test('todos los temas tienen colores para cada disco', () => {
    for (const [name, theme] of Object.entries(themes)) {
        for (const level of discLevels(10)) {
            const key = level === 0 ? 'base' : `${level > 0 ? 'top' : 'bottom'}${Math.abs(level)}`;
            assert.ok(theme.colors[key]?.length, `${name} sin ${key}`);
        }
    }
});

test('el arrastre suma al angulo actual, sin saltos', () => {
    const start = { x: 21, y: 42 };
    assert.deepEqual(drag(start, 0, 0), start);
    assert.ok(Math.abs(drag(start, 1, 0).y - 43.1) < 1e-9);
});

test('el impulso frena igual a 30 y 60 cuadros', () => {
    const run = (fps) => {
        let v = { x: 100, y: 100 };
        for (let i = 0; i < fps; i++) v = relaxVelocity(v, 1, 1 / fps);
        return v;
    };
    assert.ok(Math.abs(run(30).y - run(60).y) < 1e-9);
    assert.ok(Math.abs(run(60).x - IDLE_VELOCITY.x) < 3);
    assert.equal(releaseVelocity(9999, 0, 0.001).y, 360);
});

test('los discos van de grande en el centro a la mitad en los extremos', () => {
    assert.equal(discLevels(10).length, 21);
    assert.equal(discScale(0, 10), 1);
    assert.equal(discScale(-10, 10), 0.5);
});

test('cada animacion empieza y termina en reposo', () => {
    const rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, opacity: 1 };
    for (const [name, { run }] of Object.entries(ANIMATIONS)) {
        for (const p of [0, 1]) {
            for (let i = 0; i < 21; i++) {
                for (const [key, value] of Object.entries(run(p, i, 21))) {
                    const turn = key.startsWith('r') ? Math.abs(value % 360) : Math.abs(value - rest[key]);
                    assert.ok(turn < 1e-9, `${name} ${key} en ${p}: ${value}`);
                }
            }
        }
    }
});

test('el audio se normaliza y elige una animacion existente', () => {
    const levels = levelsFrom(new Uint8Array(512).fill(255), 3);
    assert.deepEqual(levels, { intensity: 1, bass: 1, mid: 1, high: 1 });
    for (const bass of [0, 1]) assert.ok(ANIMATIONS[pickAnimation({ bass, mid: 0, high: 0 }, () => 0.99)]);
});

test('al azar solo salen las animaciones activadas', () => {
    const calm = { bass: 0, mid: 0, high: 0 };
    assert.equal(Object.keys(ANIMATIONS).length, 12);
    assert.equal(pickAnimation({ ...calm, bass: 1 }, () => 0, ['flip']), 'flip');
    assert.equal(pickAnimation(calm, () => 0, []), null);
    assert.deepEqual(sanitize({ animations: ['wave', 'nada'] }).animations, ['wave']);
    assert.deepEqual(sanitize({ animations: [] }).animations, []);
});

test('un golpe de grave cuenta una sola vez', () => {
    const isBeat = createBeatDetector();
    const hits = [0, 0, 0.8, 0.8, 0.8, 0, 0, 0.8].map(isBeat).filter(Boolean);
    assert.equal(hits.length, 2);
    assert.equal(createBeatDetector()(0.1), false);
});

test('la cercania del cursor va de 0 a 1', () => {
    const center = { x: 500, y: 500 };
    assert.equal(proximity(null, center, 170), 0);
    assert.equal(proximity(center, center, 170), 1);
    assert.equal(proximity({ x: 0, y: 0 }, center, 170), 0);
});

test('el iman tira hacia el cursor y no salta en el centro', () => {
    const center = { x: 500, y: 500 };
    assert.deepEqual(pull(center, center, 170), { x: 0, y: 0 });
    assert.ok(pull({ x: 600, y: 500 }, center, 170).x > 0);
    assert.ok(pull({ x: 400, y: 500 }, center, 170).x < 0);
    assert.deepEqual(pull({ x: 0, y: 0 }, center, 170), { x: 0, y: 0 });
});

test('doble clic y clic sostenido se distinguen', () => {
    const at = { x: 10, y: 10 };
    const g = createGestures();
    const tap = (time) => { g.down(at, time); return g.up(time + 80); };
    assert.equal(tap(0), null);
    assert.equal(tap(200), 'double');
    assert.equal(tap(2000), null);
    g.down(at, 3000);
    assert.equal(g.holding(3100), null);
    assert.deepEqual(g.holding(3400), at);
    assert.equal(g.up(3900), null);
    g.down(at, 5000);
    g.move({ x: 200, y: 10 });
    assert.equal(g.holding(6000), null);
});

test('figuras y acabados: valores validos y circulo completo', () => {
    assert.equal(clean({ figure: 'ring', card: 'nada' }).figure, 'ring');
    assert.equal(clean({ card: 'toString' }).card, 'disc');
    const at = (index) => figurePose('ring', { index, count: 20, level: 0, layers: 10, spread: 20, open: 1, spiral: 25, size: 170 }).turn;
    assert.equal(at(5), 90);
    assert.ok(Math.abs(figureRotation('fan', { x: 9999, y: 9999 }).y) <= 35);
    assert.equal(background('flat', { bg: '#000', accent: '#fff' }, 45), '#000');
});

test('el liquido proyecta igual que las tarjetas', () => {
    assert.deepEqual(project({ x: 10, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), { x: 10, y: 0, z: 0, depth: 1 });
    const turned = project({ x: 0, y: 0, z: 100 }, { x: 0, y: 90, z: 0 });
    assert.ok(Math.abs(turned.x - 100) < 1e-6 && Math.abs(turned.z) < 1e-6);
});

test('la mezcla va de masa libre a figura', () => {
    const free = freeBall({ index: 1, count: 17, main: 8, time: 0, size: 200 });
    const shaped = { x: 0, y: 0, r: 80 };
    assert.deepEqual(blend(free, shaped, 0), { x: free.x, y: free.y, r: free.r });
    assert.deepEqual(blend(free, shaped, 1), shaped);
    assert.ok(Math.abs(blend(free, shaped, 0.6).x - free.x * 0.4) < 1e-9);
});
