$ErrorActionPreference = "Stop"
$racine = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force -Path "$racine\.claude" | Out-Null
Copy-Item -Recurse -Force "$PSScriptRoot\claude\*" "$racine\.claude\"
Copy-Item -Force "$PSScriptRoot\mcp.json" "$racine\.mcp.json"
Remove-Item -Recurse -Force $PSScriptRoot
Write-Host "Agents, skills, permissions et .mcp.json installés dans $racine"
