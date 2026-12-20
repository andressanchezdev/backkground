// Motor unico: el solo escribe los estilos de la pila y de los discos.
import { ANIMATIONS, pickAnimation } from '../core/animations.js';
import { discLevels, discScale, drag, releaseVelocity, relaxVelocity, IDLE_VELOCITY } from '../core/motion.js';
import { createGestures } from '../core/gestures.js';
import { createBeatDetector, proximity, pull } from '../core/reactions.js';
import { figurePose, figureRotation } from '../core/styles.js';
import { project, freeBall, blend } from '../core/liquid.js';
import { createLiquid, rgb } from './liquid.js';
import { SILENCE } from '../core/audio-levels.js';

export class Stage {
    #discs = [];
    #rotation = { x: 0, y: 0 };
    #velocity = { ...IDLE_VELOCITY };
    #pointer = null;
    #animation = null;
    #frame = null;
    #last = 0;
    #dirty = true;
    #paused = false;
    #theme = null;
    #cursor = null;
    #pull = { x: 0, y: 0 };
    #idleSince = performance.now();
    #isBeat = createBeatDetector();
    #gestures = createGestures();
    #hold = 0;
    #liquid = null;
    #time = 0;

    constructor(container, stack, glow, audio, settings) {
        this.stack = stack;
        this.glow = glow;
        this.audio = audio;
        const canvas = document.createElement('canvas');
        canvas.id = 'liquid';
        container.append(canvas);
        this.#liquid = createLiquid(canvas);
        this.canvas = canvas;
        this.settings = settings;
        this.#bindPointer(container);
        this.build();
        document.addEventListener('visibilitychange', () => this.#schedule());
        this.#schedule();
    }

    build() {
        const { layers, size } = this.settings;
        const liquid = this.settings.card === 'liquid';
        this.canvas.hidden = !liquid;
        this.stack.hidden = liquid;
        this.stack.style.width = this.stack.style.height = `${size}px`;
        this.#discs = discLevels(layers).map((level) => {
            const element = document.createElement('div');
            element.className = `disc ${this.settings.card}`;
            // Solo el gusano se estrecha hacia las puntas.
            const scale = this.settings.figure === 'stack' ? discScale(level, layers) : 1;
            element.style.width = element.style.height = `${size * scale}px`;
            return { element, level };
        });
        this.stack.replaceChildren(...this.#discs.map((disc) => disc.element));
        if (this.#theme) this.paint(this.#theme);
        this.#time = 0;
        this.refresh();
    }

    paint(theme) {
        this.#theme = theme;
        for (const disc of this.#discs) {
            const { element, level } = disc;
            const key = level === 0 ? 'base' : `${level > 0 ? 'top' : 'bottom'}${Math.abs(level)}`;
            const colors = theme.colors?.[key] ?? [theme.bg, theme.accent];
            // Color del brillo en la version liquida: el de la tarjeta, aclarado con el acento.
            const own = rgb(colors[colors.length >> 1]);
            disc.shine = rgb(theme.accent).map((v, i) => Math.round(v * 0.55 + own[i] * 0.25 + 255 * 0.2));
            if (this.settings.card.startsWith('neon')) {
                const color = `color-mix(in oklab, ${colors[colors.length >> 1]} 45%, ${theme.accent})`;
                const light = `color-mix(in oklab, ${color}, #fff ${Math.round(((level + this.settings.layers) / this.settings.layers) * 25)}%)`;
                Object.assign(element.style, { background: 'transparent', borderColor: light, boxShadow: `0 0 10px ${light}, inset 0 0 10px ${light}` });
            } else {
                element.style.background = colors.length > 1 ? `linear-gradient(135deg, ${colors.join(', ')})` : colors[0];
            }
        }
    }

    refresh() {
        this.#dirty = true;
    }

    // Posicion del cursor dentro de la ventana, o null si no esta.
    setCursor(point) {
        this.#cursor = point;
        this.#gestures.move(point);
    }

    // Pulsar y soltar: llega del navegador o, en el escritorio, del proceso principal.
    press(point) {
        this.#gestures.down(point, performance.now());
    }

    release() {
        if (this.#gestures.up(performance.now()) === 'double') this.animate();
    }

    animate(name) {
        if (this.#animation) return false;
        const levels = this.audio.levels(this.settings.sensitivity);
        // Con nombre se prueba esa; sin nombre se elige entre las activadas.
        const animation = ANIMATIONS[name ?? pickAnimation(levels, Math.random, this.settings.animations)];
        if (!animation) return false;
        this.#animation = { ...animation, start: performance.now() };
        return true;
    }

    setPaused(paused) {
        this.#paused = paused;
        this.#idleSince = performance.now();
        this.#schedule();
    }

    #schedule() {
        const running = !this.#paused && !document.hidden;
        if (running && this.#frame === null) {
            this.#last = performance.now();
            this.#frame = requestAnimationFrame((t) => this.#tick(t));
        } else if (!running && this.#frame !== null) {
            cancelAnimationFrame(this.#frame);
            this.#frame = null;
        }
    }

    #tick(now) {
        this.#frame = requestAnimationFrame((t) => this.#tick(t));
        const elapsed = now - this.#last;
        if (elapsed < 1000 / this.settings.fps - 2) return; // limite de cuadros
        this.#last = now;
        const dt = Math.min(elapsed / 1000, 0.1);
        const levels = this.audio.active ? this.audio.levels(this.settings.sensitivity) : SILENCE;

        this.#automate(now, levels);
        const box = this.stack.parentElement;
        const center = { x: box.clientWidth / 2, y: box.clientHeight / 2 };
        this.#follow(center, dt);
        this.#separate(now, center, dt);

        if (!this.#pointer) {
            this.#velocity = relaxVelocity(this.#velocity, this.settings.speed, dt);
            const boost = 1 + levels.intensity * 2;
            this.#rotation.x += this.#velocity.x * boost * dt;
            this.#rotation.y += this.#velocity.y * boost * dt;
        }
        const turn = figureRotation(this.settings.figure, this.#rotation);
        this.stack.style.transform =
            `rotateX(${turn.x}deg) rotateY(${turn.y}deg) rotateZ(${turn.z}deg) scale(${1 + levels.bass * 0.12})`;
        this.glow.style.opacity = levels.intensity;
        this.#time += dt * this.settings.speed * (1 + levels.intensity * 2);
        this.#drawDiscs(now, levels, center, box);
    }

    // La pila se desliza suavemente hacia el cursor y se queda quieta con el.
    #follow(center, dt) {
        const cursor = this.#pointer ? null : this.#cursor;
        const target = pull(cursor, center, this.settings.size, this.settings.cursor);
        const ease = Math.min(1, dt * 5);
        for (const axis of ['x', 'y']) {
            const before = this.#pull[axis];
            let next = before + (target[axis] - before) * ease;
            if (Math.abs(next - target[axis]) < 0.05) next = target[axis];
            if (next !== before) this.#dirty = true;
            this.#pull[axis] = next;
        }
    }

    // Con clic sostenido sobre la pila, los discos se separan poco a poco.
    #separate(now, center, dt) {
        const held = this.#gestures.holding(now);
        const target = held && proximity(held, center, this.settings.size) > 0 ? 1 : 0;
        const before = this.#hold;
        this.#hold += (target - before) * Math.min(1, dt * 3);
        if (Math.abs(this.#hold - target) < 0.005) this.#hold = target;
        if (this.#hold !== before) this.#dirty = true;
    }

    // Lanza animaciones sin clics: con el ritmo o cada cierto tiempo.
    #automate(now, levels) {
        const beat = this.audio.active && this.#isBeat(levels.bass);
        if (this.#animation || this.#pointer) return;
        const idle = now - this.#idleSince;
        const { autoEvery, beat: onBeat } = this.settings;
        if ((onBeat && beat && idle > 2500) || (autoEvery > 0 && idle >= autoEvery * 1000)) {
            if (!this.animate()) this.#idleSince = now;
        }
    }

    // Los discos solo se reescriben si algo cambia en ellos.
    #drawDiscs(now, levels, center, box) {
        const progress = this.#animation ? Math.min(1, Math.max(0, (now - this.#animation.start) / this.#animation.ms)) : 0;
        const pulled = this.#pull.x !== 0 || this.#pull.y !== 0;
        const liquid = this.settings.card === 'liquid';
        const balls = [];
        // Con el iman activo hay que compensar el giro en cada cuadro. El liquido no para quieto.
        if (!liquid && !this.#dirty && !this.#animation && !this.audio.active && !pulled && !this.#hold) return;

        const { separation, spiral } = this.settings;
        // Tope: como mucho 2,5 veces la separacion normal y nunca mas de 60 px.
        const spread = Math.min(
            separation * (1 + levels.intensity * 0.6) * (1 + this.#hold * 1.5),
            Math.max(60, separation * 1.6),
        );
        const { figure, size, layers } = this.settings;
        const turn = figureRotation(figure, this.#rotation);
        const open = spread / separation;
        this.#discs.forEach(({ element, level }, i) => {
            const offset = this.#animation && progress < 1 ? this.#animation.run(progress, i, this.#discs.length) : {};
            const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = 1, opacity = 1 } = offset;
            // El tiron se aplica en coordenadas de pantalla: se deshace el giro y se rehace.
            // El centro se estira mas que los extremos, asi la pila se curva.
            const weight = 1 - (Math.abs(level) / layers) * 0.75;
            const magnet = pulled
                ? `rotateZ(${-turn.z}deg) rotateY(${-turn.y}deg) rotateX(${-turn.x}deg) ` +
                  `translate3d(${this.#pull.x * weight}px, ${this.#pull.y * weight}px, 0px) ` +
                  `rotateX(${turn.x}deg) rotateY(${turn.y}deg) rotateZ(${turn.z}deg) `
                : '';
            const pose = figurePose(figure, {
                index: i, count: this.#discs.length, level, layers, spread, open, spiral, size, extra: z,
            });
            if (liquid) {
                const [sin, cos] = [Math.sin, Math.cos].map((f) => f(((pose.turn + rz) * Math.PI) / 180));
                const away = figure === 'fan' || figure === 'ring' ? Number(pose.after.match(/-?[\d.]+/)[0]) : 0;
                const bass = 1 + levels.bass * 0.12;
                const point = project({ x: x - away * sin, y: y + away * cos, z: pose.z }, turn);
                const own = figure === 'stack' ? discScale(level, layers) : 1;
                // Onda que recorre el cuerpo para que parezca vivo.
                const breath = 0.86 + 0.14 * Math.sin(this.#time * 3 - i * 0.8);
                const shaped = {
                    x: point.x * bass,
                    y: point.y * bass,
                    r: (size / 2) * own * scale * pose.scale * breath * point.depth * bass * opacity,
                };
                const free = freeBall({
                    index: i, count: this.#discs.length, main: layers, time: this.#time,
                    size: (Math.min(box.clientWidth, box.clientHeight) * size) / 620,
                    hold: this.#hold, burst: Math.sin(progress * Math.PI), bass: levels.bass,
                    turn: (this.#rotation.y * Math.PI) / 360,
                });
                const ball = blend(free, shaped, this.settings.shape);
                if (opacity > 0.05) {
                    balls.push({
                        x: center.x + ball.x + (pulled ? this.#pull.x * weight : 0),
                        y: center.y + ball.y + (pulled ? this.#pull.y * weight : 0),
                        r: ball.r,
                        z: point.z,
                        color: this.#discs[i].shine,
                    });
                }
                return;
            }
            element.style.transform =
                `translate(-50%, -50%) ${magnet}translate3d(${x}px, ${y}px, 0px) translateZ(${pose.z}px) ` +
                `rotateX(${rx}deg) rotateY(${ry}deg) rotate(${pose.turn + rz}deg)${pose.after} scale(${scale * pose.scale})`;
            element.style.opacity = opacity;
        });
        if (liquid && this.#theme) {
            // Una gota sigue al cursor y se funde con el cuerpo al acercarse.
            if (this.#cursor && !this.#pointer && this.settings.cursor > 0) {
                balls.push({ ...this.#cursor, r: size * 0.1 * this.settings.cursor, z: 1e4, color: this.#discs[layers].shine });
            }
            this.#liquid.draw(balls, this.#theme, box.clientWidth, box.clientHeight, this.settings.shape);
        }
        // Un cuadro extra tras el audio o la animacion deja los discos en reposo.
        this.#dirty = this.audio.active || (this.#animation !== null && progress < 1);
        if (progress >= 1) {
            this.#animation = null;
            this.#idleSince = now;
        }
    }

    #bindPointer(container) {
        container.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            container.setPointerCapture?.(e.pointerId);
            this.press({ x: e.clientX, y: e.clientY });
            this.#pointer = { x: e.clientX, y: e.clientY, time: e.timeStamp, velocity: { x: 0, y: 0 } };
        });
        container.addEventListener('pointermove', (e) => {
            const p = this.#pointer;
            if (!p) return;
            this.#gestures.move({ x: e.clientX, y: e.clientY });
            // Mientras se sostiene, la pila no gira.
            if (this.#hold > 0) return;
            const dx = e.clientX - p.x;
            const dy = e.clientY - p.y;
            this.#rotation = drag(this.#rotation, dx, dy);
            p.velocity = releaseVelocity(dx, dy, (e.timeStamp - p.time) / 1000);
            Object.assign(p, { x: e.clientX, y: e.clientY, time: e.timeStamp });
        });
        const release = (e) => {
            const p = this.#pointer;
            if (!p) return;
            // Soltar despues de estar quieto no lanza la pila.
            if (e.timeStamp - p.time < 100 && (p.velocity.x || p.velocity.y)) this.#velocity = p.velocity;
            this.#pointer = null;
            this.release();
        };
        container.addEventListener('pointerup', release);
        container.addEventListener('pointercancel', release);
        container.addEventListener('contextmenu', (e) => e.preventDefault());
    }
}
