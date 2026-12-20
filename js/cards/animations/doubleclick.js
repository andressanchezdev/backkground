/**
 * CardAnimations.js
 * 
 * Módulo para manejar animaciones 3D avanzadas en tarjetas individuales.
 * Las animaciones se activan mediante eventos de doble clic y utilizan
 * requestAnimationFrame para un rendimiento óptimo.
 * 
 * Características principales:
 * - Soporte para múltiples tipos de animaciones 3D
 * - Transiciones suaves usando funciones de easing personalizadas
 * - Restauración automática al estado original
 * - Sistema de configuración centralizado
 * - Optimizado para rendimiento con will-change
 * 
 * @module CardAnimations
 */

/**
 * Configuración centralizada de animaciones
 * 
 * Este objeto contiene toda la configuración necesaria para las animaciones,
 * incluyendo duraciones, tipos de animación y transiciones CSS.
 * 
 * @type {Object}
 * @property {number} DURATION - Duración estándar en milisegundos (2000ms = 2s) para todas las animaciones
 * @property {Object} TYPES - Configuraciones específicas para cada tipo de animación
 * @property {Object} TRANSITION - Configuración de transiciones CSS para efectos suaves
 */
const ANIMATION_CONFIG = {
    DURATION: 2000, // Incrementado de 1000ms a 2000ms (1 segundo adicional)
    TYPES: {
        WAVE: {
            name: 'Onda 3D',
            cycles: 2,
            maxRotationY: 15,
            maxRotationX: 5,
            maxTranslateZ: 30,
            scaleFactor: 0.1
        },
        SPIRAL: {
            name: 'Espiral',
            totalRotations: 2,
            maxZDepth: 100,
            scaleVariation: 0.1
        },
        ACCORDION: {
            name: 'Acordeón 3D',
            maxAngle: 90,
            maxOffsetZ: 150,
            scaleFactor: 0.15
        },
        FLIP: {
            name: 'Volteo 3D',
            maxRotationY: 180,
            perspective: 1000
        },
        BOUNCE: {
            name: 'Rebote',
            maxTranslateY: 100,
            bounceCount: 3,
            damping: 0.7
        },
        FLOAT: {
            name: 'Flotación',
            amplitude: 20,
            frequency: 2
        }
    },
    TRANSITION: {
        timingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
        properties: 'all',
        delay: '0s',
        duration: '0.5s' // Incrementado de 0.3s a 0.5s para transiciones más suaves
    }
};

/**
 * Función de logging centralizada para las animaciones
 * @param {string} message - Mensaje a mostrar
 * @param {string} [type='info'] - Tipo de log (info, error)
 * @param {string} [context='Animation'] - Contexto del log
 */
const animationLog = (message, type = 'info', context = 'Animation') => {
    if (type === 'error') {
        console.error(`[${context}] ${message}`);
    } else {
        console.log(`[${context}] ${message}`);
    }
};

/**
 * Obtiene la configuración para un tipo de animación específico
 * 
 * Esta función busca la configuración de un tipo de animación específico
 * en ANIMATION_CONFIG.TYPES y le agrega la duración estándar.
 * 
 * @param {'WAVE'|'SPIRAL'|'ACCORDION'} type - Tipo de animación a configurar
 * @returns {Object} Objeto con la configuración completa de la animación
 * @throws {Error} Si el tipo de animación no es válido
 */
function getAnimationConfig(type) {
    const config = ANIMATION_CONFIG.TYPES[type];
    if (!config) {
        console.warn(`Tipo de animación "${type}" no encontrado`);
        return {};
    }
    return { ...config, duration: ANIMATION_CONFIG.DURATION };
}

/**
 * Aplica transiciones CSS a un elemento
 * 
 * Configura las propiedades de transición CSS en el elemento especificado
 * para crear efectos de animación suaves. Usa la configuración definida
 * en ANIMATION_CONFIG.TRANSITION.
 * 
 * @param {HTMLElement} element - Elemento HTML al que se aplicará la transición
 * @returns {void}
 */
function applyTransition(element) {
    if (!element?.style) return;
    const { timingFunction, properties, delay, duration } = ANIMATION_CONFIG.TRANSITION;
    element.style.transition = `${properties} ${duration} ${timingFunction} ${delay}`;
    element.style.willChange = 'transform, opacity, z-index';
}

