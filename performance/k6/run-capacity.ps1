[CmdletBinding()]
param(
    [string]$BaseUrl = 'http://localhost:8080',
    [int]$MaxVUs = 200,
    [int]$HoldSeconds = 15,
    [string]$K6Path
)

$ErrorActionPreference = 'Stop'

$uri = [Uri]$BaseUrl
if ($uri.Host -notin @('localhost', '127.0.0.1', '::1')) {
    throw 'Por seguridad, esta prueba solo acepta un host local (localhost/loopback).'
}
if ($MaxVUs -lt 10 -or $MaxVUs -gt 200) {
    throw 'MaxVUs debe estar entre 10 y 200.'
}
if ($HoldSeconds -lt 10 -or $HoldSeconds -gt 120) {
    throw 'HoldSeconds debe estar entre 10 y 120.'
}

if (-not $K6Path) {
    $k6Command = Get-Command k6 -ErrorAction SilentlyContinue
    if ($k6Command) {
        $K6Path = $k6Command.Source
    } else {
        $localK6 = Join-Path $env:LOCALAPPDATA 'Programs\k6\k6.exe'
        if (Test-Path -LiteralPath $localK6) {
            $K6Path = $localK6
        } else {
            throw 'No se encontró k6. Instálalo desde la guía oficial de Grafana y vuelve a ejecutar este script.'
        }
    }
}

$healthUri = '{0}/api/salud' -f $BaseUrl.TrimEnd('/')
$health = Invoke-RestMethod -Uri $healthUri -TimeoutSec 5
if ($health.estado -ne 'UP') {
    throw 'La API local no reportó estado UP; no se inició la carga.'
}

$secureToken = Read-Host 'Token temporal de un usuario ADMIN de prueba (no se guardará)' -AsSecureString
$tokenPointer = [IntPtr]::Zero
$previousToken = $env:API_TOKEN
$results = @()
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outputDirectory = Join-Path $PSScriptRoot 'results'
$scriptPath = Join-Path $PSScriptRoot 'vendeya-readonly.js'

$failedAt = $null
$k6Version = (& $K6Path version | Select-Object -First 1)

