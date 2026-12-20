// Importaciones necesarias
import { applyThemeToCards } from './cards/cards.js';
import CardAnimations from './cards/animations/doubleclick.js';

/**
 * Sistema de Audio Reactivo para Cards
 * Captura audio del sistema (música, videos) y hace que las cards reaccionen al ritmo
 */
class AudioReactiveSystem {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.isActive = false;
        this.isCapturing = false;
        this.mediaStream = null;
        
        // Configuración de análisis
        this.fftSize = 1024;
        this.sampleRate = 44100;
        this.smoothingTimeConstant = 0.8;
        
        // Detección de beats
        this.beatThreshold = 120;
        this.lastBeatTime = 0;
        this.beatCooldown = 300; // ms
        
        // Rangos de frecuencia
        this.bassRange = { start: 0, end: 10 };      // Frecuencias bajas (bass)
        this.midRange = { start: 10, end: 100 };     // Frecuencias medias
        this.highRange = { start: 100, end: 200 };   // Frecuencias altas
        
        // Callbacks para las reacciones
        this.onBeatDetected = null;
        this.onIntensityChange = null;
        this.onFrequencyChange = null;
        
        // Estado de intensidad anterior
        this.previousIntensity = 0;
        this.previousBass = 0;
        
        log('Sistema de Audio Reactivo inicializado (Captura de Sistema)', 'info', 'AudioReactive');
    }
    
    /**
     * Inicia la captura de audio del sistema (música, videos, etc.)
     * No captura micrófono, solo audio que suena en el escritorio
     */
    async startCapture() {
        try {
            if (this.isCapturing) {
                log('El audio ya está siendo capturado', 'warn', 'AudioReactive');
                return true;
            }
            
            log('Intentando capturar audio del sistema...', 'log', 'AudioReactive');
            
            // Intentar con getDisplayMedia primero
            let stream = null;
            
            try {
                // Intento 1: getDisplayMedia con audio
                log('Intento 1: getDisplayMedia() con audio', 'log', 'AudioReactive');
                stream = await navigator.mediaDevices.getDisplayMedia({ 
                    audio: true,
                    video: false
                });
                log('✓ getDisplayMedia() exitoso', 'log', 'AudioReactive');
            } catch (displayMediaError) {
                log(`getDisplayMedia falló: ${displayMediaError.message}. Intentando fallback...`, 'warn', 'AudioReactive');
                
                // Intento 2: getUserMedia con audio del sistema (stereo mix)
                try {
                    log('Intento 2: getUserMedia() con dispositivo de audio del sistema', 'log', 'AudioReactive');
                    stream = await navigator.mediaDevices.getUserMedia({ 
                        audio: {
                            echoCancellation: false,
                            noiseSuppression: false,
                            autoGainControl: false,
                            latency: 0
                        } 
                    });
                    log('✓ getUserMedia() exitoso', 'log', 'AudioReactive');
                } catch (userMediaError) {
                    log(`getUserMedia falló: ${userMediaError.message}`, 'error', 'AudioReactive');
                    throw new Error('No se pudo acceder a ninguna fuente de audio');
                }
            }
            
            // Crear contexto de audio
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Asegurar que el contexto esté en estado "running"
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
                log('AudioContext reanudado', 'log', 'AudioReactive');
            }
            
            this.analyser = this.audioContext.createAnalyser();
            
            // Configurar el analizador
            this.analyser.fftSize = this.fftSize;
            this.analyser.smoothingTimeConstant = this.smoothingTimeConstant;
            
            // Conectar el stream de audio
            const source = this.audioContext.createMediaStreamSource(stream);
            source.connect(this.analyser);
            
            // Preparar array para datos de frecuencia
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            
            this.isCapturing = true;
            this.isActive = true;
            
            // Almacenar el stream para poder detenerlo después
            this.mediaStream = stream;
            
            log(`✓ Audio capturado exitosamente. FFTSize: ${this.fftSize}, Bins: ${this.analyser.frequencyBinCount}`, 'log', 'AudioReactive');
            
            // Escuchar cuando el usuario detenga la captura
            stream.getTracks().forEach(track => {
                track.onended = () => {
                    log('Track de audio terminado por usuario', 'log', 'AudioReactive');
                    this.stopCapture();
                };
            });
            
            // Iniciar el bucle de análisis
            this.startAnalysisLoop();
            
            showNotification({
                type: 'success',
                message: '🎵 Audio del sistema capturado\n\nToca música o reproduce un video en el navegador. Las cards reaccionarán al audio.\n\n💡 Abre DevTools (F12) > Consola para ver el debugging',
                duration: 5000
            });
            
            return true;
            
        } catch (error) {
            log(`Error al capturar audio: ${error.message}`, 'error', 'AudioReactive');
            
            const errorMessage = error.name === 'NotAllowedError' 
                ? 'Cancelaste la selección de audio'
                : `Error: ${error.message}`;
            
            showNotification({
                type: 'error',
                message: `❌ ${errorMessage}. Intenta nuevamente.`,
                duration: 4000
            });
            
            this.isCapturing = false;
            return false;
        }
    }
    
    /**
     * Detiene la captura de audio del sistema
     */
    stopCapture() {
        try {
            // Limpiar vibraciones de las cards
            const cards = document.querySelectorAll('.card');
            cards.forEach(card => {
                card.style.transform = '';
                card.style.filter = '';
            });
            
            // Detener todos los tracks del stream
            if (this.mediaStream) {
                this.mediaStream.getTracks().forEach(track => {
                    track.stop();
                });
                this.mediaStream = null;
            }
            
            if (this.audioContext && this.audioContext.state !== 'closed') {
                this.audioContext.close();
            }
            
            this.isCapturing = false;
            this.isActive = false;
            this.audioContext = null;
            this.analyser = null;
            this.dataArray = null;
            
            log('Captura de audio del sistema detenida', 'log', 'AudioReactive');
            
            showNotification({
                type: 'info',
                message: '⏸️ Audio desactivado - Las cards vuelven al modo normal',
                duration: 2000
            });
            
        } catch (error) {
            log(`Error al detener captura: ${error.message}`, 'error', 'AudioReactive');
        }
    }
    
    /**
     * Verifica si hay audio siendo capturado
     */
    hasAudioInput() {
        if (!this.isActive || !this.analyser || !this.dataArray) return false;
        
        const data = this.getFrequencyData();
        if (!data) return false;
        
        // Calcular RMS (root mean square) para detectar si hay audio
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
            sum += data[i] * data[i];
        }
        const rms = Math.sqrt(sum / data.length);
        
        return rms > 5; // Si RMS es mayor a 5, hay audio
    }
    
    /**
     * Obtiene los datos de frecuencia actuales
     */
    getFrequencyData() {
        if (!this.isActive || !this.analyser || !this.dataArray) return null;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        return this.dataArray;
    }
    
    /**
     * Calcula la intensidad promedio en un rango de frecuencias
     */
    getFrequencyRange(data, start, end) {
        const range = data.slice(start, end);
        return range.reduce((sum, value) => sum + value, 0) / range.length;
    }
    
    /**
     * Detecta beats en tiempo real
     */
    detectBeat(data) {
        const now = Date.now();
        
        // Evitar detección muy frecuente
        if (now - this.lastBeatTime < this.beatCooldown) {
            return false;
        }
        
        // Analizar frecuencias bajas para detectar el kick/bass
        const bassLevel = this.getFrequencyRange(data, this.bassRange.start, this.bassRange.end);
        
        // Detectar incremento súbito en bass
        const beatDetected = bassLevel > this.beatThreshold && 
                           (bassLevel - this.previousBass) > 30;
        
        if (beatDetected) {
            this.lastBeatTime = now;
            this.previousBass = bassLevel;
            return true;
        }
        
        // Actualizar bass anterior gradualmente
        this.previousBass = this.previousBass * 0.95 + bassLevel * 0.05;
        return false;
    }
    
    /**
     * Calcula la intensidad general del audio
     */
    calculateIntensity(data) {
        const totalIntensity = data.reduce((sum, value) => sum + value, 0) / data.length;
        
        // Suavizar la intensidad
        const smoothedIntensity = this.previousIntensity * 0.7 + totalIntensity * 0.3;
        this.previousIntensity = smoothedIntensity;
        
        return {
            raw: totalIntensity,
            smoothed: smoothedIntensity,
            normalized: Math.min(smoothedIntensity / 128, 1) // Normalizar a 0-1
        };
    }
    
    /**
     * Analiza las diferentes bandas de frecuencia
     */
    analyzeFrequencies(data) {
        return {
            bass: this.getFrequencyRange(data, this.bassRange.start, this.bassRange.end),
            mid: this.getFrequencyRange(data, this.midRange.start, this.midRange.end),
            high: this.getFrequencyRange(data, this.highRange.start, this.highRange.end)
        };
    }
    
    /**
     * Bucle principal de análisis de audio
     */
    startAnalysisLoop() {
        let frameCount = 0;
        let audioDetectedFrames = 0;
        const debugInterval = 60; // Mostrar debug cada 60 frames (aproximadamente 1 segundo)
        
        const analyze = () => {
            if (!this.isActive) return;
            
            const data = this.getFrequencyData();
            if (!data) {
                requestAnimationFrame(analyze);
                return;
            }
            
            frameCount++;
            
            // Verificar si hay audio siendo capturado
            if (this.hasAudioInput()) {
                audioDetectedFrames++;
            }
            
            // Debug: mostrar información cada intervalo
            if (frameCount % debugInterval === 0) {
                const audioPercentage = (audioDetectedFrames / debugInterval * 100).toFixed(1);
                log(`Audio analysis: ${audioPercentage}% frames con audio detectado`, 'log', 'AudioReactive');
                audioDetectedFrames = 0;
            }
            
            // Detectar beat
            const beatDetected = this.detectBeat(data);
            if (beatDetected && this.onBeatDetected) {
                log('Beat detectado', 'log', 'AudioReactive');
                this.onBeatDetected();
            }
            
            // Calcular intensidad
            const intensity = this.calculateIntensity(data);
            if (this.onIntensityChange) {
                this.onIntensityChange(intensity);
            }
            
            // Analizar frecuencias
            const frequencies = this.analyzeFrequencies(data);
            if (this.onFrequencyChange) {
                this.onFrequencyChange(frequencies);
            }
            
            // Continuar el bucle
            requestAnimationFrame(analyze);
        };
        
        analyze();
    }
    
    /**
     * Configura los callbacks para las reacciones
     */
    setCallbacks({ onBeat, onIntensity, onFrequency }) {
        this.onBeatDetected = onBeat;
        this.onIntensityChange = onIntensity;
        this.onFrequencyChange = onFrequency;
    }
    
    /**
     * Ajusta la sensibilidad de detección de beats
     */
    setBeatSensitivity(threshold) {
        this.beatThreshold = Math.max(50, Math.min(200, threshold));
        log(`Sensibilidad de beats ajustada a: ${this.beatThreshold}`, 'log', 'AudioReactive');
    }
}

