/**
 * 360° Interactive 3D Card Stack Animation
 * 
    // Configuración
    const settings = {
        // Física
        friction: 2.95,            // Coeficiente de fricción (más alto = menos fricción)
        velocityDecay: 0.16,        // Decaimiento de velocidad
        maxVelocity: 200,           // Velocidad máxima permitida
        velocityMultiplier: 1.0,    // Ajuste global de velocidad
        
        // Sensibilidad
        rotationSensitivity: 2.25,   // Sensibilidad de rotación
        mouseResponse: 2.25,         // Respuesta al movimiento del ratón
        touchResponse: 1.8,         // Respuesta a toques táctiles
        
        // Efectos visuales
        separationMultiplier: 1.0,   // Multiplicador de separación
        
        // Comportamiento
        followMouseDelay: 10000,    // Tiempo de inactividad antes de seguir el ratón (ms)
        maxRotation: 360,           // Rotación máxima permitida (grados)
        autoRotateSpeed: 4.0,        // Velocidad de rotación automática (aumentada significativamente)
        autoRotateEnabled: true      // Rotación permanente habilitada (nueva opción)una pila de tarjetas 3D interactiva que responde a la entrada del ratón y táctil
 * con animaciones basadas en física y efectos visuales dinámicos.
 */

// Variables globales
let mouseFollowTimeout = null;
let isMouseFollowingEnabled = false;
let animationId = null;
let velocityX = 0;
let velocityY = 0;
let rotationX = 0;
let rotationY = 0;
let lastMoveX = 0;
let lastMoveY = 0;
let lastTime = 0;
let isDragging = false;
let startX = 0;
let startY = 0;
let isDoubleClickAnimating = false; // Flag para animación de doble clic
let doubleClickTimeout = null; // Timeout para cooldown de doble clic
const DOUBLE_CLICK_COOLDOWN = 500; // 500ms de cooldown
let settings = {
    followMouseDelay: 10000,  // Tiempo en ms antes de reactivar el seguimiento del ratón
    velocityDecay: 0.59,     // Factor de decaimiento de la velocidad
    velocityMultiplier: 2.1,  // Multiplicador global de velocidad
    separationSensitivity: 0.1,  // Sensibilidad de separación
    separationMultiplier: 1.5  // Multiplicador máximo de separación
};

// Variables DOM
const docStyle = document.documentElement.style;
const cardStack = document.querySelector('.card-stack');
const container = document.querySelector('.card-container');
const cards = document.querySelectorAll('.card');

