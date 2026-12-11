# Activates Bloom's project-local tool environment (Node equivalent of a Python venv).
# Usage (from the bloom folder):   . .\activate.ps1      Deactivate with:   deactivate
$root = $PSScriptRoot
$venv = Join-Path $root '.venv'
foreach ($dir in 'npm-cache', 'npm-global', 'config') {
  New-Item -ItemType Directory -Force (Join-Path $venv $dir) | Out-Null
}

$global:BLOOM_OLD_ENV = @{
  PATH = $env:PATH; npm_config_cache = $env:npm_config_cache; npm_config_prefix = $env:npm_config_prefix
  XDG_CONFIG_HOME = $env:XDG_CONFIG_HOME; BLOOM_VENV = $env:BLOOM_VENV
}

$env:BLOOM_VENV = $venv
# npm downloads and `npm install -g` go into .venv instead of your user profile
$env:npm_config_cache = Join-Path $venv 'npm-cache'
$env:npm_config_prefix = Join-Path $venv 'npm-global'
# Tool config/logins (e.g. firebase login) are stored in .venv\config
$env:XDG_CONFIG_HOME = Join-Path $venv 'config'
# Project binaries (vite, firebase, oxlint) and global installs are on PATH
$env:PATH = "$(Join-Path $root 'node_modules\.bin');$($env:npm_config_prefix);$($env:PATH)"

function global:deactivate {
  foreach ($k in $global:BLOOM_OLD_ENV.Keys) { Set-Item "env:$k" -Value $global:BLOOM_OLD_ENV[$k] -ErrorAction SilentlyContinue }
  foreach ($k in $global:BLOOM_OLD_ENV.Keys) { if (-not $global:BLOOM_OLD_ENV[$k]) { Remove-Item "env:$k" -ErrorAction SilentlyContinue } }
  Remove-Variable BLOOM_OLD_ENV -Scope Global
  Remove-Item function:\deactivate
  Remove-Item function:\prompt -ErrorAction SilentlyContinue
  Set-Item function:\prompt -Value $global:BLOOM_OLD_PROMPT
}

$global:BLOOM_OLD_PROMPT = (Get-Item function:\prompt).ScriptBlock
function global:prompt { "(bloom) " + (& $global:BLOOM_OLD_PROMPT) }

Write-Host "Bloom environment active (Node $(node -v)). Type 'deactivate' to exit." -ForegroundColor Magenta
