# Avisa cuando se pulsa o suelta el boton principal SOBRE EL ESCRITORIO.
# No lee el teclado ni los clics hechos en otras ventanas.
param([int]$ParentId)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Mouse {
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
while ($true) {
    $now = ([Mouse]::GetAsyncKeyState($button) -band 0x8000) -ne 0
    if ($now -ne $pressed) {
        $pressed = $now
        $p = New-Object Mouse+POINT
        [void][Mouse]::GetCursorPos([ref]$p)
        if ($now -and [Mouse]::OnDesktop($p)) { $sent = $true; [Console]::Out.WriteLine("D $($p.X) $($p.Y)") }
        elseif (-not $now -and $sent) { $sent = $false; [Console]::Out.WriteLine("U $($p.X) $($p.Y)") }
    }
    Start-Sleep -Milliseconds 20
    # Termina solo si la app ya no existe.
    if (++$ticks % 100 -eq 0 -and -not (Get-Process -Id $ParentId -ErrorAction SilentlyContinue)) { break }
}
