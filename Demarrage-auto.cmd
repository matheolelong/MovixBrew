@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$p=Join-Path ([Environment]::GetFolderPath('Startup')) 'Movix Salon.lnk'; if(Test-Path -LiteralPath $p){Remove-Item -LiteralPath $p;Write-Host 'Demarrage desactive'}else{$s=(New-Object -ComObject WScript.Shell).CreateShortcut($p);$s.TargetPath=(Resolve-Path '.\Lancer.cmd').Path;$s.WorkingDirectory=(Get-Location).Path;$s.WindowStyle=7;$s.Save();Write-Host 'Demarrage active'}"
pause
