param(
    [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot)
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
    $env:MVP_AUTH_USERS = @($userObject) | ConvertTo-Json -Compress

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
}
finally {
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    $plainPassword = $null
}

Write-Host "Autenticação configurada somente na sessão atual do PowerShell."
Write-Host "O arquivo .env.local não foi alterado. Reinicie o Next.js nesta mesma sessão."