/**
 * Elimina transiciones CSS de un elemento
 * 
 * Remueve todas las transiciones CSS y restablece la propiedad will-change
 * para optimizar el rendimiento después de completar las animaciones.
 * 
 * @param {HTMLElement} element - Elemento HTML del que se eliminarán las transiciones
 * @returns {void}
 */
function removeTransition(element) {
    if (!element?.style) return;
    element.style.transition = 'none';
    element.style.willChange = 'auto';
}

/**
 * Clase principal para gestionar animaciones de tarjetas
 * 
 * Esta clase maneja la lógica de animación para un conjunto de tarjetas,
 * incluyendo la inicialización, ejecución y limpieza de animaciones.
 * 
 * @class CardAnimations
 * @property {Array} cards - Lista de elementos de tarjetas a animar
 * @property {HTMLElement} container - Contenedor de las tarjetas
 * @property {Array} baseTransforms - Almacena las transformaciones originales
 * @property {Array} baseStyles - Almacena los estilos originales
 * @property {Object} animations - Objeto con las animaciones disponibles
 */
class CardAnimations {
    /**
     * Crea una instancia de CardAnimations
     * 
     * Inicializa la instancia con las tarjetas proporcionadas y configura
     * el contenedor. Si no se especifica un contenedor, intenta encontrarlo
     * automáticamente en el DOM.
     * 
     * @param {NodeList} cards - Colección de elementos de tarjetas a animar
     * @param {HTMLElement} [container=null] - Contenedor opcional para las tarjetas
     * @throws {Error} Si no se proporcionan tarjetas válidas o no se puede encontrar el contenedor
     * 
     * @example
     * const cards = document.querySelectorAll('.card');
     * const animations = new CardAnimations(cards);
     */
    constructor(cards, container = null) {
        if (!cards?.length) {
            throw new Error('Se requieren tarjetas válidas');
        }

        this.cards = Array.from(cards);
        this.container = container || this.findContainer();
        
        if (!this.container) {
            throw new Error('No se pudo encontrar el contenedor');
        }
        
        this.storeOriginalStates();
        this.animations = null;
    }

    /**
     * Busca el contenedor de tarjetas en el DOM si no se proporciona
     * 
     * Intenta encontrar el contenedor buscando elementos con la clase 'card-container',
     * o subiendo en el árbol del DOM desde la primera tarjeta.
     * 
     * @returns {HTMLElement|null} El elemento contenedor o null si no se encuentra
     * @private
     * 
     * @example
     * // Buscaría en este orden:
     * // 1. Elemento con clase 'card-container'
     * // 2. Padre más cercano con clase 'card-container' de la primera tarjeta
     * // 3. Padre del padre de la primera tarjeta
     */
    findContainer() {
        return document.querySelector('.card-container') || 
               this.cards[0]?.closest('.card-container') ||
               this.cards[0]?.parentElement?.parentElement;
    }

    /**
     * Configura el contenedor principal para soportar animaciones 3D
     * 
     * Aplica las propiedades CSS necesarias al contenedor para habilitar
     * las transformaciones 3D y configurar la perspectiva.
     * 
     * @returns {void}
     * 
     * @example
     * // Resultado en el CSS:
     * // perspective: 2000px;
     * // transform-style: preserve-3d;
     */
    setupContainer() {
        if (!this.container) return;
        
        this.container.style.perspective = '2000px';
        this.container.style.transformStyle = 'preserve-3d';
    }

