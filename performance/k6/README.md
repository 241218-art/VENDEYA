# Prueba de concurrencia de VendeYA con K6

El escenario mide consultas ADMIN de solo lectura en la instancia local. No crea ventas ni modifica el inventario.

## Requisitos

- Backend local activo en `http://localhost:8080`.
- K6 instalado para Windows. Sigue la [guía oficial de instalación de Grafana](https://grafana.com/docs/k6/latest/set-up/install-k6/).
- Un token temporal de un usuario ADMIN de prueba, válido por al menos 5 minutos. La API requiere JWT y el cliente de Keycloak del proyecto no permite obtenerlo mediante usuario/contraseña en una prueba automatizada.

El token se solicita con entrada segura al iniciar el runner. No se escribe en el repositorio ni se incluye en el reporte. No pegues tokens ni credenciales en el chat.

## Ejecutar

Desde PowerShell, en la raíz del proyecto:

```powershell
.\performance\k6\run-capacity.ps1
```

El runner valida que el host sea local y que `/api/salud` responda `UP`. Después prueba niveles de 5, 10, 20, 30, 40 y 50 usuarios virtuales, manteniendo cada nivel durante 30 segundos. Se detiene en el primer nivel que no cumpla los umbrales.

Para ajustar el límite o la duración:

```powershell
.\performance\k6\run-capacity.ps1 -MaxVUs 30 -HoldSeconds 30
```

El límite máximo permitido por el runner es 50 VUs. Los reportes se guardan en `performance/k6/results/` e indican el mayor nivel verificado con p95 menor de 3 segundos, menos de 1 % de errores HTTP y más de 99 % de checks correctos.

## Endpoints del escenario

- `GET /api/dashboard` (requiere rol ADMIN)
- `GET /api/productos`
- `GET /api/categorias`

El p95 mide tiempos de respuesta de solicitudes y del flujo de lectura completo. El resultado depende del equipo, configuración, datos y versión probados; no representa una capacidad universal ni una prueba de escritura/ventas.