// Instancia global del sistema de audio reactivo
let audioSystem = null;

/**
 * Inicializa el sistema de audio reactivo
 */
function initAudioReactive() {
    if (audioSystem) {
        log('Sistema de audio ya inicializado', 'warn', 'AudioReactive');
        return audioSystem;
    }
    
    audioSystem = new AudioReactiveSystem();
    
    // Configurar callbacks para reacciones de las cards
    audioSystem.setCallbacks({
        onBeat: () => {
            // Beat detectado pero NO disparamos animaciones
            // Las cards reaccionan continuo a través de onIntensity
            log('🎵 Beat detectado', 'log', 'AudioReactive');
        },
        
        onIntensity: (intensity) => {
            // Aplicar vibración a las cards basado en la intensidad
            applyAudioVibration(intensity);
            
            // Guardar también la intensidad
            if (window.audioIntensity !== undefined) {
                window.audioIntensity = intensity.normalized;
            }
        },
        
        onFrequency: (frequencies) => {
            // Guardar datos de frecuencia para uso en animaciones
            if (window.audioFrequencies !== undefined) {
                window.audioFrequencies = frequencies;
            }
        }
    });
    
    return audioSystem;
}

/**
 * Aplica vibraciones a las cards basado en la intensidad de audio
 * Crea el efecto de que las cards reaccionan a la música
 * @param {Object} intensity - Objeto con raw, smoothed, normalized
 */
