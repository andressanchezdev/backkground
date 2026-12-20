# Avisa cuando se pulsa o suelta el boton principal SOBRE EL ESCRITORIO.
# Tambien avisa si la ventana activa tapa un monitor, para pausar su fondo.
# No lee el teclado, ni titulos, ni los clics hechos en otras ventanas.
param([int]$ParentId)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Mouse {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [StructLayout(LayoutKind.Sequential)] public struct INFO { public int Size; public RECT Monitor, Work; public uint Flags; }
    [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref INFO i);
    // Centro del monitor tapado por la ventana activa (maximizada o a pantalla completa), o "0".
    public static string Covered() {
        var h = GetForegroundWindow();
        if (h == IntPtr.Zero || IsIconic(h)) return "0";
        var name = new StringBuilder(64);
        GetClassName(h, name, 64);
        var c = name.ToString();
        if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return "0";
        var i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        RECT r;
        if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref i) || !GetWindowRect(h, out r)) return "0";
        var m = i.Monitor;
        bool full = r.L <= m.L && r.T <= m.T && r.R >= m.R && r.B >= m.B;
        if (!full && !IsZoomed(h)) return "0";
        return ((m.L + m.R) / 2) + " " + ((m.T + m.B) / 2);
    }
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
    public static bool OnDesktop(POINT p) {
        var name = new StringBuilder(64);
        GetClassName(GetAncestor(WindowFromPoint(p), 2), name, 64);
        return name.ToString() == "Progman" || name.ToString() == "WorkerW";
    }
}
'@
[void][Mouse]::SetProcessDpiAwarenessContext([IntPtr](-4))
# Con botones invertidos (zurdos), el principal es el derecho.
$button = if ([Mouse]::GetSystemMetrics(23)) { 2 } else { 1 }
$pressed = $false
$sent = $false
$ticks = 0
$covered = '0'
while ($true) {
    $now = ([Mouse]::GetAsyncKeyState($button) -band 0x8000) -ne 0
    if ($now -ne $pressed) {
        $pressed = $now
        $p = New-Object Mouse+POINT
        [void][Mouse]::GetCursorPos([ref]$p)
        if ($now -and [Mouse]::OnDesktop($p)) { $sent = $true; [Console]::Out.WriteLine("D $($p.X) $($p.Y)") }
        elseif (-not $now -and $sent) { $sent = $false; [Console]::Out.WriteLine("U $($p.X) $($p.Y)") }
    }
    if ($ticks % 25 -eq 0) {
        $now2 = [Mouse]::Covered()
        if ($now2 -ne $covered) { $covered = $now2; [Console]::Out.WriteLine("F $covered") }
    }
    Start-Sleep -Milliseconds 20
    # Termina solo si la app ya no existe.
    if (++$ticks % 100 -eq 0 -and -not (Get-Process -Id $ParentId -ErrorAction SilentlyContinue)) { break }
}
