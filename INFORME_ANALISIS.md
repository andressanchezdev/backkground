# WALLPAPAR: análisis final y plan de mejoras

Fecha: 2026-12-20

**Alcance:** lectura del código y pruebas en el navegador. No se ejecutó en Electron. El audio no se probó.
**Cambio hecho:** solo se quitó una llave sobrante en `js/main.js` (sin commit ni push). Sin ella no cargaba nada de `main.js`.

## Conclusión
El efecto visual funciona y es una buena base. Antes de agregar funciones conviene ordenar tres cosas: hay varios sistemas moviendo los mismos discos a la vez, el audio deshace el 3D, y la configuración no tiene un lugar único. Si se agregan funciones encima de esto, los fallos se multiplican.

## 1. Funciones actuales

| Función | Dónde | Estado |
|---|---|---|
| Giro automático | `js/cards/360.js` | Funciona |
| Arrastre con ratón | `360.js` | Funciona, con salto al empezar |
| Toque táctil | `360.js` | Escrito, nunca se conecta |
| Separación de capas por velocidad o audio | `360.js` | No hace nada |
| 20 temas | `cards.js`, `themes.json` | Funcionan |
| Recordar el tema | `main.js` | Funciona a medias |
| 6 animaciones con doble clic | `doubleclick.js` | Funcionan, se lanzan dos a la vez |
| Audio reactivo | `main.js` | Sin probar, con fallos visibles en el código |
| Notificaciones | `main.js` | Escritas |
| Menú de escritorio | `main.js` (raíz) | Sin probar |
| Controles de ventana | `preload.js`, `main.js` | Los botones no existen en la página |

## 2. Errores

"Comprobado" significa visto en el navegador. "Código" significa deducido al leerlo.

### Graves
| # | Error | Evidencia | Solución |
|---|---|---|---|
| 1 | Un doble clic lanza dos animaciones (en la prueba: Espiral y Acordeón). Hay un manejador en `360.js` y otro en `main.js`, con instancias distintas | Comprobado | Un solo manejador y una sola instancia |
| 2 | El audio reescribe el `transform` de cada disco y se pierde la profundidad 3D (`applyAudioVibration`) | Código | Aplicar el audio a la pila o mediante variables CSS |
| 3 | El audio puede usar el micrófono: se pide con `video: false` (no válido) y no hay `setDisplayMediaRequestHandler` | Código | Capturar el audio del sistema desde Electron y quitar el recurso al micrófono |
| 4 | El giro no acelera con el audio: `autoRotateEnabled` no está en la configuración que se usa, así que `applyAutoRotate` sale siempre | Código | Una sola configuración |

### Medios
| # | Error | Evidencia | Solución |
|---|---|---|---|
| 5 | La separación de capas vale `NaN` (falta `separationSensitivity`) y además el CSS no usa esa variable | Comprobado el `NaN` | Definirla y usarla en `cards.css`, o borrar la función |
| 6 | Al empezar a arrastrar, la pila salta: pasó de unos 21°/42° a 0°/1° | Comprobado | Sumar el movimiento al ángulo inicial |
| 7 | Al abrir, el tema guardado se aplica pero el selector queda en `default` y no se muestra el nombre. "Aplicar Tema" del menú volvería a `default` | Comprobado el estado | Sincronizar selector y descripción al iniciar |
| 8 | `resetCards` cuenta cada disco dos veces (nadie marca `data-transition-ended`) y puede terminar antes de tiempo | Código | Un solo aviso de fin por disco |
| 9 | Las animaciones dejan tamaños fijos en píxeles en los discos | Comprobado | Limpiar los estilos al terminar |
| 10 | Los niveles de audio van de 0 a 255 pero se comparan con 0.3 y 0.2: casi cualquier sonido elige las animaciones de "bajos". `CUBE` y `PERSPECTIVE` no existen | Código | Normalizar de 0 a 1 |
| 11 | No hay toque táctil: `handleTouchStart` y `handleTouchMove` no se registran | Código | Usar eventos `pointer` |

### Menores
- `updateThemeDescription`: el `catch` usa una variable fuera de su alcance.
- `preload.js` expone `set-wallpaper-mode` y `get-system-info`, que no existen.
- El botón de audio busca `.app-nav`, que no está en la página.
- Los colores `bottom1` a `bottom10` se asignan en orden inverso (`cards.js`). Puede ser intencional por simetría: confirmar.
- Temas `auroraBorealis` y `auroraBoreal` casi duplicados; errata en `amanezerDesértico`.
- `package.json` repite `devDependencies`.
- `src/cards.html` es una segunda copia de los discos.

## 3. Mejoras de estructura
1. **Un motor de animación:** un solo bucle que combine giro, arrastre, audio y animaciones. Resuelve los errores 1, 2, 4 y 9.
2. **Un archivo de configuración:** velocidad, tamaño, separación, tema y sensibilidad, guardado en disco.
3. **Dividir `js/main.js`** (unas 1.400 líneas): `audio`, `temas`, `notificaciones`, `ui`, `app`.
4. **Generar los discos desde código**, para poder cambiar la cantidad.
5. **Borrar código muerto:** la configuración duplicada de `360.js`, `canStartThemeAnimation`, los escuchas entre pestañas y mensajes.
6. **Pruebas básicas** para temas y lógica de audio, y un README real.

## 4. Lo que falta para el escritorio

| Tema | Qué definir o hacer |
|---|---|
| Fondo real | Elegir cómo poner la ventana detrás de los iconos. En Windows suele requerir un módulo nativo (técnica `WorkerW`). Es el mayor riesgo técnico: probarlo primero |
| Interacción | Detrás de los iconos, la ventana normalmente no recibe clics. Decidir si habrá un "modo interactivo" |
| Menú | Sin ventana visible hace falta un icono en la bandeja |
| Consumo | Pausar con pantalla completa, sesión bloqueada o batería; limitar cuadros por segundo |
| Varios monitores | Uno, todos o configurable |
| Inicio con Windows | `app.setLoginItemSettings` |
| Sin internet | Incluir GSAP, fuentes e iconos dentro de la app (o quitar GSAP e iconos si no se usan) |
| Seguridad | Política CSP, una sola instancia, actualizar dependencias (31 vulnerabilidades, 2 críticas) |
| Carga de temas | Verificar que `fetch` de `themes.json` funciona con `file://` en Electron |
| Instalador | Iconos, firma de código, actualizaciones |
| macOS | El plan lo menciona; el fondo y el audio del sistema son distintos. Recomiendo dejarlo para después |

## 5. Orden recomendado
1. **Estabilizar:** errores 1, 5, 6, 7, 8 y 9.
2. **Reordenar:** motor único y configuración única.
3. **Audio:** errores 2, 3, 4 y 10.
4. **Escritorio:** prueba del fondo real y, si funciona, bandeja, consumo y monitores.
5. **Funciones nuevas** y después instalador.

Los pasos 1 a 3 se pueden hacer y probar en el navegador, sin instalar nada. La captura de audio del sistema se confirma al final en Electron.

## 6. Funciones nuevas: ideas y lo que hay que detallar
Ideas: panel de ajustes, editor de temas propios, cambio automático de tema por hora, formas distintas al círculo, imagen propia de fondo, atajos de teclado, reloj o información del equipo.

Para cada función que quieras integrar conviene definir: qué hace, cómo se activa, qué se guarda, y si debe funcionar estando como fondo de pantalla.
