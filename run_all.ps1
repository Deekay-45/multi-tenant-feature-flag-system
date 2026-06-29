# run_all.ps1

# Get script root directory
$ScriptDir = Split-Path -Parent -Path $MyInvocation.MyCommand.Definition
if ([string]::IsNullOrEmpty($ScriptDir)) {
    $ScriptDir = Get-Location
}

Write-Host "Installing Node.js dependencies..."
npm --prefix "$ScriptDir/backend" install

Write-Host "Starting Unified Node.js Server (Backend + Frontends)..."
Start-Process powershell -WorkingDirectory "$ScriptDir/backend" -ArgumentList "-NoExit", "-Command", "npm start"

Write-Host "Server is starting!"
Write-Host "-------------------------------------------"
Write-Host "Super Admin Portal: http://localhost:8000/super-admin/"
Write-Host "Org Admin Portal:   http://localhost:8000/org-admin/"
Write-Host "End User Portal:    http://localhost:8000/user/"
Write-Host "-------------------------------------------"
Write-Host "To stop the server, close the new PowerShell window."


