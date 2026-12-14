param(
    [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot),
    [switch]$Persist
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js não foi encontrado no PATH."
}

$username = Read-Host "Usuário autorizado"
if ([string]::IsNullOrWhiteSpace($username)) {
    throw "O usuário não pode ser vazio."
}

$securePassword = Read-Host "Senha" -AsSecureString
$passwordPointer = [IntPtr]::Zero
$plainPassword = $null

try {
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)

    Push-Location $ProjectRoot
    try {
        $hash = $plainPassword | node --experimental-strip-types --input-type=module -e "import { hashPassword } from './src/lib/auth-crypto.ts'; import fs from 'node:fs'; const password = fs.readFileSync(0, 'utf8').trimEnd(); process.stdout.write(hashPassword(password));"
    }
    finally {
        Pop-Location
    }

    if ([string]::IsNullOrWhiteSpace($hash)) {
        throw "Não foi possível gerar o hash da senha."
    }

    $userObject = [PSCustomObject]@{
        username = $username
        passwordHash = $hash.Trim()
    }
    $env:MVP_AUTH_USERS = ConvertTo-Json -InputObject @($userObject) -Compress

    $secretBytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $random.GetBytes($secretBytes)
    }
    finally {
        $random.Dispose()
    }
    $env:MVP_AUTH_SESSION_SECRET = [Convert]::ToBase64String($secretBytes)
    $env:MVP_AUTH_SESSION_TTL_SECONDS = "28800"
    $env:MVP_AUTH_RATE_LIMIT_WINDOW_SECONDS = "900"
    $env:MVP_AUTH_RATE_LIMIT_MAX_ATTEMPTS = "5"

    if ($Persist) {
        $envPath = Join-Path $ProjectRoot ".env.local"
        $existingLines = New-Object 'System.Collections.Generic.List[string]'
        if (Test-Path -LiteralPath $envPath) {
            foreach ($line in [System.IO.File]::ReadAllLines($envPath)) {
                [void]$existingLines.Add($line)
            }
        }

        $values = [ordered]@{
            MVP_AUTH_USERS = $env:MVP_AUTH_USERS
            MVP_AUTH_SESSION_SECRET = $env:MVP_AUTH_SESSION_SECRET
            MVP_AUTH_SESSION_TTL_SECONDS = $env:MVP_AUTH_SESSION_TTL_SECONDS
            MVP_AUTH_RATE_LIMIT_WINDOW_SECONDS = $env:MVP_AUTH_RATE_LIMIT_WINDOW_SECONDS
            MVP_AUTH_RATE_LIMIT_MAX_ATTEMPTS = $env:MVP_AUTH_RATE_LIMIT_MAX_ATTEMPTS
        }

        foreach ($name in $values.Keys) {
            $persistedValue = [string]$values[$name]
            if ($name -eq "MVP_AUTH_USERS") {
                $persistedValue = $persistedValue.Replace([string][char]36, "\$([char]36)")
            }
            $line = "$name='$persistedValue'"
            $found = $false
            for ($index = 0; $index -lt $existingLines.Count; $index++) {
                if ($existingLines[$index] -match "^\s*${name}\s*=") {
                    $existingLines[$index] = $line
                    $found = $true
                    break
                }
            }
            if (-not $found) {
                [void]$existingLines.Add($line)
            }
        }

        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllLines((Join-Path $ProjectRoot ".env.local"), $existingLines, $utf8NoBom)
    }
}
finally {
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    $plainPassword = $null
}

Write-Host "Autenticação configurada somente na sessão atual do PowerShell."
Write-Host "O arquivo .env.local não foi alterado. Reinicie o Next.js nesta mesma sessão."
