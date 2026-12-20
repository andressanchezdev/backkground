import { Theme } from '../main.js';

// Función para verificar si las tarjetas están listas
function areCardsReady() {
    const topCards = document.querySelectorAll('.top1, .top2, .top3, .top4, .top5, .top6, .top7, .top8, .top9, .top10');
    const bottomCards = document.querySelectorAll('.bottom1, .bottom2, .bottom3, .bottom4, .bottom5, .bottom6, .bottom7, .bottom8, .bottom9, .bottom10');
    const baseCard = document.querySelector('.base');
    
    return topCards.length === 10 && bottomCards.length === 10 && baseCard !== null;
}

// Función para aplicar un tema específico
async function applyThemeToCards(themeName) {
    try {
        if (!areCardsReady()) {
            console.log('Las tarjetas no están listas. Esperando...');
            setTimeout(() => applyThemeToCards(themeName), 100);
            return;
        }

        const response = await fetch(new URL('../themes/themes.json', import.meta.url).href);
        const themes = await response.json();
        
        if (!themes[themeName]) {
            console.error(`Tema ${themeName} no encontrado`);
            return;
        }
        
        const theme = new Theme(themes[themeName]);
        
        // Definir variables CSS necesarias
        document.documentElement.style.setProperty('--base-size', '170px');
        document.documentElement.style.setProperty('--animation-duration', '0.3s');
        document.documentElement.style.setProperty('--layer-separation', '20px');
        document.documentElement.style.setProperty('--spiral-angle', '25deg');
        
        // Añadir soporte para filtros
        document.documentElement.style.setProperty('--filter-base', 'none');
        document.documentElement.style.setProperty('--filter-blur', '0px');
        document.documentElement.style.setProperty('--filter-hue-rotate', '0deg');

        
        // Definir colores base
        document.documentElement.style.setProperty('--gray-100', '#f8f9fa');
        document.documentElement.style.setProperty('--gray-200', '#e9ecef');
        document.documentElement.style.setProperty('--gray-300', '#dee2e6');
        document.documentElement.style.setProperty('--gray-400', '#ced4da');
        
        // Actualizar el fondo de la página
        document.body.style.backgroundColor = theme.bg || '#000000'; // Valor por defecto negro
        
        // Aplicar estilos a las tarjetas
        const topCards = document.querySelectorAll('.top1, .top2, .top3, .top4, .top5, .top6, .top7, .top8, .top9, .top10');
        topCards.forEach((card, index) => {
            const gradientKey = `top${index + 1}`;
            if (theme.colors[gradientKey]) {
                const colors = theme.colors[gradientKey];
                // Usar hasta 3 colores para gradiente más rico
                const gradientString = colors.length >= 3 
                    ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]}, ${colors[2]})`
                    : colors.length === 2
                    ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`
                    : colors[0];
                
                card.style.background = gradientString;
                card.style.backgroundSize = '400% 400%';
                card.style.animation = 'gradient 15s ease infinite';
            }
        });

        const bottomCards = document.querySelectorAll('.bottom1, .bottom2, .bottom3, .bottom4, .bottom5, .bottom6, .bottom7, .bottom8, .bottom9, .bottom10');
        bottomCards.forEach((card, index) => {
            const gradientKey = `bottom${index + 1}`;
            if (theme.colors[gradientKey]) {
                const colors = theme.colors[gradientKey];
                // Usar hasta 3 colores para gradiente más rico
                const gradientString = colors.length >= 3 
                    ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]}, ${colors[2]})`
                    : colors.length === 2
                    ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`
                    : colors[0];
                
                card.style.background = gradientString;
                card.style.backgroundSize = '400% 400%';
                card.style.animation = 'gradient 15s ease infinite';
            }
        });

        const baseCard = document.querySelector('.base');
        if (baseCard && theme.colors.base) {
            const colors = theme.colors.base;
            // Base card usa hasta 3 colores
            const gradientString = colors.length >= 3 
                ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]}, ${colors[2]})`
                : colors.length === 2
                ? `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`
                : colors[0];
            
            baseCard.style.background = gradientString;
            baseCard.style.backgroundSize = '400% 400%';
            baseCard.style.animation = 'gradient 15s ease infinite';
        }
        
        console.log(`Tema ${themeName} aplicado correctamente a las tarjetas`);
    } catch (error) {
        console.error('Error al aplicar tema a las tarjetas:', error);
    }
}

let currentAppliedTheme = null;
let themeTimeout;

// Función para actualizar el tema basado en localStorage
async function updateThemeFromStorage() {
    // Limpiar timeout anterior si existe
    if (themeTimeout) {
        clearTimeout(themeTimeout);
    }
    
    // Esperar un poco antes de aplicar el tema
    themeTimeout = setTimeout(async () => {
        const savedTheme = localStorage.getItem('currentTheme');
        if (savedTheme && savedTheme !== currentAppliedTheme) {
            currentAppliedTheme = savedTheme;
            await applyThemeToCards(savedTheme);
        }
    }, 250);
}

// Agregar listener para cambios en localStorage
window.addEventListener('storage', (event) => {
    if (event.key === 'currentTheme') {
        updateThemeFromStorage();
    }
});

// Inicializar al cargar la página
window.addEventListener('DOMContentLoaded', async () => {
    // Aplicar el tema guardado
    await updateThemeFromStorage();
});

// Escuchar mensajes del padre
window.addEventListener('message', (event) => {
    if (event.data.type === 'APPLY_THEME') {
        // Solo actualizar localStorage si el tema es diferente
        const theme = event.data.theme;
        if (theme !== currentAppliedTheme) {
            currentAppliedTheme = theme;
            localStorage.setItem('currentTheme', theme);
            applyThemeToCards(theme);
        }
    }
});

// Exportar la función para su uso externo
export { applyThemeToCards };