// Inicializar la animación
document.addEventListener('DOMContentLoaded', () => { 
    // ===== VARIABLES DE ESTADO =====
    let isDragging = false;        // Indica si el usuario está arrastrando
    let startX, startY;            // Coordenadas iniciales del arrastre
    let rotateY = 0, rotateX = 0;   // Valores actuales de rotación (en grados)
    let velocityX = 0.368, velocityY = 0.184; // Velocidades de rotación actuales (se mantienen igual)
    let lastTime = 0;              // Para calcular el tiempo entre fotogramas
    let animationId;               // ID para controlar el frame de animación
    let lastMoveX = 0;             // Última posición X para cálculo de velocidad
    let lastMoveY = 0;             // Última posición Y para cálculo de velocidad
    let autoRotateX = 0.25;        // Velocidad de auto-rotación en X (aumentada significativamente)
    let autoRotateY = 0.5;         // Velocidad de auto-rotación en Y (aumentada significativamente)
    
    // ===== CONFIGURACIÓN =====
    const settings = {
        // Física
        friction: 2.95,            // Coeficiente de fricción (más alto = menos fricción)
        velocityDecay: 0.16,        // Decaimiento de velocidad
        maxVelocity: 200,           // Velocidad máxima permitida
        velocityMultiplier: 1.0,    // Ajuste global de velocidad
        
        // Sensibilidad
        rotationSensitivity: 2.25,   // Sensibilidad de rotación
        mouseResponse: 2.25,         // Respuesta al movimiento del ratón
        touchResponse: 1.8,         // Respuesta a toques táctiles
        
        // Efectos visuales
        separationMultiplier: 1.0,   // Multiplicador de separación
        
        // Comportamiento
        followMouseDelay: 10000,    // Tiempo de inactividad antes de seguir el ratón (ms)
        maxRotation: 360,           // Rotación máxima permitida (grados)
        autoRotateSpeed: 0.99          // Velocidad de rotación automática (0 = desactivado)
    };
    
    // ===== FUNCIONES DE INICIALIZACIÓN =====
    /**
     * Inicializa la animación con valores predeterminados
     * Configura las propiedades CSS iniciales y prepara la escena
     */
    const init = () => {
        // Asegurar que las tarjetas tomen sus estilos del CSS
        cards.forEach(card => {
            // Remover cualquier estilo en línea que pueda sobrescribir el CSS
            ['width', 'height', 'transform', 'transition', 'will-change', 'scale'].forEach(prop => {
                card.style.removeProperty(prop);
            });
            
            // Forzar reflow para aplicar el CSS
            void card.offsetHeight;
        });
        
        // Establecer tamaño del contenedor usando la variable CSS
        container.style.width = 'calc(var(--base-size) + 400px)';
        container.style.height = 'calc(var(--base-size) + 400px)';
        
        // Establecer tamaño de la pila de tarjetas usando la variable CSS
        cardStack.style.width = 'var(--base-size)';
        cardStack.style.height = 'var(--base-size)';
        
        // Iniciar sin transición para evitar animaciones no deseadas
        cardStack.style.transform = 'rotateX(0deg) rotateY(0deg)';
        
        // Asegurar que las transformaciones no afecten el tamaño
        cardStack.style.transformStyle = 'preserve-3d';
        cardStack.style.perspective = '2000px';
    };
    
    // Función obsoleta, mantenida por compatibilidad
    const resetInactivityTimer = () => {
        // Función vacía - ya no se usa
    };
    
    // ===== BUCLE DE ANIMACIÓN PRINCIPAL =====
    
    /**
     * Bucle principal de animación que maneja el movimiento basado en física
     * @param {number} timestamp - Marca de tiempo del frame actual
     */
    const animate = (timestamp) => {
        // Inicializar el tiempo en el primer frame
        if (!lastTime) lastTime = timestamp;
        
        // Calcular el tiempo transcurrido desde el último frame
        const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.016);
        lastTime = timestamp;
        
        // Aplicar fricción y decaimiento de velocidad
        applyFriction(deltaTime);
        
        // Aplicar auto-rotación si está habilitada
        applyAutoRotate(deltaTime, timestamp);
        
        // Actualizar rotación basada en la velocidad
        updateRotation(deltaTime);
        
        // Actualizar efectos visuales basados en la velocidad
        updateVisualEffects();
        
        // Aplicar la transformación de rotación
        updateCardTransform();
        
        // Continuar la animación siempre - giro permanente
        animationId = requestAnimationFrame(animate);
    };
    
    /**
     * Aplica fricción y decaimiento a la velocidad
     * @param {number} deltaTime - Tiempo desde el último frame en segundos
     */
    const applyFriction = (deltaTime) => {
        // Solo aplicar fricción durante arrastre o después de interacción
        if (isDragging) {
            // Durante el arrastre, aplicar menos fricción para mantener la sensación de control
            const targetDecay = Math.max(
                settings.velocityDecay, 
                1 - (Math.abs(velocityX) + Math.abs(velocityY)) * 0.0005
            );
            
            velocityX *= targetDecay;
            velocityY *= targetDecay;
            
            // Aplicar multiplicador global de velocidad
            velocityX *= settings.velocityMultiplier;
            velocityY *= settings.velocityMultiplier;
        } else {
            // En modo auto-rotación, aplicar menos fricción para mantener alta velocidad
            // Con un factor de mezcla ajustado para favorecer mucho más la velocidad automática
            velocityX = velocityX * 0.94 + autoRotateY * 0.06;
            velocityY = velocityY * 0.94 + autoRotateX * 0.06;
        }
    };
    
    /**
     * Aplica auto-rotación continua cuando no hay interacción del usuario
     * @param {number} deltaTime - Tiempo desde el último frame en segundos
     * @param {number} timestamp - Marca de tiempo actual para variación de la rotación
     */
    const applyAutoRotate = (deltaTime, timestamp) => {
        if (!settings.autoRotateEnabled) return;
        
        // Obtener intensidad de audio global (0-1)
        const audioIntensity = window.audioIntensity || 0;
        
        // Si no hay interacción del usuario, aplicar auto-rotación
        if (!isDragging && Math.abs(velocityX) < 1.5 && Math.abs(velocityY) < 1.5) {
            // Variar ligeramente las velocidades para crear un movimiento más natural
            // (velocidad base aumentada significativamente)
            autoRotateY = Math.sin(timestamp * 0.0001) * 0.06 + 0.5;
            autoRotateX = Math.cos(timestamp * 0.00015) * 0.05 + 0.25;
            
            // Calcular velocidad base con intensidad de audio
            const baseSpeed = settings.autoRotateSpeed;
            const audioMultiplier = 1 + (audioIntensity * 2); // 1x a 3x velocidad basada en audio
            const effectiveSpeed = baseSpeed * audioMultiplier;
            
            // Asegurar velocidad mínima para mantener la rotación continua (umbral más alto)
            if (Math.abs(velocityX) < 0.4) velocityX += autoRotateY * effectiveSpeed;
            if (Math.abs(velocityY) < 0.3) velocityY += autoRotateX * effectiveSpeed;
        }
    };
    
    /**
     * Actualiza la rotación basada en la velocidad actual
     * @param {number} deltaTime - Tiempo desde el último frame en segundos
     */
    const updateRotation = (deltaTime) => {
        // Factor de velocidad para ajustar la sensibilidad de rotación
        const rotationFactor = 6.0;
        
        // Aplicar rotación basada en la velocidad
        rotateY += velocityX * deltaTime * rotationFactor;
        rotateX += velocityY * deltaTime * rotationFactor;
    };
    
    /**
     * Actualiza los efectos visuales basados en la velocidad
     */
    const updateVisualEffects = () => {
        const currentSpeed = Math.hypot(velocityX, velocityY);
        const audioIntensity = window.audioIntensity || 0;
        let dynamicSeparation = 1; // Separación por defecto
        
        // Permitir efectos incluso durante animación de doble clic cuando el usuario arrastra
        if ((isDragging || !isDoubleClickAnimating) && currentSpeed > 0.05) {
            dynamicSeparation = Math.min(
                1 + (currentSpeed * settings.separationSensitivity), 
                settings.separationMultiplier
            );
        }
        
        // Aumentar separación basada en intensidad de audio
        if (audioIntensity > 0.1) {
            dynamicSeparation *= (1 + audioIntensity * 0.5); // Hasta 1.5x separación con audio fuerte
        }
        
        // Actualizar la propiedad CSS para el efecto de separación
        docStyle.setProperty('--separation-multiplier', dynamicSeparation);
    };
    
    /**
     * Actualiza la transformación CSS de la pila de tarjetas
     */
    const updateCardTransform = () => {
        cardStack.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    };
    
    // ===== MANEJADORES DE EVENTOS DE RATÓN =====
    
    /**
     * Maneja el evento de presionar el botón del ratón
     * @param {MouseEvent} e - Evento del ratón
     */
    const handleMouseDown = (e) => {
        // Permitimos arrastrar incluso durante la animación de doble clic
        // (Se eliminó la comprobación isDoubleClickAnimating)

        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        
        // Detener cualquier animación en curso de rotación automática
        // pero no cancelar si hay una animación de doble clic en curso
        if (!isDoubleClickAnimating) {
            cancelAnimationFrame(animationId);
        }
        
        // Prevenir comportamiento por defecto (selección de texto, etc.)
        e.preventDefault();
    };
    
    /**
     * Handles mouse movement during drag
     */
    const handleMouseMove = (e) => {
        // Solo procesar movimiento si estamos arrastrando
        if (!isDragging) return;
        
        // Si estamos en una animación de doble clic, seguimos permitiendo el control por arrastre
        // pero señalamos que el usuario ha tomado el control
                // Calcular el movimiento y el tiempo transcurrido
                const now = performance.now();
                const deltaTime = Math.min((now - lastTime) / 1000, 0.1); // Limitar deltaTime para evitar saltos
                
                // Calcular la velocidad basada en el movimiento del ratón
                const moveX = e.clientX - startX;
                const moveY = e.clientY - startY;
                
                if (deltaTime > 0) {
                    // Calcular la velocidad basada en el movimiento del ratón
                    const newVelocityX = (moveX - (lastMoveX || 0)) * settings.rotationSensitivity * 0.8 / deltaTime;
                    const newVelocityY = (moveY - (lastMoveY || 0)) * settings.rotationSensitivity * 0.8 / deltaTime;
                    
                    // Aplicar la nueva velocidad con suavizado
                    velocityX = velocityX * 0.7 + newVelocityX * 0.3;
                    velocityY = velocityY * 0.7 + newVelocityY * 0.3;
                    
                    // Limitar la velocidad máxima
                    const currentSpeed = Math.sqrt(velocityX * velocityX + velocityY * velocityY);
                    if (currentSpeed > settings.maxVelocity) {
                        const ratio = settings.maxVelocity / currentSpeed;
                        velocityX *= ratio;
                        velocityY *= ratio;
                    }
                    
                    // Aplicar rotación basada en el movimiento del ratón
                    rotateY = moveX * settings.mouseResponse * 0.5;
                    rotateX = -moveY * settings.mouseResponse * 0.5; // Negativo para movimiento natural
                    
                    // Guardar la última posición para el próximo movimiento
                    lastMoveX = moveX;
                    lastMoveY = moveY;
                    
                    // Update the transformation
                    cardStack.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
                    
                    // Separación de capas deshabilitada
                }
                
                lastTime = now;
            };
            
            /**
             * Handles mouse up to end dragging
             */
            const handleMouseUp = () => {
                if (!isDragging) return;
                isDragging = false;
                
                // Limpiar las últimas posiciones de movimiento
                lastMoveX = 0;
                lastMoveY = 0;
                
                // Aplicar la rotación actual y permitir que la física maneje la transición
                cardStack.style.transition = 'none';
                lastTime = performance.now();
                
                // Asegurarnos de que la animación continúe siempre
                cancelAnimationFrame(animationId);
                animationId = requestAnimationFrame(animate);
                
                // Si la velocidad es muy baja, dar un pequeño impulso para mantener el movimiento
                if (Math.abs(velocityX) < 0.368 && Math.abs(velocityY) < 0.368) {
                    velocityX = autoRotateY * settings.autoRotateSpeed * 5; // Dar impulso inicial
                    velocityY = autoRotateX * settings.autoRotateSpeed * 5;
                }
                
                // Programar reactivación del seguimiento después de la inactividad
                if (mouseFollowTimeout) clearTimeout(mouseFollowTimeout);
                mouseFollowTimeout = setTimeout(() => {
                    isMouseFollowingEnabled = true;
                }, settings.followMouseDelay);
            };
            
            // ===== MANEJADORES DE EVENTOS TÁCTILES =====
            
            /**
             * Maneja el inicio de toque en dispositivos táctiles
             * @param {TouchEvent} e - Evento táctil
             */
            const handleTouchStart = (e) => {
                if (e.touches.length !== 1) return; // Solo manejar un dedo
                
                isDragging = true;
                startX = e.touches[0].clientX;  // Posición X del toque
                startY = e.touches[0].clientY;  // Posición Y del toque
                
                // Configuración similar a handleMouseDown
                cardStack.style.transition = 'none';
                cancelAnimationFrame(animationId);
                
                // Prevenir comportamiento por defecto (desplazamiento, zoom, etc.)
                e.preventDefault();
            };
            
            /**
             * Handles touch movement (similar to mouse move but for touch)
             */
            const handleTouchMove = (e) => {
                if (!isDragging) return;
                
                // Calculate movement delta for first touch
                const moveX = e.touches[0].clientX - startX;
                const moveY = e.touches[0].clientY - startY;
                
                // Calculate time delta for velocity
                const now = performance.now();
                const deltaTime = (now - lastTime) / 1000;
                
                if (deltaTime > 0) {
                    // Calculate touch velocity with smoothing
                    const touchVelocityX = moveX * settings.touchResponse * 2.0;
                    const touchVelocityY = moveY * settings.touchResponse * 2.0;
                    
                    // Smoothly interpolate to target touch velocity
                    velocityX += (touchVelocityX - velocityX) * 0.25;
                    velocityY += (touchVelocityY - velocityY) * 0.25;
                    
                    // Apply rotation with touch-specific sensitivity and inertia
                    rotateY = moveX * settings.touchResponse;
                    rotateX = -moveY * settings.touchResponse;
                    
                    // Update transformation
                    cardStack.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
                    
                    // Separación de capas deshabilitada para pantallas táctiles
                }
                
                lastTime = now;
                e.preventDefault();
            };
            
            // ===== UTILITY FUNCTIONS =====
            
            /**
             * Handles double click to trigger a random animation
             */
            const handleDoubleClick = async () => {
                // Verificar si estamos en cooldown
                if (isDoubleClickAnimating || doubleClickTimeout) return;

                isDoubleClickAnimating = true;
                try {
                    // Establecer cooldown
                    if (doubleClickTimeout) clearTimeout(doubleClickTimeout);
                    doubleClickTimeout = setTimeout(() => {
                        isDoubleClickAnimating = false;
                        doubleClickTimeout = null;
                    }, DOUBLE_CLICK_COOLDOWN);

                    // Iniciar la animación pero permitir que el usuario mantenga control si arrastra
                    // Solo restablecer velocidad si no se está arrastrando actualmente
                    if (!isDragging) {
                        velocityX = velocityY = 0;
                        docStyle.setProperty('--separation-multiplier', '1');
                    }
                    
                    // Inicializar la clase de animaciones si no existe
                    if (!window.doubleClickAnimations) {
                        const { default: DoubleClickAnimations } = await import('./animations/doubleclick.js');
                        // Obtener los elementos de las tarjetas dentro del contenedor
                        const cardElements = cardStack.querySelectorAll('.card');
                        if (!cardElements || cardElements.length === 0) {
                            console.error('No se encontraron elementos .card dentro del cardStack');
                            return;
                        }
                        window.doubleClickAnimations = new DoubleClickAnimations(cardElements);
                        window.doubleClickAnimations.initializeAnimations();
                    }
                    
                    // Iniciar una animación aleatoria
                    await window.doubleClickAnimations.startRandomAnimation();
                } catch (error) {
                    console.error('Error en la animación de doble clic:', error);
                } finally {
                    // Solo restaurar la rotación automática si el usuario no está controlando manualmente
                    if (!isDragging) {
                        velocityX = autoRotateY * settings.autoRotateSpeed * 4.6;
                        velocityY = autoRotateX * settings.autoRotateSpeed * 4.6;
                        
                        // Reiniciar la animación continua
                        if (!animationId) {
                            lastTime = performance.now();
                            animationId = requestAnimationFrame(animate);
                        }
                    }
                    
                    if (doubleClickTimeout) {
                        clearTimeout(doubleClickTimeout);
                        doubleClickTimeout = null;
                        isDoubleClickAnimating = false;
                    }
                }
            };   
            // Configurar los manejadores de eventos
            setupEventListeners();
            
            // Iniciar el bucle de animación
            animationId = requestAnimationFrame(animate);
            
            /**
             * Función de compatibilidad (seguimiento deshabilitado)
             */
            function setupMouseFollowing() {
                // El seguimiento del puntero ha sido deshabilitado
            }
            
            /**
             * Configura todos los manejadores de eventos necesarios
             */
            function setupEventListeners() {
                // Eventos de ratón
                container.addEventListener('mousedown', handleMouseDown);
                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', handleMouseUp);        
                
                // Eventos especiales
                container.addEventListener('dblclick', (e) => {
                    // Prevenir el comportamiento por defecto del doble clic
                    e.preventDefault();
                    handleDoubleClick();
                });
                container.addEventListener('contextmenu', handleContextMenu);
            }
            
            /**
             * Maneja el evento de clic derecho para prevenir el menú contextual
             * @param {Event} e - Evento de contexto
             */
            function handleContextMenu(e) {
                e.preventDefault();
            }
        });