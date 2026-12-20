// Funde las gotas en un solo cuerpo, a baja resolucion, y lo amplia a la pantalla.
const SCALE = 4;

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function createLiquid(canvas) {
    const context = canvas.getContext('2d');
    let image = null;

    return {
        // balls: { x, y, r, z, color } en pixeles de pantalla.
        draw(balls, theme, width, height, rings = 1) {
            const w = Math.max(1, Math.round(width / SCALE));
            const h = Math.max(1, Math.round(height / SCALE));
            if (!image || image.width !== w || image.height !== h) {
                Object.assign(canvas, { width: w, height: h });
                image = context.createImageData(w, h);
            }
            const data = image.data;
            data.fill(0);
            const body = mix(rgb(theme.bg), [0, 0, 0], 0.75);
            // De atras hacia delante: la ultima que cubre un punto es la que se ve.
            const local = balls
                .map((b) => ({ ...b, x: b.x / SCALE, y: b.y / SCALE, r: b.r / SCALE }))
                .sort((a, b) => a.z - b.z);
            if (!local.length) return context.putImageData(image, 0, 0);
            const neck = Math.max(4, local.reduce((sum, b) => sum + b.r, 0) / local.length / 3);
            const bound = (value, limit) => Math.max(0, Math.min(limit, Math.round(value)));
            const x0 = bound(Math.min(...local.map((b) => b.x - b.r - neck)), w);
            const x1 = bound(Math.max(...local.map((b) => b.x + b.r + neck)), w);
            const y0 = bound(Math.min(...local.map((b) => b.y - b.r - neck)), h);
            const y1 = bound(Math.max(...local.map((b) => b.y + b.r + neck)), h);

            for (let y = y0; y < y1; y++) {
                for (let x = x0; x < x1; x++) {
                    let d = 1e6;
                    let nx = 0;
                    let ny = 0;
                    let front = null;
                    let inside = 0;
                    for (const b of local) {
                        const dx = x - b.x;
                        const dy = y - b.y;
                        // Descarte rapido: esta gota no llega a este punto.
                        const far = b.r + neck + Math.min(d, neck);
                        if (far > 0 && dx * dx + dy * dy > far * far) continue;
                        const length = Math.sqrt(dx * dx + dy * dy) || 1;
                        const own = length - b.r;
                        if (own < 0) {
                            front = b;
                            inside = own;
                        }
                        if (own > d + neck) continue;
                        // Union suave: une las gotas cercanas sin inflar la figura.
                        const t = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - own)) / neck));
                        d = d + (own - d) * t - neck * t * (1 - t);
                        nx += (dx / length - nx) * t;
                        ny += (dy / length - ny) * t;
                    }
                    if (d > 1) continue;
                    let color = body;
                    const facing = (nx, ny) => -(nx * 0.6 + ny * 0.8);
                    // Brillo del contorno del cuerpo.
                    const rim = Math.max(0, 1 + d / (neck * 0.9));
                    const outline = rim * rim * Math.max(0, facing(nx, ny) + 0.25);
                    // Anillo de cada segmento, para que se lea la forma de la figura.
                    let ring = 0;
                    let tint = front;
                    if (front) {
                        const edge = Math.max(0, 1 + inside / Math.max(2, front.r * 0.16));
                        const length = Math.hypot(x - front.x, y - front.y) || 1;
                        ring = edge * edge * (0.3 + Math.max(0, facing((x - front.x) / length, (y - front.y) / length)));
                    }
                    tint ??= local[local.length - 1];
                    const shine = Math.min(1, outline + ring * 0.85 * rings);
                    if (shine > 0) color = mix(body, tint.color, shine);
                    const o = (y * w + x) * 4;
                    data[o] = color[0];
                    data[o + 1] = color[1];
                    data[o + 2] = color[2];
                    data[o + 3] = Math.min(1, (1 - d) / 1.5) * 255;
                }
            }
            context.putImageData(image, 0, 0);
        },
    };
}
