# Coloca una ventana detras de los iconos del escritorio de Windows.
param([long]$Handle, [int]$X, [int]$Y, [int]$Width, [int]$Height)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Desk {
    public delegate bool EnumProc(IntPtr h, IntPtr p);
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string c, string t);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr p);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetLong(IntPtr h, int i);
    [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetLong(IntPtr h, int i, IntPtr v);
    [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref POINT p);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
}
'@

[void][Desk]::SetProcessDpiAwarenessContext([IntPtr](-4))
$zero = [IntPtr]::Zero
$window = [IntPtr]$Handle
$progman = [Desk]::FindWindow('Progman', [NullString]::Value)
if ($progman -eq $zero) { throw 'No se encontro el escritorio' }
$result = $zero
# Pide al Explorador que cree la capa de fondo.
[void][Desk]::SendMessageTimeout($progman, 0x052C, [IntPtr]0xD, [IntPtr]1, 0, 1000, [ref]$result)

$icons = [Desk]::FindWindowEx($progman, $zero, 'SHELLDLL_DefView', [NullString]::Value)
if ($icons -ne $zero) {
    # Windows 11 24H2 o posterior: iconos y fondo son hijos de Progman.
    $mode = 'raised'
    $parent = $progman
    $style = [Desk]::GetLong($window, -16).ToInt64()
    $style = ($style -band (-bnot 0x80000000L)) -bor 0x40000000L   # WS_POPUP -> WS_CHILD
    [void][Desk]::SetLong($window, -16, [IntPtr]$style)
    $ex = [Desk]::GetLong($window, -20).ToInt64() -bor 0x80000L    # WS_EX_LAYERED
    [void][Desk]::SetLong($window, -20, [IntPtr]$ex)
    [void][Desk]::SetLayeredWindowAttributes($window, 0, 255, 2)
    $after = $icons
} else {
    # Disposicion clasica: la capa WorkerW que sigue a la de los iconos.
    $mode = 'classic'
    $script:worker = $zero
    $find = [Desk+EnumProc]{ param($h, $p)
        if ([Desk]::FindWindowEx($h, [IntPtr]::Zero, 'SHELLDLL_DefView', [NullString]::Value) -ne [IntPtr]::Zero) {
            $script:worker = [Desk]::FindWindowEx([IntPtr]::Zero, $h, 'WorkerW', [NullString]::Value)
        }
        return $true
    }
    [void][Desk]::EnumWindows($find, $zero)
    if ($script:worker -eq $zero) { throw 'No se encontro la capa WorkerW' }
    $parent = $script:worker
    $after = $zero
}

[void][Desk]::SetParent($window, $parent)
if ([Desk]::GetAncestor($window, 1) -ne $parent) { throw 'Windows no permitio anclar la ventana' }
$point = New-Object Desk+POINT
$point.X = $X; $point.Y = $Y
[void][Desk]::ScreenToClient($parent, [ref]$point)
# SWP_NOACTIVATE | SWP_SHOWWINDOW
[void][Desk]::SetWindowPos($window, $after, $point.X, $point.Y, $Width, $Height, 0x50)
Write-Output "ok $mode"
