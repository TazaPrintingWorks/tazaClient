# I stop every Node process currently listening on port 5000 before a clean local start.
$connections = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue
if (-not $connections) {
  Write-Host "No process is listening on port 5000."
  exit 0
}

$pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($pid in $pids) {
  Write-Host "Stopping PID $pid..."
  Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
}

Start-Sleep -Milliseconds 500
Write-Host "Port 5000 is ready."