function applyAudioVibration(intensity) {
    try {
        const cards = document.querySelectorAll('.card');
        if (cards.length === 0) return;
        
        // Usar intensidad normalizada (0-1)
        const vibrationAmount = intensity.normalized;
        
        // Si no hay audio, resetear a estado normal
        if (vibrationAmount < 0.05) {
            cards.forEach(card => {
                card.style.transform = '';
                card.style.filter = '';
            });
            return;
        }
        
        // Generar números pseudo-aleatorios basados en el tiempo
        // para crear efecto de vibración natural
        const time = Date.now() * 0.001;
        const randomVibration1 = Math.sin(time * 12) * vibrationAmount;
        const randomVibration2 = Math.cos(time * 15) * vibrationAmount;
        
        // Escala suave basada en intensidad (pequeño efecto pulsante)
        const scale = 1 + vibrationAmount * 0.08; // Escala entre 1.0 y 1.08
        
        // Rotaciones pequeñas para efecto de vibración 3D
        const rotateZ = randomVibration1 * 1.5; // Rotación en Z (más visible)
        const rotateX = Math.sin(time * 8) * vibrationAmount * 2; // Rotación en X
        const rotateY = Math.cos(time * 10) * vibrationAmount * 1.5; // Rotación en Y
        
        // Desplazamiento pequeño para vibración física
        const translateX = randomVibration2 * 2;
        const translateY = randomVibration1 * 2;
        
        // Glow/brillo basado en intensidad y frecuencias
        const glowAmount = vibrationAmount * 20;
        const glowColor = `rgba(138, 43, 226, ${vibrationAmount * 0.6})`; // Púrpura con transparencia
        
        // Aplicar transformación a todas las cards
        cards.forEach(card => {
            // Usar CSS transform para mejor rendimiento
            // Mantener la posición base pero agregar vibración
            card.style.transform = `
                translate(calc(-50% + ${translateX}px), calc(-50% + ${translateY}px))
                scale(${scale})
                rotateX(${rotateX}deg)
                rotateY(${rotateY}deg)
                rotateZ(${rotateZ}deg)
            `;
            
            // Agregar glow basado en intensidad
            card.style.filter = `drop-shadow(0 0 ${glowAmount}px ${glowColor})`;
        });
        
    } catch (error) {
        log(`Error en applyAudioVibration: ${error.message}`, 'error', 'AudioReactive');
    }
}
}

/**
 * Activa/desactiva el modo de audio reactivo
 */
async function toggleAudioReactive() {
    if (!audioSystem) {
        audioSystem = initAudioReactive();
    }
    
    if (audioSystem.isActive) {
        audioSystem.stopCapture();
        
        // Resetear variables globales
        window.audioIntensity = 0;
        window.audioFrequencies = { bass: 0, mid: 0, high: 0 };
        
        return false;
    } else {
        const success = await audioSystem.startCapture();
        
        if (success) {
            // Inicializar variables globales
            window.audioIntensity = 0;
            window.audioFrequencies = { bass: 0, mid: 0, high: 0 };
        }
        
        return success;
    }
}

/**
 * Agrega el botón de audio reactivo a la interfaz
 */
