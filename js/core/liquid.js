// Version liquida de las figuras: cada disco es una gota en el mismo lugar 3D. Calculo puro.
const rad = (degrees) => (degrees * Math.PI) / 180;
const spin = (a, b, degrees) => {
    const c = Math.cos(rad(degrees));
    const s = Math.sin(rad(degrees));
    return [a * c - b * s, a * s + b * c];
};

// Repite las mismas rotaciones y la perspectiva que el CSS aplica a las tarjetas.
export function project(point, turn, perspective = 2000) {
    let { x, y, z } = point;
    [x, y] = spin(x, y, turn.z);
    [z, x] = spin(z, x, turn.y);
    [y, z] = spin(y, z, turn.x);
    const depth = perspective / Math.max(1, perspective - z);
    return { x: x * depth, y: y * depth, z, depth };
}

// La masa libre: una gota grande en el centro y las demas orbitando a su alrededor.
export function freeBall({ index, count, main, time, size, hold = 0, burst = 0, bass = 0, turn = 0 }) {
    if (index === main) return { x: 0, y: 0, r: size * 0.5 * (1 + bass * 0.25) };
    const angle = (index / count) * Math.PI * 2 + time * 0.25 * (index % 2 ? 1 : -1) + turn;
    const reach = 0.47 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.9 + index * 2.1));
    const distance = size * reach * (1 + hold * 0.8 + burst + bass * 0.4);
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, r: size * (0.115 + 0.08 * ((index * 0.37) % 1)) };
}

// amount: 0 = masa libre, 1 = forma exacta de la figura.
export function blend(free, shaped, amount) {
    const mix = (a, b) => a + (b - a) * amount;
    return { x: mix(free.x, shaped.x), y: mix(free.y, shaped.y), r: mix(free.r, shaped.r) };
}
