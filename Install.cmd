@echo off
setlocal
set "METRONOM_SOURCE=%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; try { $dest=Join-Path $env:LOCALAPPDATA 'MetronomDPDG'; New-Item -ItemType Directory -Path $dest -Force | Out-Null; Copy-Item -LiteralPath (Join-Path $env:METRONOM_SOURCE 'index.html') -Destination (Join-Path $dest 'index.html') -Force; $shell=New-Object -ComObject WScript.Shell; $shortcut=$shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Metronom DPDG.lnk')); $shortcut.TargetPath=Join-Path $dest 'index.html'; $shortcut.WorkingDirectory=$dest; $shortcut.Save(); Write-Host 'Installed. Open Metronom DPDG on your desktop.' } catch { Write-Host $_.Exception.Message; exit 1 }"
if errorlevel 1 (echo Installation failed.)
pause
