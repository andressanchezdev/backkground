// Reglas puras de lo automatico: golpes de ritmo y cercania del cursor.

// Un golpe es un grave que sobresale claramente del promedio reciente.
export function createBeatDetector() {
    let average = 0;
    let armed = true;
    return (bass) => {
        const beat = armed && bass > 0.25 && bass > average * 1.3;
        if (beat) armed = false;
        else if (bass < average) armed = true;
        average = average * 0.95 + bass * 0.05;
        return beat;
    };
}

// 0 = lejos, 1 = encima. center y cursor en pixeles; size = diametro del disco central.
export function proximity(cursor, center, size) {
    if (!cursor) return 0;
    const distance = Math.hypot(cursor.x - center.x, cursor.y - center.y);
    return Math.min(1, Math.max(0, 1 - (distance - size / 2) / (size * 1.2)));
}

// Iman: hacia donde y cuanto (en pixeles) se estira la pila.
export function pull(cursor, center, size, strength = 1) {
    const near = proximity(cursor, center, size);
    if (!near) return { x: 0, y: 0 };
    const dx = cursor.x - center.x;
    const dy = cursor.y - center.y;
    // Encima del centro no tira hacia ningun lado, asi no da saltos.
    const reach = (size * 0.14 * near * strength) / Math.max(Math.hypot(dx, dy), size / 2);
    return { x: dx * reach, y: dy * reach };
}
