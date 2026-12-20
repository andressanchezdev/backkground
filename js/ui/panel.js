// Construye los controles del panel; no sabe de escritorio ni de guardado.
import { LIMITS } from '../core/config.js';
import { ANIMATIONS } from '../core/animations.js';
import { FIGURES, CARDS, FINISHES } from '../core/styles.js';

const SLIDERS = {
    style: [['shine', 'Brillo del metal', 5], ['grain', 'Granulado', 0.05], ['shape', 'Forma del simbionte (0 = masa libre)', 0.05]],
    moves: [['autoEvery', 'Animar cada (segundos, 0 = nunca)', 5]],
    shape: [
        ['speed', 'Velocidad de giro', 0.1],
        ['size', 'Tamaño', 5],
        ['separation', 'Separación', 1],
        ['spiral', 'Espiral', 1],
        ['layers', 'Discos por lado', 1],
        ['cursor', 'Imán del cursor', 0.1],
        ['fps', 'Cuadros por segundo', 5],
    ],
    music: [['sensitivity', 'Sensibilidad', 0.1]],
};

const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

export function createPanel({ themes, themeLabel, settings, onChange, onPlay }) {
    const byId = (id) => document.getElementById(id);

    const tabs = [...document.querySelectorAll('[role="tab"]')];
    for (const tab of tabs) {
        tab.addEventListener('click', () => {
            for (const other of tabs) other.setAttribute('aria-selected', String(other === tab));
            for (const panel of document.querySelectorAll('[data-panel]')) {
                panel.hidden = panel.dataset.panel !== tab.dataset.tab;
            }
        });
    }

    const themeButtons = Object.entries(themes).map(([name, theme]) => {
        const button = make('button', { type: 'button', value: name });
        const swatch = make('i');
        const colors = ['bg', 'top1', 'top3', 'top5'].map((key) => theme[key] ?? theme.colors?.[key]?.[0] ?? theme.accent);
        swatch.style.background = `linear-gradient(120deg, ${colors.join(', ')})`;
        button.append(swatch, themeLabel(name));
        button.addEventListener('click', () => onChange('theme', name));
        byId('themes').append(button);
        return button;
    });

    const checks = Object.entries(ANIMATIONS).map(([name, { label }]) => {
        const item = make('li');
        const text = make('label');
        const check = make('input', { type: 'checkbox', name });
        const play = make('button', { type: 'button', textContent: 'Ver' });
        play.setAttribute('aria-label', `Ver ${label}`);
        check.addEventListener('change', () => onChange('animations', checks.filter((c) => c.checked).map((c) => c.name)));
        play.addEventListener('click', () => onPlay(name));
        text.append(check, label);
        item.append(text, play);
        byId('animations').append(item);
        return check;
    });

    const sliders = Object.entries(SLIDERS).flatMap(([group, rows]) => rows.map(([key, label, step]) => {
        const row = make('label');
        const output = make('output');
        const input = make('input');
        [input.min, input.max] = LIMITS[key];
        Object.assign(input, { type: 'range', step, name: key });
        input.addEventListener('input', () => onChange(key, Number(input.value)));
        row.append(label, output, input);
        document.querySelector(`[data-sliders="${group}"]`).append(row);
        return { key, input, output };
    }));

    const options = { figure: FIGURES, card: CARDS, finish: FINISHES };
    const selects = [...document.querySelectorAll('[data-style]')].map((select) => {
        const key = select.dataset.style;
        for (const [value, label] of Object.entries(options[key])) select.add(new Option(label, value));
        select.addEventListener('change', () => onChange(key, select.value));
        return { key, select };
    });

    byId('beat').addEventListener('change', (e) => onChange('beat', e.target.checked));

    return {
        sync() {
            byId('themeName').textContent = themeLabel(settings.theme);
            byId('themeDescription').textContent = themes[settings.theme].description ?? '';
            byId('beat').checked = settings.beat;
            for (const { key, select } of selects) select.value = settings[key];
            for (const button of themeButtons) button.setAttribute('aria-pressed', String(button.value === settings.theme));
            for (const check of checks) check.checked = settings.animations.includes(check.name);
            for (const { key, input, output } of sliders) {
                input.value = settings[key];
                output.textContent = input.value;
            }
        },
    };
}
