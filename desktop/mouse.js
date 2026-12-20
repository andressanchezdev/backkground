// Proceso auxiliar que informa los clics hechos sobre el escritorio.
const { spawn } = require('child_process');
const readline = require('readline');
const path = require('path');

const SCRIPT = path.join(__dirname, 'mouse.ps1').replace('app.asar', 'app.asar.unpacked');

function watchDesktopClicks(onEvent, onCovered = () => {}) {
  const child = spawn('powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-ParentId', String(process.pid)],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  child.on('error', (error) => console.error('No se pudieron leer los clics:', error.message));
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    const [kind, x, y] = line.trim().split(' ');
    if (kind === 'F') onCovered(x === '0' ? null : { x: Number(x), y: Number(y) });
    if (kind === 'D' || kind === 'U') onEvent({ down: kind === 'D', x: Number(x), y: Number(y) });
  });
  return () => child.kill();
}

module.exports = { watchDesktopClicks };
