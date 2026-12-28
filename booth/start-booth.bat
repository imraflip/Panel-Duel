@echo off
rem Opens the booth in Google Chrome: the game on the main screen, the wall on the second screen.
rem Works offline. The part below #POWERSHELL is run by Windows PowerShell, which every Windows has.
setlocal
set "BOOTH_FILE=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression ((Get-Content -Raw -LiteralPath $env:BOOTH_FILE) -split '(?m)^#POWERSHELL\r?$')[1]"
if errorlevel 1 pause
exit /b

#POWERSHELL
$ErrorActionPreference = 'Stop'
trap { Write-Host "The booth did not start: $_"; exit 1 }

Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public struct Box { public int Left, Top, Right, Bottom; }
public static class Win {
  delegate bool Each(IntPtr window, IntPtr extra);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr extra);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, System.Text.StringBuilder text, int size);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Box box);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int w, int h, uint flags);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr key, IntPtr extra);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint flags, IntPtr extra);
  // Windows only lets a program change the front window right after a key press, so tap Alt first.
  public static void Front(IntPtr window) {
    if (GetForegroundWindow() == window) return;
    keybd_event(0x12, 0, 0, IntPtr.Zero);
    keybd_event(0x12, 0, 2, IntPtr.Zero);
    SetForegroundWindow(window);
  }
  // The game windows of one Chrome process.
  public static List<IntPtr> Games(int process) {
    var found = new List<IntPtr>();
    EnumWindows((window, extra) => {
      uint owner;
      GetWindowThreadProcessId(window, out owner);
      var text = new System.Text.StringBuilder(100);
      GetWindowText(window, text, 100);
      if (owner == process && IsWindowVisible(window) && text.ToString() == "Panel Duel") found.Add(window);
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
'@
# Real pixels, also when Windows scales the screen.
[void][Win]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms

$page = Join-Path (Split-Path (Split-Path $env:BOOTH_FILE)) 'dist\index.html'
if (-not (Test-Path -LiteralPath $page)) { throw "$page is missing." }
$url = ([Uri]$page).AbsoluteUri

$chrome = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | Where-Object { $_ } |
  ForEach-Object { Join-Path $_ 'Google\Chrome\Application\chrome.exe' } |
  Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $chrome) { throw 'Google Chrome is not installed.' }

# One profile for both windows: the wall reads the matches the game saves.
$profileFolder = "$env:LOCALAPPDATA\PanelDuel\booth"
# Chrome keeps this file only while the profile is open.
if (Test-Path -LiteralPath "$profileFolder\lockfile") {
  throw 'It is already open. Close both windows with Alt+F4, then start again.'
}
$flags = @(
  "`"--user-data-dir=$profileFolder`"", '--no-first-run', '--no-default-browser-check',
  '--hide-crash-restore-bubble', '--disable-background-networking', '--disable-component-update'
)

$screens = [System.Windows.Forms.Screen]::AllScreens
$main = ($screens | Where-Object { $_.Primary } | Select-Object -First 1).Bounds
$second = ($screens | Where-Object { -not $_.Primary } | Select-Object -First 1).Bounds

$script:browser = $null
$script:placed = @()

function Test-Fills($window, $screen) {
  $box = New-Object Box
  [void][Win]::GetWindowRect($window, [ref]$box)
  # Chrome can leave one pixel free when another window is in front.
  return $box.Left -eq $screen.Left -and $box.Top -eq $screen.Top -and
    $box.Right -eq $screen.Right -and [Math]::Abs($box.Bottom - $screen.Bottom) -le 1
}

# Chrome ignores --window-position for the second window of a profile, so move each window, then press F11 in it.
function Open-Window($name, $address, $screen) {
  $started = Start-Process $chrome -ArgumentList ($flags + "`"--app=$address`"") -PassThru
  if (-not $script:browser) { $script:browser = $started }
  $window = $null
  for ($i = 0; $i -lt 100 -and -not $window; $i++) {
    Start-Sleep -Milliseconds 200
    if ($script:browser.HasExited) { throw 'Chrome closed again.' }
    $window = [Win]::Games($script:browser.Id) | Where-Object { $script:placed -notcontains $_ } | Select-Object -First 1
  }
  if (-not $window) { throw "The $name window did not open." }
  $script:placed += $window
  $w = [int]($screen.Width * 0.7)
  $h = [int]($screen.Height * 0.7)
  $x = $screen.Left + [int](($screen.Width - $w) / 2)
  $y = $screen.Top + [int](($screen.Height - $h) / 2)
  [void][Win]::SetWindowPos($window, [IntPtr]::Zero, $x, $y, $w, $h, 0x14)
  # Chrome ignores F11 in a window that is not in front, so bring it there, and try again if something took over.
  for ($try = 0; $try -lt 4; $try++) {
    [Win]::Front($window)
    Start-Sleep -Milliseconds 500
    # F11 down and up.
    [void][Win]::PostMessage($window, 0x100, [IntPtr]0x7A, [IntPtr]0x570001)
    [void][Win]::PostMessage($window, 0x101, [IntPtr]0x7A, [IntPtr]0xC0570001L)
    for ($i = 0; $i -lt 10; $i++) {
      Start-Sleep -Milliseconds 200
      if (Test-Fills $window $screen) { Write-Host "The $name is full screen."; return }
    }
  }
  Write-Host "The $name is open but not full screen. Drag it to its screen, click it and press F11."
  $script:manual = $true
}

$script:manual = $false
if (-not $second) {
  Write-Host 'Only one screen found, so the wall is behind the game (Alt+Tab shows it).'
  Write-Host 'For two screens: press Windows+P, choose Extend, close both windows and start again.'
  $second = $main
  $script:manual = $true
}
# The game opens last, so it gets the keyboard.
Open-Window 'wall' "$url#wall" $second
Open-Window 'game' $url $main
if ($script:manual) { exit 1 }
