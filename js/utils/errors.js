/**
 * Tipos de errores para el manejo de animaciones de tema
 */
export const errorTypes = {
    VALIDATION: 'VALIDATION',
    INITIALIZATION: 'INITIALIZATION',
    ANIMATION: 'ANIMATION',
    STATE: 'STATE'
};

/**
 * Clase base para errores de animación de tema
 */
export class ThemeAnimationError extends Error {
    constructor(message, type = errorTypes.ANIMATION) {
        super(message);
        this.name = 'ThemeAnimationError';
        this.type = type;
    }
}

/**
 * Tipos de estados de animación
 */
export const animationState = {
    IDLE: 'IDLE',
    INITIALIZING: 'INITIALIZING',
    ANIMATING: 'ANIMATING',
    CLEANUP: 'CLEANUP'
};

/**
 * Función de logging centralizada
 * @param {string} message - Mensaje a mostrar
 * @param {string} level - Nivel de log (info, warn, error)
 * @param {string} [context='ThemeAnimation'] - Contexto del log
 */
export const logger = {
    log: (message, level = 'info', context = 'ThemeAnimation') => {
        const timestamp = new Date().toISOString();
        console[level](`[${timestamp}] [${context}] ${message}`);
    }
};
