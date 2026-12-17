# Prueba de concurrencia de VendeYA con K6

El escenario existente mide consultas autenticadas ADMIN de solo lectura contra el backend local. Incluye dashboard, productos, inventario, categorías y el reporte de ventas de los últimos siete días. No registra ventas ni modifica stock.

## Requisitos

- Backend activo en `http://localhost:8080` y respuesta `UP` en `/api/salud`.
- K6 instalado. El runner también localiza la instalación de Windows en `%LOCALAPPDATA%\Programs\k6\k6.exe`.
- JWT temporal de un usuario ADMIN válido. El runner lo solicita con entrada segura y verifica acceso al dashboard antes de iniciar carga. El inicio de sesión interactivo de Keycloak no se automatiza.

## Ejecutar

Desde PowerShell, en la raíz del proyecto:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\performance\k6\run-capacity.ps1
```

El runner comprueba que la URL sea local, que el backend responda salud y que el JWT tenga rol ADMIN. Después prueba progresivamente 10, 25, 50, 100 y 200 VUs durante 15 segundos por nivel, con rampa de 5 segundos. Se detiene al primer nivel que incumpla los umbrales. `-MaxVUs` permite fijar un máximo entre 10 y 200; `-HoldSeconds` acepta entre 10 y 120 segundos.

El reporte consolidado queda en `performance/REPORTE_K6_VENDEYA.md`. Los JSON originales de cada nivel se conservan en `performance/k6/results/`.

## Criterios y endpoints

Para cumplir, el p95 de solicitudes y del flujo debe ser menor o igual a 3000 ms, errores HTTP menores a 1 % y checks correctos mayores a 99 %.

- `GET /api/dashboard` (ADMIN)
- `GET /api/productos`
- `GET /api/inventario`
- `GET /api/categorias`
- `GET /api/reportes/ventas?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` (ADMIN, últimos siete días)

Los roles y rutas corresponden a `SecurityConfig` y los controladores Spring. El token se obtiene previamente mediante el flujo normal de Keycloak y se introduce con entrada segura; K6 no automatiza el formulario de login. Las consultas usan JWT y validan respuesta 200.

El escenario no prueba escrituras de ventas porque no hay una base desechable o fixture que garantice aislamiento de datos. Los resultados solo describen la máquina, datos, configuración y duración medidos; no son una capacidad universal.
