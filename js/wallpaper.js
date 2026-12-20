// El fondo: solo dibuja. Toda la configuracion llega del panel.
import { DEFAULTS, loadSettings, STORAGE_KEY } from './core/config.js';
import { openChannel } from './core/channel.js';
import { loadThemes } from './core/themes.js';
import { background } from './core/styles.js';
import { SystemAudio } from './audio/capture.js';
import { DemoAudio } from './audio/demo.js';
import { Stage } from './ui/stage.js';

async function init() {
    const themes = await loadThemes();
    const desktop = window.desktop;
    const preview = window !== window.parent;
    const channel = openChannel();
    const byId = (id) => document.getElementById(id);
    const read = () => {
        const next = loadSettings(localStorage);
        if (!themes[next.theme]) next.theme = DEFAULTS.theme;
        return next;
    };
    const settings = read();

    const report = (error = '') => desktop?.audioState({ active: audio.active, error });
    let stage;
    const stopped = () => {
        stage?.refresh();
        report();
    };
    // En el escritorio se escucha la salida de audio; en la vista previa se simula.
    const audio = desktop ? new SystemAudio(stopped) : new DemoAudio();
    stage = new Stage(byId('container'), byId('stack'), byId('glow'), audio, settings);

    const applyTheme = () => {
        const theme = themes[settings.theme];
        document.documentElement.style.setProperty('--bg-color', theme.bg);
        document.documentElement.style.setProperty('--accent-color', theme.accent);
        const container = byId('container');
        container.style.background = background(settings.finish, theme, settings.shine);
        container.style.setProperty('--grain', settings.grain);
        stage.paint(theme);
    };
    applyTheme();

    addEventListener('storage', (event) => {
        if (event.key !== STORAGE_KEY) return;
        const before = { ...settings };
        Object.assign(settings, read());
        if (before.theme !== settings.theme) {
            applyTheme();
            stage.animate();
        }
        else if (['finish', 'shine', 'grain'].some((key) => before[key] !== settings[key])) applyTheme();
        if (['size', 'layers', 'figure', 'card'].some((key) => before[key] !== settings[key])) stage.build();
        else stage.refresh();
    });

    // Al conectar o quitar audifonos la captura queda atada a la salida anterior.
    // Se pide al proceso principal reiniciarla: solo el puede hacerlo sin un clic.
    let deviceTimer = 0;
    navigator.mediaDevices?.addEventListener('devicechange', () => {
        clearTimeout(deviceTimer);
        // Windows manda varios avisos seguidos y tarda un poco en cambiar.
        deviceTimer = setTimeout(() => desktop?.restartAudio(), 1200);
    });

    // El proceso principal llama a esto para que no haga falta ningun clic.
    window.wallpaper = {
        async setAudio(on) {
            try {
                if (!on) audio.stop();
                else if (!audio.active) await audio.start();
                stage.refresh();
                report();
            } catch (error) {
                console.error(error);
                report('No se pudo leer el audio del equipo');
            }
        },
    };

    channel.addEventListener('message', ({ data }) => {
        if (data.type === 'animate') stage.animate(data.name);
        if (data.type === 'audio-demo' && preview) window.wallpaper.setAudio(data.on);
    });
    // En la vista previa el cursor llega por el navegador; en el escritorio, del proceso principal.
    if (desktop) {
        desktop.onCursor((point) => stage.setCursor(point));
        desktop.onMouse(({ down, x, y }) => (down ? stage.press({ x, y }) : stage.release()));
    } else {
        addEventListener('pointermove', (e) => stage.setCursor({ x: e.clientX, y: e.clientY }));
        document.documentElement.addEventListener('pointerleave', () => stage.setCursor(null));
    }
    desktop?.onSetPaused((paused) => stage.setPaused(paused));
    desktop?.wallpaperReady();
}

init().catch((error) => console.error(error));
