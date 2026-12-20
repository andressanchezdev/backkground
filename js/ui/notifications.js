export function notify(message, type = 'info', duration = 2500) {
    const item = document.createElement('div');
    item.className = `notification ${type}`;
    item.textContent = message;
    document.getElementById('notifications').replaceChildren(item);
    setTimeout(() => item.remove(), duration);
}