try {
    if ($secureToken.Length -eq 0) {
        throw 'El token no puede estar vacío.'
    }

    $tokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $env:API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPointer)

    try {
        $dashboardUri = '{0}/api/dashboard' -f $BaseUrl.TrimEnd('/')
        $null = Invoke-RestMethod -Uri $dashboardUri -Headers @{
            Authorization = "Bearer $env:API_TOKEN"
        } -TimeoutSec 5
    } catch {
        throw 'El token no pudo acceder al dashboard. Debe ser válido y tener rol ADMIN; no se inició la carga.'
    }

    if (-not (Test-Path -LiteralPath $outputDirectory)) {
        New-Item -ItemType Directory -Path $outputDirectory | Out-Null
    }

    $levels = @(@(10, 25, 50, 100, 200) | Where-Object { $_ -le $MaxVUs })
    if ($levels[-1] -ne $MaxVUs) {
        $levels += $MaxVUs
    }

    foreach ($vus in $levels) {
        $summaryPath = Join-Path $outputDirectory ("k6-summary-{0}-{1}-VUs.json" -f $timestamp, $vus)
        $k6Arguments = @(
            'run',
            '--include-system-env-vars',
            "--summary-export=$summaryPath",
            '-e', "BASE_URL=$BaseUrl",
            '-e', "VUS=$vus",
            '-e', "HOLD_DURATION=$($HoldSeconds)s",
            '-e', 'RAMP_DURATION=5s',
            $scriptPath
        )

        Write-Host ("Probando {0} usuarios virtuales durante {1}s..." -f $vus, $HoldSeconds)
        & $K6Path @k6Arguments
        $exitCode = $LASTEXITCODE

        $httpP95 = $null
        $httpAvg = $null
        $httpMin = $null
        $httpMax = $null
        $httpP90 = $null
        $httpCount = $null
        $httpRate = $null
        $failedCount = $null
        $flowP95 = $null
        $failedRate = $null
        $checkRate = $null
        if (Test-Path -LiteralPath $summaryPath) {
            $summary = Get-Content -LiteralPath $summaryPath -Raw | ConvertFrom-Json
            $metrics = $summary.metrics
            if ($null -ne $metrics.http_req_duration.'p(95)') {
                $httpP95 = [double]$metrics.http_req_duration.'p(95)'
            }
            if ($null -ne $metrics.http_req_duration.avg) { $httpAvg = [double]$metrics.http_req_duration.avg }
            if ($null -ne $metrics.http_req_duration.min) { $httpMin = [double]$metrics.http_req_duration.min }
            if ($null -ne $metrics.http_req_duration.max) { $httpMax = [double]$metrics.http_req_duration.max }
            if ($null -ne $metrics.http_req_duration.'p(90)') { $httpP90 = [double]$metrics.http_req_duration.'p(90)' }
            if ($null -ne $metrics.http_reqs.count) { $httpCount = [long]$metrics.http_reqs.count }
            if ($null -ne $metrics.http_reqs.rate) { $httpRate = [double]$metrics.http_reqs.rate }
            if ($null -ne $metrics.http_req_failed.fails) { $failedCount = [long]$metrics.http_req_failed.fails }
            if ($null -ne $metrics.business_flow_duration.'p(95)') {
                $flowP95 = [double]$metrics.business_flow_duration.'p(95)'
            }
            if ($null -ne $metrics.http_req_failed.value) {
                $failedRate = [double]$metrics.http_req_failed.value
            }
            if ($null -ne $metrics.checks.value) {
                $checkRate = [double]$metrics.checks.value
            }
        }

        $passed = $exitCode -eq 0 -and
            $null -ne $httpP95 -and $httpP95 -le 3000 -and
            $null -ne $flowP95 -and $flowP95 -le 3000 -and
            $null -ne $failedRate -and $failedRate -lt 0.01 -and
            $null -ne $checkRate -and $checkRate -gt 0.99

        $results += [pscustomobject]@{
            VUs = $vus
            Requests = $httpCount
            AverageMs = $httpAvg
            MinimumMs = $httpMin
            MaximumMs = $httpMax
            HttpP90Ms = $httpP90
            HttpP95Ms = $httpP95
            FailedRequests = $failedCount
            Throughput = $httpRate
            FlowP95Ms = $flowP95
            FailedRate = $failedRate
            CheckRate = $checkRate
            Passed = $passed
        }

        if (-not $passed) {
            $failedAt = $vus
            break
        }
    }

    $lastPassed = $results | Where-Object Passed | Select-Object -Last 1
    if ($lastPassed) {
        if ($lastPassed.VUs -eq $MaxVUs) {
            $capacityStatement = "Al menos $MaxVUs usuarios virtuales cumplieron los umbrales en esta prueba."
        } else {
            $capacityStatement = "$($lastPassed.VUs) usuarios virtuales fue el mayor nivel verificado que cumplió los umbrales."
        }
    } else {
        $capacityStatement = 'Ningún nivel de concurrencia pudo confirmarse como compatible con los umbrales.'
    }

    $tableRows = foreach ($result in $results) {
        $requestsText = if ($null -ne $result.Requests) { '{0:N0}' -f $result.Requests } else { 'N/D' }
        $avgText = if ($null -ne $result.AverageMs) { '{0:N1}' -f $result.AverageMs } else { 'N/D' }
        $minText = if ($null -ne $result.MinimumMs) { '{0:N1}' -f $result.MinimumMs } else { 'N/D' }
        $maxText = if ($null -ne $result.MaximumMs) { '{0:N1}' -f $result.MaximumMs } else { 'N/D' }
        $p90Text = if ($null -ne $result.HttpP90Ms) { '{0:N1}' -f $result.HttpP90Ms } else { 'N/D' }
        $p95Text = if ($null -ne $result.HttpP95Ms) { '{0:N1}' -f $result.HttpP95Ms } else { 'N/D' }
        $failedCountText = if ($null -ne $result.FailedRequests) {
            '{0:N0}' -f $result.FailedRequests
        } else {
            'N/D'
        }

        $flowText = if ($null -ne $result.FlowP95Ms) {
            '{0:N0}' -f $result.FlowP95Ms
        } else {
            'N/D'
        }
        $throughputText = if ($null -ne $result.Throughput) { '{0:N2}' -f $result.Throughput } else { 'N/D' }
        $failedText = if ($null -ne $result.FailedRate) { '{0:P2}' -f $result.FailedRate } else { 'N/D' }
        $checksText = if ($null -ne $result.CheckRate) { '{0:P2}' -f $result.CheckRate } else { 'N/D' }
        $status = if ($result.Passed) { 'Cumple' } else { 'No cumple' }
        "| $($result.VUs) | $requestsText | $avgText | $minText | $maxText | $p90Text | $p95Text | $failedCountText | $failedText | $throughputText | $checksText | $status |"
    }

    $failedText = if ($null -ne $failedAt) { "$failedAt VUs (se detuvo el incremento)" } else { 'No se alcanzó el límite por fallos' }
    $reportPath = Join-Path (Split-Path $PSScriptRoot -Parent) 'REPORTE_K6_VENDEYA.md'
    $report = @"