    /**
     * Almacena los estados originales de transformación y estilo de las tarjetas
     * 
     * Guarda los valores iniciales de transformación y estilos de cada tarjeta
     * para poder restaurarlos después de las animaciones.
     * 
     * @private
     * @returns {void}
     * 
     * @example
     * // Almacena para cada tarjeta:
     * // - Transformaciones CSS actuales
     * // - Opacidad
     * // - Transiciones
     * // - z-index
     * // - Color de fondo
     */
    /**
     * Almacena los estados originales de las tarjetas
     * 
     * Guarda los valores iniciales de transformación y estilos de cada tarjeta
     * para poder restaurarlos después de las animaciones. Incluye todos los estilos
     * relevantes definidos en el CSS.
     * 
     * @private
     * @returns {void}
     */
    storeOriginalStates() {
        this.baseTransforms = this.cards.map(card => 
            card.style.transform || getComputedStyle(card).transform || ''
        );
        
        this.baseStyles = this.cards.map(card => {
            const computedStyle = getComputedStyle(card);
            const classList = Array.from(card.classList).join(' ');
            
            return {
                // Estilos básicos
                width: computedStyle.width,
                height: computedStyle.height,
                opacity: computedStyle.opacity,
                zIndex: computedStyle.zIndex,
                transform: computedStyle.transform,
                transformStyle: computedStyle.transformStyle,
                backfaceVisibility: computedStyle.backfaceVisibility,
                filter: computedStyle.filter,
                border: computedStyle.border,
                borderRadius: computedStyle.borderRadius,
                boxShadow: computedStyle.boxShadow,
                transition: computedStyle.transition,
                willChange: computedStyle.willChange,
                
                // Posicionamiento y centrado
                position: computedStyle.position,
                top: computedStyle.top,
                left: computedStyle.left,
                transform: computedStyle.transform,
                display: computedStyle.display,
                justifyContent: computedStyle.justifyContent,
                alignItems: computedStyle.alignItems,
                
                // Propiedades de centrado
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                
                // Clases CSS originales
                classList: classList
            };
        });
    }

