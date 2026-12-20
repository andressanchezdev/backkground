// Figuras, tarjetas y acabados del fondo. Calculos puros, sin DOM.
export const FIGURES = { stack: 'Gusano (actual)', spiral: 'Espiral', fan: 'Abanico', ring: 'Abanico redondo' };
export const CARDS = { disc: 'Círculo', square: 'Cuadrado suave', neon: 'Neón cuadrado', neonDisc: 'Neón círculo', liquid: 'Simbionte líquido' };
export const FINISHES = { flat: 'Liso', polished: 'Metal pulido', brushed: 'Metal cepillado', satin: 'Metal satinado', anodized: 'Anodizado' };

// Gira y desplaza cada tarjeta. "open" es cuanto se ha separado (1 = en reposo).
export function figurePose(figure, { index, count, level, layers, spread, open, spiral, size, extra = 0 }) {
    if (figure === 'fan' || figure === 'ring') {
        const ring = figure === 'ring';
        const angle = ring ? (index * 360) / count : (level / layers) * 84;
        const radius = size * (ring ? 0.45 : 0.36) * (1 + (open - 1) * 0.5);
        return { z: level * spread * 0.1 + extra, turn: angle, after: ` translateY(${-radius}px)`, scale: ring ? 0.62 : 0.75 };
    }
    const twist = figure === 'spiral' ? 15 : spiral;
    return { z: level * spread + extra, turn: level * twist, after: '', scale: 1 };
}

// Los abanicos son planos: se inclinan sin llegar a verse de canto y giran sobre su eje.
export function figureRotation(figure, { x, y }) {
    if (figure !== 'fan' && figure !== 'ring') return { x, y, z: 0 };
    const sway = (degrees) => Math.sin((degrees * Math.PI) / 180) * 35;
    return { x: sway(x), y: sway(y), z: y * 0.5 };
}

// Fondo metalico con los colores del tema, oscuro para que figura e iconos resalten.
export function background(finish, theme, shine) {
    const mix = (a, p, b) => `color-mix(in oklab, ${a} ${Math.round(p)}%, ${b})`;
    const d = mix(theme.bg, 55, '#000');
    const m = mix(theme.accent, shine * 0.55, theme.bg);
    const l = mix(theme.accent, shine, mix(theme.bg, 75, '#fff'));
    switch (finish) {
        case 'polished':
            return `linear-gradient(115deg, ${d} 0%, ${m} 22%, ${l} 31%, ${m} 40%, ${d} 56%, ${m} 74%, ${l} 82%, ${d} 100%)`;
        case 'brushed':
            return `repeating-linear-gradient(92deg, #ffffff0b 0 1px, transparent 1px 3px, #0000001f 3px 4px, transparent 4px 7px), linear-gradient(105deg, ${d}, ${m} 35%, ${l} 50%, ${m} 65%, ${d})`;
        case 'satin':
            return `radial-gradient(120% 90% at 30% 15%, ${l}, transparent 60%), linear-gradient(160deg, ${m}, ${d} 75%)`;
        case 'anodized':
            return `conic-gradient(from 210deg at 50% 120%, ${d}, ${m}, ${l}, ${m}, ${d}, ${m}, ${d})`;
        default:
            return theme.bg;
    }
}
