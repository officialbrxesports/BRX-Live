# BRX Live - Step 1: tools install (Windows). Dobara chalana safe hai.
$ErrorActionPreference = "Stop"

function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
}
function Install-App($id) {
  winget install -e --id $id --accept-source-agreements --accept-package-agreements
  Refresh-Path
}

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  throw "winget nahi mila. Microsoft Store se 'App Installer' install/update karo."
}

if (Get-Command git -ErrorAction SilentlyContinue) { "Git: pehle se hai" } else { Install-App "Git.Git" }

# Node 22.13+, 24.3+ ya 26+ chahiye
$ok = $false
if (Get-Command node -ErrorAction SilentlyContinue) {
  $v = [version]((node -v).TrimStart("v"))
  $ok = ($v.Major -ge 26) -or ($v.Major -eq 24 -and $v.Minor -ge 3) -or ($v.Major -eq 22 -and $v.Minor -ge 13)
}
if ($ok) { "Node: $(node -v) theek hai" } else { Install-App "OpenJS.NodeJS.LTS" }

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw "VS Code band karke dobara kholo, phir script chalao." }
npm.cmd install -g pnpm@12
if ($LASTEXITCODE -ne 0) { throw "pnpm install fail hua." }
Refresh-Path

# VS Code terminal mein pnpm/npm chalne ke liye (sirf current user)
try { Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force } catch { "Execution policy note: $_" }

""
"Versions:"
git --version
node -v
pnpm.cmd -v
"DONE. Ab VS Code poora band karke dobara kholo, phir script 2 chalao."