    /**
     * Crea una animación de onda 3D para las tarjetas
     * 
     * Genera un efecto de onda donde las tarjetas se mueven en un patrón
     * ondulante con rotaciones en 3D, creando un efecto visual de ola.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const wave = cardAnimations.waveAnimation();
     * wave().then(() => console.log('Animación completada'));
     */
    waveAnimation() {
        return () => {
            return this.animate('WAVE', (progress, config) => {
                const angle = progress * Math.PI * 2 * config.cycles;
                
                return (card, index) => {
                    const offset = index * 0.2;
                    const waveFactor = Math.sin(angle + offset);
                    
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            translateZ(${waveFactor * config.maxTranslateZ}px)
                            rotateX(${waveFactor * config.maxRotationX}deg)
                            rotateY(${waveFactor * config.maxRotationY}deg)
                            scale(${1 + waveFactor * config.scaleFactor})
                        `,
                        opacity: 0.9 + Math.abs(waveFactor) * 0.1,
                        zIndex: 100 + Math.round(Math.abs(waveFactor) * 10)
                    };
                };
            });
        };
    }

    /**
     * Crea una animación en espiral para las tarjetas
     * 
     * Anima las tarjetas en un patrón de espiral 3D, donde cada tarjeta
     * sigue una trayectoria circular con un desplazamiento en Z que crea
     * un efecto de profundidad.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const spiral = cardAnimations.spiralAnimation();
     * spiral().then(() => console.log('Espiral completado'));
     */
    spiralAnimation() {
        return () => {
            return this.animate('SPIRAL', (progress, config) => {
                const totalCards = this.cards.length;
                
                return (card, index) => {
                    const positionFactor = index / totalCards;
                    const rotation = progress * 360 * config.totalRotations * (0.5 + positionFactor * 0.5);
                    const zDepth = progress * config.maxZDepth * (index % 2 === 0 ? 1 : -1);
                    const scale = 1 + Math.sin(progress * Math.PI) * config.scaleVariation;
                    
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            translateZ(${zDepth}px)
                            rotateY(${rotation}deg)
                            scale(${scale})
                        `,
                        opacity: 0.8 + Math.sin(progress * Math.PI) * 0.2,
                        zIndex: 100 + Math.round(progress * 10)
                    };
                };
            });
        };
    }

    /**
     * Crea una animación de acordeón 3D para las tarjetas
     * 
     * Produce un efecto de acordeón donde las tarjetas se expanden y contraen
     * alternadamente, creando un efecto visual similar a un acordeón 3D.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const accordion = cardAnimations.accordionAnimation();
     * accordion().then(() => console.log('Acordeón completado'));
     */
    accordionAnimation() {
        return () => {
            return this.animate('ACCORDION', (progress, config) => {
                return (card, index) => {
                    const direction = index % 2 === 0 ? 1 : -1;
                    const expansion = Math.sin(progress * Math.PI) * direction;
                    
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            translateZ(${expansion * 60}px)
                            rotateY(${expansion * 20}deg)
                        `,
                        opacity: 1 - Math.abs(expansion) * 0.3,
                        zIndex: 100 + Math.round(Math.abs(expansion) * 10)
                    };
                };
            });
        };
    }

    /**
     * Crea una animación de volteo 3D para las tarjetas
     * 
     * Hace que las tarjetas se vuelvan en 3D, como si fueran páginas de un libro.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const flip = cardAnimations.flipAnimation();
     * flip().then(() => console.log('Volteo completado'));
     */
    flipAnimation() {
        return () => {
            return this.animate('FLIP', (progress, config) => {
                return (card, index) => {
                    const angle = progress * config.maxRotationY;
                    const perspective = config.perspective;
                    
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            perspective(${perspective}px)
                            rotateY(${angle}deg)
                        `,
                        opacity: 0.9 + (1 - progress) * 0.1,
                        zIndex: 100 + Math.round(progress * 10)
                    };
                };
            });
        };
    }

    /**
     * Crea una animación de rebote para las tarjetas
     * 
     * Hace que las tarjetas reboten varias veces como si fueran bolas.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const bounce = cardAnimations.bounceAnimation();
     * bounce().then(() => console.log('Rebote completado'));
     */
    bounceAnimation() {
        return () => {
            return this.animate('BOUNCE', (progress, config) => {
                // Ajustar el progreso inicial para que sea más suave
                const adjustedProgress = Math.pow(progress, 2);
                const bounces = config.bounceCount;
                const damping = config.damping;
                const totalBounces = Math.min(bounces, Math.floor(1 / adjustedProgress));
                const bounceHeight = config.maxTranslateY * Math.pow(damping, totalBounces);
                
                return (card, index) => {
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            translateY(${bounceHeight * Math.sin(adjustedProgress * Math.PI * 4)}px)
                        `,
                        opacity: 0.9 + Math.abs(Math.sin(adjustedProgress * Math.PI * 4)) * 0.1,
                        zIndex: 100 + Math.round(Math.abs(Math.sin(adjustedProgress * Math.PI * 4)) * 10)
                    };
                };
            });
        };
    }

    /**
     * Crea una animación de flotación suave para las tarjetas
     * 
     * Hace que las tarjetas floten suavemente como si estuvieran en el agua.
     * 
     * @returns {Function} Función que inicia la animación al ser llamada
     * @private
     * 
     * @example
     * // Uso:
     * const float = cardAnimations.floatAnimation();
     * float().then(() => console.log('Flotación completada'));
     */
    floatAnimation() {
        return () => {
            return this.animate('FLOAT', (progress, config) => {
                return (card, index) => {
                    const offset = index * 0.3;
                    const floatProgress = progress + offset;
                    const floatHeight = config.amplitude * Math.sin(floatProgress * Math.PI * config.frequency);
                    
                    return {
                        transform: `
                            ${this.baseTransforms[index]}
                            translateY(${floatHeight}px)
                            rotateX(${floatHeight * 0.1}deg)
                        `,
                        opacity: 0.9 + Math.abs(Math.sin(floatProgress * Math.PI * config.frequency)) * 0.1,
                        zIndex: 100 + Math.round(Math.abs(Math.sin(floatProgress * Math.PI * config.frequency)) * 10)
                    };
                };
            });
        };
    }

    /**
     * Restablece todas las tarjetas a su estado original
     * 
     * Devuelve cada tarjeta a su posición y estilo originales con una
     * transición suave. Esta función es asíncrona y devuelve una Promesa
     * que se resuelve cuando todas las transiciones han terminado.
     * 
     * @returns {Promise} Promesa que se resuelve cuando todas las tarjetas
     *                  han terminado de restaurarse
     * @private
     * 
     * @example
     * // Uso:
     * cardAnimations.resetCards().then(() => {
     *   console.log('Todas las tarjetas fueron restauradas');
     * });
     */
    resetCards() {
        return new Promise((resolve) => {
            if (!this.cards.length) {
                resolve();
                return;
            }

            let completed = 0;
            const total = this.cards.length;
            const transitionEndHandler = () => {
                completed++;
                if (completed === total) {
                    this.cards.forEach(card => {
                        if (card?.style) {
                            // Remove inline styles to let CSS take over
                            card.style.transition = '';
                            card.style.willChange = 'auto';
                            card.style.transform = '';
                            card.style.opacity = '';
                            card.style.zIndex = '';
                            
                            // Force reflow to ensure styles are applied
                            void card.offsetHeight;
                        }
                    });
                    resolve();
                }
            };

            this.cards.forEach((card, index) => {
                if (!card?.style) {
                    completed++;
                    if (completed === total) resolve();
                    return;
                }

                const originalStyle = this.baseStyles?.[index] || {};
                const originalTransform = this.baseTransforms?.[index] || '';

                // Apply smooth transition
                applyTransition(card);
                
                // Apply original transforms and styles
                card.style.transform = originalTransform || 'translate(-50%, -50%)';
                card.style.opacity = originalStyle.opacity || '';
                card.style.zIndex = originalStyle.zIndex || '';
                card.style.width = originalStyle.width || '';
                card.style.height = originalStyle.height || '';
                
                // Position the card absolutely in the center
                card.style.position = 'absolute';
                card.style.top = '50%';
                card.style.left = '50%';
                
                // Add transition end listener
                const onTransitionEnd = () => {
                    card.removeEventListener('transitionend', onTransitionEnd);
                    transitionEndHandler();
                };
                
                card.addEventListener('transitionend', onTransitionEnd);
                
                // Fallback in case transitionend doesn't fire
                setTimeout(() => {
                    if (!card.hasAttribute('data-transition-ended')) {
                        transitionEndHandler();
                    }
                }, 1000);
            });
        });
    }


    /**
     * Restablece inmediatamente todas las tarjetas sin animación
     * 
     * Versión síncrona de resetCards() que aplica los cambios de inmediato
     * sin transiciones. Útil para preparar el estado antes de iniciar
     * una nueva animación.
     * 
     * @returns {void}
     * @private
     * 
     * @example
     * // Uso:
     * cardAnimations.forceReset(); // Restablece todo al instante
     */
    forceReset() {
        this.cards.forEach((card, index) => {
            if (!card?.style) return;
            
            // Eliminar transiciones para un restablecimiento inmediato
            removeTransition(card);
            
            // Obtener estilos originales
            const originalStyle = this.baseStyles?.[index] || {};
            const originalTransform = this.baseTransforms?.[index] || '';
            
            // Restaurar todos los estilos importantes
            card.style.transform = originalTransform;
            card.style.opacity = originalStyle.opacity || '';
            card.style.zIndex = originalStyle.zIndex || '';
            card.style.width = originalStyle.width || '';
            card.style.height = originalStyle.height || '';
            card.style.border = originalStyle.border || '';
            card.style.borderRadius = originalStyle.borderRadius || '';
            card.style.boxShadow = originalStyle.boxShadow || '';
            
            // Configurar el posicionamiento absoluto y centrado
            card.style.position = 'absolute';
            card.style.top = '50%';
            card.style.left = '50%';
            card.style.transform = 'translate(-50%, -50%)';
            card.style.display = 'flex';
            card.style.justifyContent = 'center';
            card.style.alignItems = 'center';
            card.style.position = originalStyle.position || '';
            card.style.top = originalStyle.top || '';
            card.style.left = originalStyle.left || '';
            card.style.display = originalStyle.display || '';
            card.style.justifyContent = originalStyle.justifyContent || '';
            card.style.alignItems = originalStyle.alignItems || '';
            
            // Restaurar clases originales si existen
            if (originalStyle.classList) {
                card.className = originalStyle.classList;
            }
            
            // Asegurarse de que no hay transiciones activas
            card.style.transition = 'none';
            card.style.willChange = 'auto';
        });
    }

    /**
     * Inicia una animación aleatoria de las disponibles
     * 
     * Selecciona aleatoriamente una de las animaciones disponibles y la ejecuta.
     * Primero hace un reset forzado para asegurar un estado limpio.
     * 
     * @returns {Promise} Promesa que se resuelve cuando la animación y el
     *                  posterior restablecimiento han terminado
     * @throws {Error} Si no hay animaciones disponibles
     * 
     * @example
     * // Uso:
     * cardAnimations.startRandomAnimation()
     *   .then(() => console.log('Animación aleatoria completada'));
     */
    startRandomAnimation() {
        this.animations = this.animations || this.initializeAnimations();
        this.forceReset();
        
        const animationKeys = Object.keys(this.animations);
        if (!animationKeys.length) {
            animationLog('Error: No hay animaciones disponibles', 'error');
            return Promise.reject(new Error('No hay animaciones disponibles'));
        }
        
        let selectedKey;
        
        // Obtener frecuencias de audio si están disponibles
        const audioFreqs = window.audioFrequencies || { bass: 0, mid: 0, high: 0 };
        
        // Seleccionar animación basada en frecuencias dominantes
        if (audioFreqs.bass > 0.3) {
            // Bajos fuertes -> animaciones más dramáticas
            const bassAnimations = ['SPIRAL', 'BOUNCE', 'ACCORDION'];
            const availableBass = bassAnimations.filter(key => animationKeys.includes(key));
            selectedKey = availableBass.length > 0 ? 
                availableBass[Math.floor(Math.random() * availableBass.length)] :
                animationKeys[Math.floor(Math.random() * animationKeys.length)];
        } else if (audioFreqs.high > 0.3) {
            // Agudos altos -> animaciones más rápidas y ligeras
            const highAnimations = ['WAVE', 'FLIP', 'CUBE'];
            const availableHigh = highAnimations.filter(key => animationKeys.includes(key));
            selectedKey = availableHigh.length > 0 ?
                availableHigh[Math.floor(Math.random() * availableHigh.length)] :
                animationKeys[Math.floor(Math.random() * animationKeys.length)];
        } else if (audioFreqs.mid > 0.2) {
            // Medios -> animaciones equilibradas
            const midAnimations = ['WAVE', 'ACCORDION', 'PERSPECTIVE'];
            const availableMid = midAnimations.filter(key => animationKeys.includes(key));
            selectedKey = availableMid.length > 0 ?
                availableMid[Math.floor(Math.random() * availableMid.length)] :
                animationKeys[Math.floor(Math.random() * animationKeys.length)];
        } else {
            // Sin audio dominante -> selección completamente aleatoria
            selectedKey = animationKeys[Math.floor(Math.random() * animationKeys.length)];
        }
        
        return this.animations[selectedKey]();
    }

    /**
     * Inicializa el objeto de animaciones disponibles
     * 
     * Crea y devuelve un objeto que mapea nombres de animaciones a sus
     * respectivas funciones, asegurando que el contexto (this) sea correcto.
     * 
     * @returns {Object} Objeto con las animaciones disponibles como métodos
     * @private
     * 
     * @example
     * // Retorna algo como:
     * {
     *   'WAVE': [Function],
     *   'SPIRAL': [Function],
     *   'ACCORDION': [Function]
     * }
     */
    initializeAnimations() {
        return {
            'WAVE': this.waveAnimation().bind(this),
            'SPIRAL': this.spiralAnimation().bind(this),
            'ACCORDION': this.accordionAnimation().bind(this),
            'FLIP': this.flipAnimation().bind(this),
            'BOUNCE': this.bounceAnimation().bind(this),
            'FLOAT': this.floatAnimation().bind(this)
        };
    }

    /**
     * Función de easing cuadrático (suave entrada/salida)
     * 
     * Proporciona una transición suave que acelera y desacelera suavemente.
     * Útil para movimientos naturales y orgánicos.
     * 
     * @param {number} t - Valor de progreso normalizado (0 a 1)
     * @returns {number} Valor de easing entre 0 y 1
     * @private
     * 
     * @example
     * easeInOutQuad(0)   // 0
     * easeInOutQuad(0.5) // 0.5
     * easeInOutQuad(1)   // 1
     */
    easeInOutQuad(t) {
        return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }

    /**
     * Función de easing senoidal (suave entrada/salida)
     * 
     * Proporciona una transición suave basada en la función seno.
     * 
     * @param {number} t - Valor de progreso normalizado (0 a 1)
     * @returns {number} Valor de easing entre 0 y 1
     * @private
     * 
     * @example
     * easeInOutSine(0)   // 0
     * easeInOutSine(0.5) // 0.5
     * easeInOutSine(1)   // 1
     */
    easeInOutSine(t) {
        return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    /**
     * Función de easing con efecto "back" (ligero rebote)
     * 
     * Crea un efecto de rebote al inicio y final de la animación,
     * como si la animación "sobrepasara" ligeramente su destino final
     * antes de asentarse.
     * 
     * @param {number} t - Valor de progreso normalizado (0 a 1)
     * @returns {number} Valor de easing que puede ser <0 o >1 para el efecto de rebote
     * @private
     * 
     * @example
     * easeInOutBack(0)   // 0
     * easeInOutBack(0.5) // ~1.05 (ligeramente más allá del 100%)
     * easeInOutBack(1)   // 1
     */
    easeInOutBack(t) {
        const c1 = 1.70158;
        const c2 = c1 * 1.525;
        
        return t < 0.5
            ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
            : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
    }
    /**
     * Función auxiliar para manejar la lógica común de animación
     * 
     * Este es el núcleo del sistema de animación. Maneja el bucle de animación,
     * aplica las funciones de easing y actualiza los estilos de las tarjetas
     * en cada frame usando requestAnimationFrame para un rendimiento óptimo.
     * 
     * @param {string} type - Tipo de animación ('WAVE', 'SPIRAL', 'ACCORDION')
     * @param {Function} updateFn - Función que genera los estilos para cada frame
     * @returns {Promise} Promesa que se resuelve cuando la animación y el
     *                  restablecimiento han terminado
     * @private
     * 
     * @example
     * // Uso interno:
     * this.animate('WAVE', (progress, config) => {
     *   // Lógica de animación
     *   return (card, index) => ({
     *     transform: '...',
     *     opacity: 1,
     *     zIndex: 100
     *   });
     * });
     */
    animate(type, updateFn) {
        return new Promise((resolve) => {
            const config = getAnimationConfig(type);
            const startTime = performance.now();
            animationLog(`Iniciando animación: ${ANIMATION_CONFIG.TYPES[type].name}`);
            
            const animateFrame = (currentTime) => {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / config.duration, 1);
                const easingFn = `easeInOut${type === 'WAVE' ? 'Sine' : type === 'SPIRAL' ? 'Quad' : 'Back'}`;
                const easedProgress = this[easingFn](progress);
                
                this.cards.forEach((card, index) => {
                    if (!card?.style) return;
                    
                    const styles = updateFn(easedProgress, config)(card, index);
                    
                    // Aplicar estilos
                    card.style.transform = styles.transform;
                    card.style.opacity = styles.opacity;
                    card.style.zIndex = styles.zIndex;
                    card.style.willChange = 'transform, opacity, z-index';
                });
                
                if (progress < 1) {
                    requestAnimationFrame(animateFrame);
                } else {
                    animationLog(`Animación completada: ${ANIMATION_CONFIG.TYPES[type].name}`);
                    // Esperar a que se complete el reset antes de resolver
                    this.resetCards().then(resolve);
                }
            };
            
            requestAnimationFrame(animateFrame);
        });
    }
}

// Exportar la clase CardAnimations como valor por defecto del módulo
export default CardAnimations;

// Exponer un trigger global para iniciar la animación desde otras partes de la app
// Esto permite que, al cambiar una clave en localStorage desde otra pestaña,
// se invoque la animación sin necesidad de importar la clase otra vez.
if (typeof window !== 'undefined') {
    window.triggerDoubleClickAnimation = async function triggerDoubleClickAnimation() {
        try {
            // Si ya existe una instancia global, utilizarla
            if (window.doubleClickAnimations && typeof window.doubleClickAnimations.startRandomAnimation === 'function') {
                return window.doubleClickAnimations.startRandomAnimation();
            }

            // Intentar crear una nueva instancia si hay tarjetas en el DOM
            const cardElements = document.querySelectorAll('.card');
            if (!cardElements || cardElements.length === 0) {
                // Nada que animar
                return Promise.resolve();
            }

            // Crear y usar una nueva instancia temporal (y asignarla globalmente para reuso)
            window.doubleClickAnimations = new CardAnimations(cardElements);
            // Asegurarse de inicializar las animaciones
            if (typeof window.doubleClickAnimations.initializeAnimations === 'function') {
                window.doubleClickAnimations.initializeAnimations();
            }

            return window.doubleClickAnimations.startRandomAnimation();
        } catch (err) {
            // No tirar error crítico si falla; solo loguear
            console.error('triggerDoubleClickAnimation error:', err);
            return Promise.reject(err);
        }
    };
}