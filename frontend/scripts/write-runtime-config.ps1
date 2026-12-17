param(
    [string]$OutputPath
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($OutputPath)) {
    $OutputPath = Join-Path $PSScriptRoot '..\dist\frontend\browser\runtime-config.js'
    $builtIndexPath = Join-Path $PSScriptRoot '..\dist\frontend\browser\index.html'
    if (-not (Test-Path -LiteralPath $builtIndexPath)) {
        throw 'Ejecuta npm run build en frontend antes de generar la configuracion cloud.'
    }
}

$keycloakUrl = $env:VENDAYA_KEYCLOAK_URL
if ([string]::IsNullOrWhiteSpace($keycloakUrl)) {
    throw 'Define VENDAYA_KEYCLOAK_URL antes de generar la configuración cloud.'
}

$apiUrl = $env:VENDAYA_API_URL
if ([string]::IsNullOrWhiteSpace($apiUrl)) {
    throw 'Define VENDAYA_API_URL before generating cloud configuration.'
}

$keycloakUri = $null
if (-not [Uri]::TryCreate($keycloakUrl, [UriKind]::Absolute, [ref]$keycloakUri) -or $keycloakUri.Scheme -ne 'https') {
    throw 'VENDAYA_KEYCLOAK_URL debe ser una URL HTTPS pública.'
}

$apiUri = $null
if (-not [Uri]::TryCreate($apiUrl, [UriKind]::Absolute, [ref]$apiUri) -or $apiUri.Scheme -ne 'https') {
    throw 'VENDAYA_API_URL must be a public HTTPS URL.'
}
if ($apiUri.UserInfo -or $apiUri.Query -or $apiUri.Fragment) {
    throw 'VENDAYA_API_URL must not contain credentials, query parameters, or fragments.'
}
if ($apiUri.AbsolutePath -notin @('', '/')) {
    throw 'VENDAYA_API_URL must contain only the backend origin; the application adds /api routes.'
}
if ($keycloakUri.UserInfo -or $keycloakUri.Query -or $keycloakUri.Fragment) {
    throw 'VENDAYA_KEYCLOAK_URL no debe incluir credenciales, parámetros ni fragmentos.'
}

$config = @{
    apiBaseUrl = $apiUri.AbsoluteUri.TrimEnd('/')
    keycloakUrl = $keycloakUri.AbsoluteUri.TrimEnd('/')
    keycloakRealm = if ([string]::IsNullOrWhiteSpace($env:VENDAYA_KEYCLOAK_REALM)) { 'pos-bodega' } else { $env:VENDAYA_KEYCLOAK_REALM.Trim() }
    keycloakClientId = if ([string]::IsNullOrWhiteSpace($env:VENDAYA_KEYCLOAK_CLIENT_ID)) { 'pos-bodega-frontend' } else { $env:VENDAYA_KEYCLOAK_CLIENT_ID.Trim() }
}

$json = $config | ConvertTo-Json -Compress
$content = "// Public VendeYA runtime configuration. Contains no secrets.`nwindow.__VENDEYA_CONFIG__ = $json;`n"
$resolvedOutputPath = if ([System.IO.Path]::IsPathRooted($OutputPath)) {
    [System.IO.Path]::GetFullPath($OutputPath)
} else {
    [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $OutputPath))
}
$resolvedOutputDirectory = [System.IO.Path]::GetDirectoryName($resolvedOutputPath)
if (-not (Test-Path -LiteralPath $resolvedOutputDirectory)) {
    New-Item -ItemType Directory -Path $resolvedOutputDirectory -Force | Out-Null
}
[System.IO.File]::WriteAllText($resolvedOutputPath, $content, [System.Text.UTF8Encoding]::new($false))
Write-Output "Configuración pública de Keycloak escrita en: $resolvedOutputPath"
