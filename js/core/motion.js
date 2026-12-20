// Calculos puros del movimiento (sin DOM), para poder probarlos.
export const IDLE_VELOCITY = Object.freeze({ x: 1.5, y: 3 }); // grados por segundo
export const DRAG_DEGREES_PER_PIXEL = 1.1;
const MAX_VELOCITY = 360;

// Frena el impulso hacia la velocidad de reposo, igual a cualquier tasa de cuadros.
export function relaxVelocity(velocity, speed, dt) {
    const keep = Math.pow(0.94, dt * 60);
    return {
        x: velocity.x * keep + IDLE_VELOCITY.x * speed * (1 - keep),
        y: velocity.y * keep + IDLE_VELOCITY.y * speed * (1 - keep),
    };
}

// El arrastre suma al angulo actual, sin saltos.
export function drag(rotation, dx, dy) {
    return {
        x: rotation.x - dy * DRAG_DEGREES_PER_PIXEL,
        y: rotation.y + dx * DRAG_DEGREES_PER_PIXEL,
    };
}

export function releaseVelocity(dx, dy, dt) {
    const clamp = (v) => Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, v));
    const seconds = Math.max(dt, 1 / 120);
    return {
        x: clamp((-dy * DRAG_DEGREES_PER_PIXEL) / seconds),
        y: clamp((dx * DRAG_DEGREES_PER_PIXEL) / seconds),
    };
}

// Niveles de los discos: 0 es el centro, positivos arriba y negativos abajo.
export function discLevels(layers) {
    return Array.from({ length: layers * 2 + 1 }, (_, i) => layers - i);
}

export function discScale(level, layers) {
    return 1 - (Math.abs(level) / layers) * 0.5;
}
