import { DEFAULTS, loadSettings, sanitize, saveSettings } from './core/config.js';
import { openChannel } from './core/channel.js';
import { loadThemes, themeLabel } from './core/themes.js';
import { createPanel } from './ui/panel.js';
import { notify } from './ui/notifications.js';

async function init() {
    const themes = await loadThemes();
    const desktop = window.desktop;
    const channel = openChannel();
    const byId = (id) => document.getElementById(id);
    const settings = loadSettings(localStorage);
    if (!themes[settings.theme]) settings.theme = DEFAULTS.theme;
    let state = { wallpaper: false, audio: false, error: '' };

    const showState = (next) => {
        state = next;
        byId('apply').textContent = state.wallpaper ? 'Quitar fondo de pantalla' : 'Aplicar como fondo de pantalla';
        byId('apply').classList.toggle('active', state.wallpaper);
        const status = byId('status');
        status.textContent = state.error || (state.wallpaper ? 'Fondo aplicado en tu escritorio' : 'Fondo sin aplicar');
        status.className = state.error ? 'error' : state.wallpaper ? 'on' : '';
        byId('audio').textContent = state.audio ? 'Dejar de reaccionar' : 'Reaccionar a la música';
        byId('audio').setAttribute('aria-pressed', String(state.audio));
        // La vista previa nunca escucha: simula la musica.
        channel.postMessage({ type: 'audio-demo', on: state.audio });
    };

    let panel;
    const update = (changes) => {
        Object.assign(settings, sanitize({ ...settings, ...changes }));
        saveSettings(localStorage, settings);
        panel.sync();
    };
    const play = (name) => channel.postMessage({ type: 'animate', name });

    panel = createPanel({
        themes,
        themeLabel,
        settings,
        onChange: (key, value) => update({ [key]: value }),
        onPlay: play,
    });
    update({});

    byId('animate').addEventListener('click', () => play());
    byId('apply').addEventListener('click', () => {
        if (desktop) desktop.setWallpaper(!state.wallpaper);
        else notify('Para ponerlo de fondo abre la app de escritorio.', 'info', 4000);
    });
    byId('audio').addEventListener('click', () => {
        if (desktop) desktop.setAudio(!state.audio);
        else showState({ ...state, audio: !state.audio });
    });
    byId('reset').addEventListener('click', () => {
        if (desktop) desktop.setAudio(false);
        else showState({ ...state, audio: false });
        update({ ...DEFAULTS });
        notify('Configuración restablecida', 'success');
    });

    byId('audioNote').textContent = desktop
        ? 'Escucha solo lo que suena en el equipo (música, videos). No usa el micrófono.'
        : 'Vista previa con música simulada: no escucha nada.';
    byId('status').textContent = 'Vista previa en el navegador';

    // La vista previa puede tardar en cargar: se le repite el estado.
    document.querySelector('iframe').addEventListener('load', () => setTimeout(() => showStatePreview(), 500));
    const showStatePreview = () => channel.postMessage({ type: 'audio-demo', on: state.audio });

    if (desktop) {
        desktop.onState(showState);
        desktop.onSelectTheme((theme) => update({ theme }));
        showState(await desktop.getState());
    }
}

init().catch((error) => {
    console.error(error);
    notify('No se pudo iniciar el panel', 'error', 10000);
});