function addAudioReactiveButton() {
    // Buscar un contenedor existente para agregar el botón
    const nav = document.querySelector('.app-nav');
    
    if (!nav) return;
    
    // Verificar si el botón ya existe
    if (document.getElementById('toggleAudioReactive')) return;
    
    // Crear el botón
    const audioButton = document.createElement('button');
    audioButton.id = 'toggleAudioReactive';
    audioButton.innerHTML = '🎵 Audio Reactivo';
    audioButton.className = 'btn-secondary';
    audioButton.style.cssText = `
        background: linear-gradient(135deg, #FF6B6B, #4ECDC4);
        color: white;
        border: none;
        padding: 10px 16px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        margin-left: 8px;
        transition: all 0.3s ease;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    `;
    
    // Efectos hover
    audioButton.addEventListener('mouseenter', () => {
        audioButton.style.transform = 'translateY(-1px)';
        audioButton.style.boxShadow = '0 4px 12px rgba(0,0,0,0.25)';
    });
    
    audioButton.addEventListener('mouseleave', () => {
        audioButton.style.transform = 'translateY(0)';
        audioButton.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
    });
    
    // Funcionalidad del botón
    audioButton.addEventListener('click', async () => {
        const isActive = await toggleAudioReactive();
        
        if (isActive) {
            audioButton.innerHTML = '🔊 Audio Activo';
            audioButton.style.background = 'linear-gradient(135deg, #4CAF50, #45a049)';
        } else {
            audioButton.innerHTML = '🎵 Audio Reactivo';
            audioButton.style.background = 'linear-gradient(135deg, #FF6B6B, #4ECDC4)';
        }
    });
    
    // Agregar el botón al nav
    nav.appendChild(audioButton);
}

/**
 * Función de logging centralizada
 * @param {string} message - Mensaje a mostrar
 * @param {string} [type='log'] - Tipo de log (log, error, warn)
 * @param {string} [context='App'] - Contexto del log
 */
const log = (message, type = 'log', context = 'App') => {
    if (type === 'error') {
        console.error(`[${context}] ${message}`);
    } else if (type === 'warn') {
        console.warn(`[${context}] ${message}`);
    } else {
        console.log(`[${context}] ${message}`);
    }
};

/**
 * Sistema de notificaciones mejorado
 * Maneja notificaciones visuales con colores según el tipo
 * @param {Object} options - Opciones de la notificación
 * @param {string} [options.type='info'] - Tipo de notificación (success, error, warning, info)
 * @param {string} options.message - Mensaje a mostrar
 * @param {number} [options.duration=3000] - Duración en milisegundos
 * @param {string} [options.position='top-right'] - Posición (top-right, top-left, bottom-right, bottom-left)
 * @returns {Object} Métodos para controlar la notificación
 */
