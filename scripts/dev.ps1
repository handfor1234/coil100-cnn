# Lance l'API (port 8766) et l'interface (http://127.0.0.1:5181). Depuis la racine du projet : .\scripts\dev.ps1
$root = Split-Path -Parent $PSScriptRoot
Start-Process -WorkingDirectory $root -FilePath "$root\.venv\Scripts\python.exe" -ArgumentList "-m", "uvicorn", "api.main:app", "--port", "8766"
Start-Process -WorkingDirectory "$root\web" -FilePath "npm.cmd" -ArgumentList "run", "dev"
Write-Host "Interface : http://127.0.0.1:5181"
