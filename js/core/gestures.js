// Convierte pulsar / mover / soltar en "doble clic" o "clic sostenido".
export function createGestures({ holdMs = 250, doubleMs = 500, slop = 12 } = {}) {
    let press = null;
    let lastTap = null;
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    return {
        down(point, time) {
            press = { point, time, moved: false, held: false };
        },
        // Arrastrar antes de sostener cancela el gesto.
        move(point) {
            if (press && !press.held && point && distance(point, press.point) > slop) press.moved = true;
        },
        up(time) {
            if (!press) return null;
            const tap = !press.moved && !press.held && time - press.time < holdMs;
            const double = tap && lastTap !== null && time - lastTap.time <= doubleMs
                && distance(press.point, lastTap.point) <= slop * 3;
            lastTap = tap && !double ? { point: press.point, time } : null;
            press = null;
            return double ? 'double' : null;
        },
        // Devuelve donde se esta sosteniendo, o null.
        holding(time) {
            if (press && !press.moved && time - press.time >= holdMs) press.held = true;
            return press?.held ? press.point : null;
        },
    };
}
