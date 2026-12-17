# Verificación de concurrencia K6 — VendeYA

**Estado: carga no ejecutada.** Este informe no presenta métricas simuladas. Durante la verificación, el backend y Keycloak no estaban disponibles, por lo que no era posible validar un JWT ni medir el rendimiento de la API.

Fecha de verificación: 17 de diciembre de 2026.

## Objetivo

Medir consultas autenticadas de lectura de VendeYA, comparar los niveles de 10, 25, 50, 100 y 200 usuarios virtuales (VUs), y considerar satisfactorio un nivel solo si el p95 de las solicitudes y del flujo es ≤ 3000 ms, las solicitudes fallidas son < 1 % y los checks correctos son > 99 %.

## Auditoría previa

- Se encontró `performance/k6/vendeya-readonly.js`, escenario de lectura con `Authorization: Bearer ...` y control de latencia/errores.
- Se encontró `performance/k6/run-capacity.ps1`, runner PowerShell que solicita el JWT de forma segura y hace un preflight al backend.
- Se encontró `performance/k6/README.md`.
- No se encontraron reportes K6 anteriores ni resultados JSON, HTML o CSV en `performance/k6/results/`.
- El escenario anterior cubría dashboard, productos y categorías, y limitaba la carga a 50 VUs. El runner ya se actualizó para los niveles solicitados, guardar JSON originales y consolidar métricas; la versión ajustada pasó inspección sintáctica, pero no se ejecutó contra la API.

## Entorno observado

| Componente | Resultado de disponibilidad |
|---|---|
| K6 | Instalado: `k6.exe v2.4.0` en `%LOCALAPPDATA%\Programs\k6\k6.exe` |
| MariaDB | Puerto local `3306` accesible |
| Backend VendeYA | No disponible en `http://localhost:8080`; `GET /api/salud` no pudo conectarse |
| Keycloak | No disponible en `http://localhost:8081`; no se pudo consultar el realm `pos-bodega` |
| JWT ADMIN | No validado; el runner no solicitó un token porque falló el preflight del backend |

La versión de K6 y la sintaxis del runner fueron comprobadas. `k6 inspect` validó que el escenario se carga; esto **no** cuenta como solicitud ni prueba de rendimiento.

## Escenarios y endpoints preparados

El escenario utiliza únicamente consultas autenticadas de solo lectura:

- `GET /api/dashboard` — requiere rol `ADMIN`; funciona como preflight de JWT y check del escenario.
- `GET /api/productos` — catálogo.
- `GET /api/inventario` — existencias.
- `GET /api/categorias` — categorías.
- `GET /api/reportes/ventas?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` — resumen acotado a los últimos siete días; requiere `ADMIN`.

Las rutas están definidas en los controladores y protegidas por `SecurityConfig`. No se usó `test.k6.io`. No se intentó registrar una venta: no había backend disponible ni un entorno/base de datos desechable que garantizara que los datos de prueba no afectaran ventas o inventario.

La autenticación de K6 usa un JWT temporal obtenido previamente con el flujo de Keycloak. El runner lo solicita mediante entrada segura y verifica que acceda al dashboard, pero no automatiza el formulario interactivo de inicio de sesión.

## Resultados por concurrencia

No se lanzó carga para ningún nivel. Las métricas se dejan como no disponibles para distinguir claramente la falta de ejecución de un resultado medido.

| VUs | Solicitudes | Promedio ms | Mínimo ms | Máximo ms | p90 ms | p95 ms | Fallidas | Error % | Solicitudes/s | Estado |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| 10 | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | No ejecutado |
| 25 | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | No ejecutado |
| 50 | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | No ejecutado |
| 100 | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | No ejecutado |
| 200 | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | N/D | No ejecutado |

**Máximo nivel que demostró p95 ≤ 3 segundos: ninguno; no hay niveles medidos.** Esto no significa que el sistema haya fallado ni que soporte esos niveles: la capacidad queda sin determinar.

## Motivo y siguiente ejecución

El backend no escuchaba en el puerto `8080`; por ello el runner habría detenido el proceso antes de pedir el token o iniciar K6. Keycloak tampoco escuchaba en `8081`. MariaDB sí estaba accesible, pero por sí sola no permite medir la aplicación.

Para completar la prueba, iniciar el backend conectado a MariaDB y Keycloak en los puertos configurados, confirmar `GET http://localhost:8080/api/salud` con estado `UP`, y disponer de un usuario ADMIN de pruebas cuyo JWT siga vigente. Luego, desde la raíz del proyecto, ejecutar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\performance\k6\run-capacity.ps1
```

El runner se detiene en el primer nivel que incumpla los umbrales, conserva cada resumen K6 JSON en `performance/k6/results/` y escribe los resultados reales en este reporte. No se recomienda ejecutar la prueba de escritura de ventas sin un entorno aislado y datos desechables.

## Validaciones realizadas

- K6 disponible: versión 2.4.0.
- `k6 inspect` del escenario: correcto; solo análisis del script, sin peticiones HTTP.
- Análisis sintáctico del runner PowerShell: correcto.
- Prueba de salud del backend: conexión no disponible; no se inició carga.
- Autenticación JWT/Keycloak y pruebas HTTP de productos, inventario y ventas: no ejecutadas.


## Revalidacion local del 17 de diciembre

- Backend en http://localhost:8080: no disponible.
- Keycloak en http://localhost:8081: no disponible.
- K6 inspect reviso el escenario con una variable ficticia solo para cargar opciones; no hizo solicitudes HTTP ni cuenta como prueba de rendimiento.
- No se obtuvo un JWT ADMIN de prueba y no se ejecuto la carga.