# Reporte de concurrencia K6 — VendeYA

- Fecha de ejecución: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')
- Entorno: local (`$BaseUrl`)
- K6: $k6Version
- Escenario: consultas de solo lectura con usuario ADMIN
- Duración estable por nivel: $HoldSeconds segundos; rampa de 5 segundos al inicio y al cierre
- Niveles probados: $((($results | ForEach-Object { $_.VUs }) -join ', ')) VUs
- Criterios: p95 de solicitudes y flujo menor o igual a 3000 ms, errores HTTP menores a 1 % y checks exitosos mayores a 99 %

## Resultado

**$capacityStatement**

| VUs | Solicitudes | Promedio ms | Mínimo ms | Máximo ms | p90 ms | p95 ms | Fallidas | Error % | Solicitudes/s | Checks % | Resultado |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---|
$($tableRows -join "`n")

Nivel donde se detuvo el incremento: $failedText.

## Escenario medido

Cada usuario virtual realiza consultas autenticadas de solo lectura a `GET /api/dashboard`, `GET /api/productos`, `GET /api/inventario`, `GET /api/categorias` y `GET /api/reportes/ventas` (últimos siete días), con una pausa de 1 segundo entre iteraciones. El preflight comprueba que el JWT ADMIN puede consultar el dashboard. No se crean ventas ni se modifica el inventario. El flujo no automatiza el inicio de sesión interactivo de Keycloak: requiere un JWT temporal introducido de forma segura.

## Alcance y limitaciones

El resultado corresponde únicamente a esta máquina, datos, configuración y duración. Es el mayor nivel probado que cumplió los umbrales, no una capacidad máxima universal. Si falla la autenticación o el token expira, la prueba no mide capacidad de negocio y debe repetirse con un token ADMIN temporal válido.
"@

    Set-Content -LiteralPath $reportPath -Value $report -Encoding UTF8
    Write-Host "Reporte guardado en: $reportPath"
    Write-Host $capacityStatement
} finally {
    try {
        if ($tokenPointer -ne [IntPtr]::Zero) {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer)
            $tokenPointer = [IntPtr]::Zero
        }
    } finally {
        try {
            if ($null -ne $secureToken) {
                $secureToken.Dispose()
            }
        } finally {
            if ($null -eq $previousToken) {
                Remove-Item Env:\API_TOKEN -ErrorAction SilentlyContinue
            } else {
                $env:API_TOKEN = $previousToken
            }
        }
    }
}
