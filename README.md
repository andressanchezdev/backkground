# WALLPAPAR

Fondo animado: una pila de discos 3D con 20 temas, animaciones y audio reactivo.

## Probar en el navegador (sin instalar nada)

    python -m http.server 8765 --bind 127.0.0.1

Abrir http://127.0.0.1:8765

## Escritorio

    npm ci
    npm start

## Pruebas

    npm test

## Dos piezas

- **Fondo** (`wallpaper.html`): solo el efecto. En Windows queda detrás de los iconos, una ventana por monitor.
- **Panel de control** (`index.html`): tema y parámetros, con vista previa. También se abre desde el icono de la bandeja.

Sobre el escritorio: doble clic lanza una animación y mantener pulsado cerca de la pila separa los discos. El cursor cercano los atrae.
Para eso un proceso auxiliar (`desktop/mouse.ps1`) lee la posición y el botón principal solo cuando se pulsa sobre el escritorio.

Las animaciones se lanzan solas con los golpes de la música o cada cierto tiempo.

## Audio

La app de escritorio escucha solo la salida de audio del equipo (música, videos). No usa el micrófono y lo tiene bloqueado.
La vista previa del navegador usa música simulada.

## Pendiente

Probar en Electron, pausa con apps a pantalla completa, firma del instalador, actualización de dependencias y macOS.

## Estilos (pestaña Estilo)

- **Figura:** gusano, espiral, abanico o abanico redondo.
- **Tarjetas:** círculo, cuadrado suave, neón cuadrado, neón círculo o simbionte líquido. En el simbionte, *Forma del simbionte* mezcla la masa libre (0) con la figura (1).
- **Fondo:** liso, metal pulido, cepillado, satinado o anodizado, con brillo y granulado.

El fondo de un monitor se pausa cuando la ventana activa está maximizada o a pantalla completa en él, y con la sesión bloqueada.

Si la ruta del proyecto es muy larga, `electron-builder` falla: compila desde una copia en una ruta corta.