function showNotification({
    type = 'info',
    message = '',
    duration = 3000,
    position = 'top-right'
} = {}) {
    // Validación de parámetros
    if (!message) {
        console.warn('Se intentó mostrar una notificación sin mensaje');
        return { close: () => {} };
    }

    // Tipos de notificación soportados
    const validTypes = ['success', 'error', 'warning', 'info'];
    if (!validTypes.includes(type)) {
        console.warn(`Tipo de notificación no válido: ${type}. Usando 'info' por defecto`);
        type = 'info';
    }

    // Crear contenedor de notificaciones si no existe
    let container = document.getElementById('notification-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-container';
        container.style.cssText = `
            position: fixed;
            z-index: 10000;
            max-width: 300px;
            ${position.includes('top') ? 'top: 20px;' : 'bottom: 20px;'}
            ${position.includes('right') ? 'right: 20px;' : 'left: 20px;'}
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;
        document.body.appendChild(container);
    }

    // Crear elemento de notificación
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    // Estilos base
    notification.style.cssText = `
        position: relative;
        padding: 12px 20px;
        border-radius: 6px;
        color: white;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        opacity: 0;
        transform: translateY(20px);
        transition: opacity 0.3s, transform 0.3s;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        line-height: 1.5;
        max-width: 100%;
        word-break: break-word;
    `;

    // Estilos según el tipo
    const typeStyles = {
        success: 'background: linear-gradient(135deg, #4CAF50, #45a049);',
        error: 'background: linear-gradient(135deg, #f44336, #d32f2f);',
        warning: 'background: linear-gradient(135deg, #ff9800, #f57c00);',
        info: 'background: linear-gradient(135deg, #2196F3, #1976D2);'
    };
    notification.style.cssText += typeStyles[type] || typeStyles.info;

    // Agregar mensaje
    notification.textContent = message;

    // Botón de cierre
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '&times;';
    closeButton.style.cssText = `
        position: absolute;
        top: 4px;
        right: 4px;
        background: transparent;
        border: none;
        color: white;
        font-size: 16px;
        cursor: pointer;
        padding: 0 6px;
        border-radius: 50%;
        line-height: 1;
    `;
    closeButton.onmouseover = () => closeButton.style.background = 'rgba(255,255,255,0.2)';
    closeButton.onmouseout = () => closeButton.style.background = 'transparent';
    
    notification.appendChild(closeButton);
    container.appendChild(notification);

    // Mostrar con animación
    setTimeout(() => {
        notification.style.opacity = '1';
        notification.style.transform = 'translateY(0)';
    }, 10);

    // Función para cerrar la notificación
    const closeNotification = () => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateY(-20px)';
        setTimeout(() => {
            notification.remove();
            // Eliminar contenedor si no hay más notificaciones
            if (container && container.children.length === 0) {
                container.remove();
            }
        }, 300);
    };

    // Configurar cierre automático si la duración es mayor a 0
    let timeoutId;
    if (duration > 0) {
        timeoutId = setTimeout(closeNotification, duration);
    }

    // Configurar cierre manual
    closeButton.onclick = closeNotification;
    notification.onclick = (e) => {
        if (e.target === notification) {
            closeNotification();
        }
    };

    // Retornar métodos para controlar la notificación
    return {
        close: () => {
            if (timeoutId) clearTimeout(timeoutId);
            closeNotification();
        },
        update: (newOptions) => {
            if (newOptions.message) notification.textContent = newOptions.message;
            if (newOptions.type && validTypes.includes(newOptions.type)) {
                notification.className = `notification ${newOptions.type}`;
                notification.style.cssText += typeStyles[newOptions.type] || typeStyles.info;
            }
            if (newOptions.duration) {
                if (timeoutId) clearTimeout(timeoutId);
                timeoutId = setTimeout(closeNotification, newOptions.duration);
            }
        }
    };
}

/**
 * Clase Theme para manejar la información de los temas
 * Proporciona métodos para obtener colores y gradientes
 */
class Theme {
    constructor(themeData) {
        // Colores base del tema
        this.bg = themeData.bg || '#ffffff';      // Color de fondo
        this.accent = themeData.accent || '#000000'; // Color de acento
        this.text = themeData.text || '#000000';  // Color de texto
        this.colors = themeData.colors || {};     // Colores adicionales
    }

    // Método para obtener el color base del tema
    getBaseColor() {
        return this.colors.base || this.bg;
    }

    // Método para obtener un gradiente específico
    getGradient(type, index) {
        const key = `${type}${index}`;
        return this.colors[key] || [this.bg, this.accent];
    }
}

/**
 * Función para guardar el tema actual en localStorage
 * Se llama cada vez que se aplica un nuevo tema
 */
const saveCurrentTheme = (themeName) => {
    localStorage.setItem('currentTheme', themeName);
    log(`Tema guardado: ${themeName}`, 'log', 'ThemeManager');
};

/**
 * Función para obtener el tema guardado de localStorage
 */
const getSavedTheme = () => {
    const savedTheme = localStorage.getItem('currentTheme');
    log(`Tema guardado: ${savedTheme}`, 'log', 'ThemeManager');
    return savedTheme;
};

/**
 * Función para verificar el estado actual del tema
 * Útil para depuración y ver qué tema está activo
 */
const checkThemeStatus = () => {
    const currentTheme = getSavedTheme();
    console.log('Estado actual del tema:');
    console.log('Tema guardado:', currentTheme);
    console.log('Tema actual en localStorage:', localStorage.getItem('currentTheme'));
};

// Sistema de animaciones disponibles
const animationOptions = {
    'PERSPECTIVE_WAVE': 'Onda con Perspectiva',
    'SPIRAL_ROTATION': 'Rotación Espiral',
    'CONCAVE_CONVEX': 'Expansión Cóncava/Convexa'
};

/**
 * Función para cargar los temas en el select de la UI
 * Incluye manejo de errores y verificación de página
 */
async function loadThemes() {
    try {
        // Verificar si estamos en la página de cards
        if (window.location.pathname.includes('cards.html')) {
            return;
        }

        // Obtener temas desde el archivo JSON
        const response = await fetch(new URL('../js/themes/themes.json', import.meta.url).href);
        const themes = await response.json();
        
        // Obtener y configurar el select de temas
        const themeSelect = document.getElementById('themeSelector');
        if (themeSelect) {
            themeSelect.innerHTML = '';
            
            // Agregar opción por defecto
            const defaultOption = document.createElement('option');
            defaultOption.value = 'default';
            defaultOption.textContent = 'Default';
            themeSelect.appendChild(defaultOption);
            
            // Agregar opciones de temas
            Object.keys(themes).forEach(themeName => {
                if (themeName !== 'default') {
                    const option = document.createElement('option');
                    option.value = themeName;
                    option.textContent = themeName.replace(/([A-Z])/g, ' $1').trim();
                    themeSelect.appendChild(option);
                }
            });
            
            themeSelect.value = 'default';
        } else {
            console.log('No se encontró el select de temas. Continuando sin UI de selección.');
        }
    } catch (error) {
        console.error('Error al cargar temas:', error);
    }
}

/**
 * Función principal para aplicar un tema
 * Maneja la aplicación del tema seleccionado
 */
async function applyTheme(themeName) {
    try {
        // Eliminamos la llamada a animateThemeTransition() ya que no existe
        const response = await fetch(new URL('../js/themes/themes.json', import.meta.url).href);
        const themes = await response.json();
        
        if (!themes[themeName]) {
            log(`Tema no encontrado: ${themeName}`, 'error', 'ThemeManager');
            return;
        }
        
        const theme = new Theme(themes[themeName]);
        log(`Aplicando tema: ${themeName}`, 'log', 'ThemeManager');
        
        // Aplicar estilos al documento
        document.documentElement.style.setProperty('--bg-color', theme.bg);
        document.documentElement.style.setProperty('--accent-color', theme.accent);
        document.documentElement.style.setProperty('--text-color', theme.text);
        
        // Primero buscamos y guardamos las tarjetas
        const cardContainer = document.querySelector('.card-container');
        if (!cardContainer) {
            logger.log('No se encontró el card-container', 'warn');
            return;
        }

        const cardStack = cardContainer.querySelector('.card-stack');
        if (!cardStack) {
            logger.log('No se encontró el card-stack', 'warn');
            return;
        }

        // Guardar las tarjetas en una variable para usarlas después
        const cardElements = Array.from(cardStack.querySelectorAll('.card'));
        logger.log(`Encontradas ${cardElements.length} tarjetas al inicio`, 'info');

        // Actualizar tema guardado y cards
        saveCurrentTheme(themeName);
        await applyThemeToCards(themeName);

        // Limpiar clases dinámicas usando las tarjetas guardadas
        cardElements.forEach(card => {
            ['active', 'hover', 'selected'].forEach(cls => {
                if (card.classList.contains(cls)) {
                    card.classList.remove(cls);
                }
            });
        });

        // Iniciar animación usando las tarjetas guardadas
        if (cardElements.length > 0) {
            await startThemeAnimation(cardElements);
        } else {
            logger.log('No se encontraron elementos .card', 'warn');
        }
    } catch (error) {
        log('Error al aplicar tema', 'error', 'ThemeManager');
        console.error('Error en applyTheme:', error);
    }
}

import { errorTypes, ThemeAnimationError, animationState, logger } from './utils/errors.js';

/**
 * Valida si las condiciones para iniciar una animación están correctas
 * @param {HTMLElement[]} cards - Tarjetas a animar
 * @returns {Promise<boolean>} true si está listo para animar, false en caso contrario
 * @throws {ThemeAnimationError} Si hay errores de validación o inicialización
 */
async function canStartThemeAnimation(cards) {
    try {
        // Validación de parámetros
        if (!Array.isArray(cards)) {
            throw new ThemeAnimationError('El parámetro cards debe ser un array', errorTypes.VALIDATION);
        }
        if (cards.length === 0) {
            throw new ThemeAnimationError('No se encontraron elementos .card', errorTypes.VALIDATION);
        }

        // Verificar si las animaciones están disponibles
        const { default: DoubleClickAnimations } = await import('./cards/animations/doubleclick.js');
        if (!DoubleClickAnimations) {
            throw new ThemeAnimationError('Sistema de animaciones no disponible', errorTypes.INITIALIZATION);
        }

        // Verificar estado del sistema
        if (window.doubleClickAnimations) {
            const currentState = window.doubleClickAnimations.state;
            if (currentState !== animationState.IDLE && currentState !== animationState.CLEANUP) {
                throw new ThemeAnimationError('Animación en curso, no se iniciará una nueva', errorTypes.STATE);
            }
        }

        logger.log('Validación de animación exitosa', 'info');
        return true;
    } catch (error) {
        if (error instanceof ThemeAnimationError) {
            logger.log(error.message, 'error', error.type);
        } else {
            logger.log('Error inesperado en validación', 'error');
        }
        throw error;
    }
}

/**
 * Inicia una animación aleatoria cuando se cambia el tema
 * @param {HTMLElement[]} cards - Tarjetas a animar
 * @returns {Promise} Promesa que se resuelve cuando la animación termina
 * @throws {ThemeAnimationError} Si hay errores durante la animación
 */
async function startThemeAnimation(cards) {
    try {
        // Validar que las tarjetas existan
        if (!cards || !Array.isArray(cards)) {
            throw new ThemeAnimationError('El parámetro cards debe ser un array', errorTypes.VALIDATION);
        }
        if (cards.length === 0) {
            throw new ThemeAnimationError('No se encontraron elementos .card', errorTypes.VALIDATION);
        }

        // Verificar que las tarjetas sean elementos del DOM
        if (!cards.every(card => card instanceof HTMLElement)) {
            throw new ThemeAnimationError('Algunos elementos del array no son elementos del DOM', errorTypes.VALIDATION);
        }

        // Inicializar animaciones si no existen
        if (!window.doubleClickAnimations) {
            const { default: DoubleClickAnimations } = await import('./cards/animations/doubleclick.js');
            window.doubleClickAnimations = new DoubleClickAnimations(cards);
            window.doubleClickAnimations.initializeAnimations();
        }

        // Configurar estado
        window.doubleClickAnimations.state = animationState.INITIALIZING;
        logger.log('Iniciando animación de tema', 'info');

        // Iniciar animación
        const result = await window.doubleClickAnimations.startRandomAnimation();
        
        // Actualizar estado
        window.doubleClickAnimations.state = animationState.IDLE;
        logger.log('Animación de tema completada', 'info');
        
        return result;
    } catch (error) {
        if (error instanceof ThemeAnimationError) {
            logger.log(error.message, 'error', error.type);
        } else {
            logger.log('Error inesperado en animación', 'error');
        }
        // Limpiar estado en caso de error
        if (window.doubleClickAnimations) {
            window.doubleClickAnimations.state = animationState.IDLE;
        }
        throw error;
    }
}

/**
 * Aplica el tema por defecto a la aplicación
 * @returns {Promise} Promesa que se resuelve cuando el tema se aplica correctamente
 * @throws {Error} Si hay errores durante la aplicación del tema
 */
const applyDefaultTheme = async () => {
    try {
        logger.log('Iniciando aplicación de tema por defecto', 'info');
        const savedTheme = getSavedTheme();
        
        if (savedTheme) {
            logger.log(`Cargando tema guardado: ${savedTheme}`, 'info');
            await applyTheme(savedTheme);
        } else {
            logger.log('No hay tema guardado, usando tema por defecto', 'info');
            await applyTheme('default');
            localStorage.setItem('currentTheme', 'default');
        }
        
        logger.log('Tema por defecto aplicado exitosamente', 'info');
    } catch (error) {
        logger.log(`Error al aplicar tema por defecto: ${error.message}`, 'error');
        throw error;
    }
};

/**
 * Función para seleccionar y aplicar un tema directamente desde el menú
 * @param {string} themeName - Nombre del tema a aplicar
 */
async function selectAndApplyTheme(themeName) {
    try {
        // Seleccionar el tema en el selector
        const themeSelect = document.getElementById('themeSelector');
        if (themeSelect) {
            themeSelect.value = themeName;
        }
        
        // Mostrar notificación de carga
        const loadingNotification = showNotification({
            type: 'info',
            message: `Aplicando tema: ${themeName}...`,
            duration: 0 // No se cierra automáticamente
        });
        
        // Aplicar el tema
        await applyTheme(themeName);
        localStorage.setItem('currentTheme', themeName);
        
        // Cerrar notificación de carga
        if (loadingNotification && typeof loadingNotification.close === 'function') {
            loadingNotification.close();
        }
        
        // Mostrar notificación de éxito
        showNotification({
            type: 'success',
            message: `Tema "${themeName}" aplicado correctamente`,
            duration: 1500
        });
        
        // Actualizar la descripción del tema
        await updateThemeDescription(themeName);
        
    } catch (error) {
        console.error('Error al seleccionar y aplicar el tema:', error);
        showNotification({
            type: 'error',
            message: 'Error al aplicar el tema',
            duration: 1500
        });
    }
}

/**
 * Handler para el botón de aplicar tema
 * Maneja la selección y aplicación del tema
 */
/**
 * Maneja la aplicación del tema seleccionado
 * Muestra notificaciones de éxito/error al usuario
 */
async function handleApplyTheme() {
    const themeSelect = document.getElementById('themeSelector');
    if (!themeSelect) {
        console.error('Error: Selector de temas no disponible');
        return;
    }
    
    const selectedTheme = themeSelect.value;
    if (!selectedTheme) {
        showNotification({
            type: 'warning',
            message: 'Por favor, selecciona un tema primero',
            duration: 1500
        });
        return;
    }
    
    try {
        // Mostrar notificación de carga
        const loadingNotification = showNotification({
            type: 'info',
            message: `Aplicando tema: ${selectedTheme}...`,
            duration: 0 // No se cierra automáticamente
        });
        
        // Aplicar el tema y esperar a que se complete
        await applyTheme(selectedTheme);
        localStorage.setItem('currentTheme', selectedTheme);
        // Escribir una clave de trigger para que otras pestañas detecten el click de "Aplicar"
        try {
            localStorage.setItem('applyClicked', String(Date.now()));
        } catch (err) {
            // Silenciar errores de storage (por ejemplo, quota)
            console.warn('No se pudo escribir applyClicked en localStorage', err);
        }
        
        // Cerrar notificación de carga
        if (loadingNotification && typeof loadingNotification.close === 'function') {
            loadingNotification.close();
        }
        
        // Mostrar notificación de éxito
        showNotification({
            type: 'success',
            message: `Tema "${selectedTheme}" aplicado correctamente`,
            duration: 1500
        });
        
        // Actualizar la descripción del tema
        await updateThemeDescription(selectedTheme);
        
    } catch (error) {
        console.error('Error al aplicar el tema seleccionado:', error);
    }
}

/**
 * Actualiza la descripción del tema en la interfaz
 * @param {string} themeName - Nombre del tema actual
 */
async function updateThemeDescription(themeName) {
    try {
        const themeNameEl = document.querySelector('.theme-name');
        const themeDescEl = document.querySelector('.theme-description');
        
        if (themeNameEl) {
            themeNameEl.textContent = themeName;
        }
        
        // Cargar temas desde themes.json
        const response = await fetch(new URL('../js/themes/themes.json', import.meta.url).href);
        const themes = await response.json();
        
        // Obtener la descripción del tema
        const themeData = themes[themeName];
        if (themeDescEl && themeData) {
            themeDescEl.textContent = themeData.description || 'Sin descripción disponible';
        }
    } catch (error) {
        console.error('Error al actualizar la descripción del tema:', error);
        if (themeDescEl) {
            themeDescEl.textContent = 'Error al cargar la descripción';
        }
    }
}

/**
 * Función para restablecer la aplicación a valores por defecto
 * Muestra notificaciones de confirmación y resultado
 */
const resetApp = async () => {
    try {
        // Mostrar diálogo de confirmación
        const confirmReset = confirm('¿Estás seguro de que deseas restablecer la configuración a los valores por defecto?');
        
        if (!confirmReset) {
            console.log('Restablecimiento cancelado por el usuario');
            return;
        }
        
        // Mostrar notificación de carga
        const loadingNotification = showNotification({
            type: 'info',
            message: 'Restableciendo configuración...',
            duration: 0 // No se cierra automáticamente
        });
        
        // Limpiar clases dinámicas de las cards
        const cards = document.querySelectorAll('.card');
        cards.forEach(card => {
            ['active', 'hover', 'selected'].forEach(cls => {
                if (card.classList.contains(cls)) {
                    card.classList.remove(cls);
                }
            });
        });
        
        // Aplicar tema por defecto
        await applyTheme('default');
        localStorage.setItem('currentTheme', 'default');
        
        // Restablecer el selector de temas
        const themeSelect = document.getElementById('themeSelector');
        if (themeSelect) {
            themeSelect.value = 'default';
        }
        
        // Cerrar notificación de carga
        if (loadingNotification && typeof loadingNotification.close === 'function') {
            loadingNotification.close();
        }
        
        // Mostrar notificación de éxito
        showNotification({
            type: 'success',
            message: 'Configuración restablecida correctamente',
            duration: 1500
        });
        
        // Actualizar la descripción del tema
        updateThemeDescription('default');
        
    } catch (error) {
        console.error('Error al restablecer la configuración:', error);
    }
};

/**
 * Función principal para inicializar la aplicación
 * Incluye inicialización de animaciones y event listeners
 */
async function init() {
    try {
        // Inicializar variables globales de audio SIEMPRE
        window.audioIntensity = 0;
        window.audioFrequencies = { bass: 0, mid: 0, high: 0 };
        
        // Verificar si estamos en la página de cards
        if (window.location.pathname.includes('cards.html')) {
            // Si estamos en cards.html, solo aplicar el tema por defecto
            await applyDefaultTheme();
            
            // Inicializar animaciones
            const cardStack = document.querySelector('.card-stack');
            if (cardStack) {
                const cardElements = document.querySelectorAll('.card');
                const animations = new CardAnimations(cardElements);
                
                // Agregar evento para doble clic
                cardStack.addEventListener('dblclick', () => {
                    animations.startRandomAnimation()
                        .then(() => {
                            // Mostrar notificación de éxito
                            showNotification({
                                type: 'success',
                                message: 'Animación completada',
                                duration: 1500
                            });
                        })
                        .catch(err => {
                            log('Error en la animación', 'error', 'Animation');
                        });
                });
            }
            return;
        }

        // Cargar los temas en el selector
        await loadThemes();
        
        // Aplicar el tema por defecto (o el guardado)
        await applyDefaultTheme();
        
        // Configurar event listeners
        const resetButton = document.getElementById('resetApp');
        const applyButton = document.getElementById('applyTheme');

        // Configurar el listener para el botón de reset
        if (resetButton) {
            resetButton.addEventListener('click', resetApp);
        }

        // Configurar el listener para el botón de aplicar
        if (applyButton) {
            applyButton.addEventListener('click', handleApplyTheme);
        }
        
        // Inicializar animaciones si estamos en la página principal
        const cardStack = document.querySelector('.card-stack');
        if (cardStack) {
            const cardElements = document.querySelectorAll('.card');
            const animations = new CardAnimations(cardElements);
            
            // Agregar evento para doble clic
            cardStack.addEventListener('dblclick', () => {
                animations.startRandomAnimation()
                    .then(() => {
                        // Mostrar notificación de éxito
                        showNotification({
                            type: 'success',
                            message: 'Animación completada',
                            duration: 3000
                        });
                    })
                    .catch(err => {
                        log('Error en la animación', 'error', 'Animation');
                    });
            });
        }
        
        // Agregar botón de audio reactivo después de que todo esté inicializado
        addAudioReactiveButton();
        
    } catch (error) {
        log('Error al inicializar', 'error', 'App');
    }
}

// Iniciar la aplicación cuando el DOM esté cargado
document.addEventListener('DOMContentLoaded', init);

// Controles de ventana (minimizar y cerrar)
if (window.electronAPI) {
    const minimizeBtn = document.getElementById('minimizeBtn');
    const closeBtn = document.getElementById('closeBtn');
    
    if (minimizeBtn) {
        minimizeBtn.addEventListener('click', () => {
            window.electronAPI.minimizeWindow();
        });
    }
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            window.electronAPI.closeWindow();
        });
    }
}

// Listeners for menu events from Electron
if (window.electronAPI) {
    // Listen for theme selector from menu
    window.electronAPI.onOpenThemeSelector(() => {
        const themeSelector = document.getElementById('themeSelector');
        if (themeSelector) {
            themeSelector.focus();
        }
    });
    
    // Listen for theme selection from menu
    window.electronAPI.onSelectTheme((themeName) => {
        selectAndApplyTheme(themeName);
    });
    
    // Listen for apply theme from menu
    window.electronAPI.onApplyTheme(async () => {
        await handleApplyTheme();
    });
    
    // Listen for reset theme from menu
    window.electronAPI.onResetTheme(async () => {
        try {
            // Clear stored theme and reload with default
            localStorage.removeItem('currentTheme');
            localStorage.removeItem('selectedTheme');
            
            // Apply default theme
            await applyTheme('default');
            
            showNotification({
                type: 'success',
                message: 'Tema restablecido a predeterminado',
                duration: 1500
            });
            
            await updateThemeDescription('default');
        } catch (error) {
            console.error('Error al restablecer el tema:', error);
            showNotification({
                type: 'error',
                message: 'Error al restablecer el tema',
                duration: 1500
            });
        }
    });
    
    // Listen for toggle audio reactive from menu
    window.electronAPI.onToggleAudioReactive(async () => {
        try {
            const isActive = await toggleAudioReactive();
            showNotification({
                type: 'info',
                message: isActive ? '🔊 Audio Reactivo Activado' : '🎵 Audio Reactivo Desactivado',
                duration: 1500
            });
        } catch (error) {
            console.error('Error al toggle audio reactive:', error);
        }
    });
    
    // Listen for about dialog
    window.electronAPI.onShowAbout(() => {
        showNotification({
            type: 'info',
            message: 'WALLPAPAR v1.0 - Wallpaper Dinámico\n© 2025 WALLPAPAR MT\n\nAplicación de wallpaper dinámico para Windows y macOS',
            duration: 5000
        });
    });
}

// Exportar la clase Theme
export { Theme };

// Escuchar cambios en localStorage para activar la animación cuando se pulse "Aplicar" en otra pestaña
window.addEventListener('storage', (event) => {
    try {
        if (!event) return;
        if (event.key === 'applyClicked') {
            // Llamar al trigger global si existe
            if (typeof window.triggerDoubleClickAnimation === 'function') {
                window.triggerDoubleClickAnimation().catch(err => {
                    console.warn('Error al ejecutar triggerDoubleClickAnimation desde storage listener', err);
                });
            }
        }
    } catch (err) {
        console.error('Error en storage listener:', err);
    }
});