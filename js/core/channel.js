// Canal entre el panel y el fondo (mismo origen: iframe o ventanas de Electron).
export const openChannel = () => new BroadcastChannel('wallpapar');
