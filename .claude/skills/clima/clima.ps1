param([string]$Ciudad = '')

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if ([string]::IsNullOrWhiteSpace($Ciudad)) { $Ciudad = 'Muskiz' }

# Códigos de tiempo WMO
$estados = @{
    0 = 'Despejado'; 1 = 'Mayormente despejado'; 2 = 'Parcialmente nublado'; 3 = 'Nublado'
    45 = 'Niebla'; 48 = 'Niebla con escarcha'
    51 = 'Llovizna débil'; 53 = 'Llovizna'; 55 = 'Llovizna intensa'
    56 = 'Llovizna helada'; 57 = 'Llovizna helada intensa'
    61 = 'Lluvia débil'; 63 = 'Lluvia'; 65 = 'Lluvia intensa'
    66 = 'Lluvia helada'; 67 = 'Lluvia helada intensa'
    71 = 'Nevada débil'; 73 = 'Nevada'; 75 = 'Nevada intensa'; 77 = 'Cinarra'
    80 = 'Chubascos débiles'; 81 = 'Chubascos'; 82 = 'Chubascos fuertes'
    85 = 'Chubascos de nieve'; 86 = 'Chubascos de nieve fuertes'
    95 = 'Tormenta'; 96 = 'Tormenta con granizo'; 99 = 'Tormenta con granizo fuerte'
}

function Get-Estado($codigo) {
    if ($estados.ContainsKey([int]$codigo)) { $estados[[int]$codigo] } else { "Código $codigo" }
}

try {
    if ($Ciudad.Trim() -eq 'Muskiz') {
        # El geocoding de Open-Meteo no conoce "Muskiz": coordenadas fijas
        $lugar = [pscustomobject]@{ name = 'Muskiz'; latitude = 43.33333; longitude = -3.1; admin2 = 'Bizkaia'; country = 'España' }
    }
    else {
        $nombre = [uri]::EscapeDataString($Ciudad.Trim())
        $geo = Invoke-RestMethod -TimeoutSec 15 -Uri "https://geocoding-api.open-meteo.com/v1/search?name=$nombre&count=1&language=es"
        if (-not $geo.results) {
            Write-Output "Error: no se encontró la ciudad '$Ciudad'."
            exit 1
        }
        $lugar = $geo.results[0]
    }

    # Las coordenadas deben ir con punto decimal, sea cual sea la configuración regional
    $inv = [Globalization.CultureInfo]::InvariantCulture
    $lat = ([double]$lugar.latitude).ToString($inv)
    $lon = ([double]$lugar.longitude).ToString($inv)

    $url = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code' +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code' +
        '&timezone=auto&forecast_days=4'
    $datos = Invoke-RestMethod -TimeoutSec 15 -Uri $url
}
catch {
    Write-Output "Error al consultar Open-Meteo: $($_.Exception.Message)"
    exit 1
}

$ahora = $datos.current
$region = @($lugar.admin2, $lugar.country) | Where-Object { $_ }
Write-Output "Tiempo en $($lugar.name) ($($region -join ', '))"
Write-Output ''
Write-Output "Ahora ($($ahora.time -replace 'T', ' ')):"
Write-Output "  Estado:      $(Get-Estado $ahora.weather_code)"
Write-Output "  Temperatura: $($ahora.temperature_2m) °C (sensación $($ahora.apparent_temperature) °C)"
Write-Output "  Humedad:     $($ahora.relative_humidity_2m) %"
Write-Output "  Viento:      $($ahora.wind_speed_10m) km/h"
Write-Output ''
Write-Output 'Próximos 3 días:'
$d = $datos.daily
# El índice 0 es hoy
foreach ($i in 1..3) {
    Write-Output "  $($d.time[$i]): mín $($d.temperature_2m_min[$i]) °C, máx $($d.temperature_2m_max[$i]) °C, lluvia $($d.precipitation_probability_max[$i]) %, $(Get-Estado $d.weather_code[$i])"
}
