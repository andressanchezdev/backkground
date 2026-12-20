export const SILENCE = Object.freeze({ intensity: 0, bass: 0, mid: 0, high: 0 });

// data: espectro 0-255. Todo lo que sale esta entre 0 y 1.
export function levelsFrom(data, sensitivity = 1) {
    const average = (start, end) => {
        let sum = 0;
        const last = Math.min(end, data.length);
        for (let i = start; i < last; i++) sum += data[i];
        return last > start ? Math.min(1, (sum / (last - start) / 255) * sensitivity) : 0;
    };
    return {
        intensity: average(0, 200),
        bass: average(0, 10),
        mid: average(10, 100),
        high: average(100, 200),
    };
}
