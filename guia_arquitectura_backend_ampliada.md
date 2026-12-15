# Guía ampliada: arquitectura frontend y backend de VENDEYA

## Propósito

Esta guía explica qué hace cada capa del frontend y del backend y cómo colaboran en una operación real. Los ejemplos se basan en las clases actuales del proyecto, especialmente el registro de ventas y la generación de reportes.

## Vista general de las capas

```text
Vista Angular → Facade/lógica de pantalla → Servicio API → Interceptor HTTP
                                                        ↓ HTTP + JWT
Controller → DTO de entrada → Service de negocio → Repository / Criteria JPA → MariaDB
                                                              ↓
Angular ← DTO de salida ← Mapper ← Entity ←───────────────────┘
```

Spring Security valida el JWT y los roles antes de permitir que la solicitud llegue al controlador. OpenAPI documenta el contrato HTTP que consume Angular.

## Arquitectura del frontend Angular

### 1. Capa de vistas y navegación

**Responsabilidad:** mostrar la interfaz y recoger las acciones del usuario. Las rutas conectan una dirección como `/pos` o `/inventario` con la pantalla correspondiente.

**En VENDEYA:** `frontend/src/app/workspace/workspace.page.html` contiene la plantilla de las pantallas principales y `frontend/src/app/workspace/workspace.page.ts` las conecta con los datos y acciones. Las rutas y restricciones por rol están en `frontend/src/app/app.routes.ts`. Por ejemplo, `/pos` abre `WorkspacePage` y permite el acceso a `ADMIN` y `VENDEDOR`.

### 2. Capa de lógica de negocio del frontend

**Responsabilidad:** manejar reglas y transformaciones que pertenecen a la experiencia del usuario, como validar formularios, filtrar el catálogo y calcular el carrito antes de enviar la operación. La validación definitiva de una venta sigue estando en el backend.

**En VENDEYA:** `frontend/src/app/core/pos-cart.facade.ts` mantiene el carrito, cantidades, subtotal e IGV para presentarlos en pantalla. `frontend/src/app/workspace/workspace-business.facade.ts` agrupa reglas de interfaz como validar la configuración, filtrar productos y preparar datos de cobro. `frontend/src/app/workspace/workspace-data.facade.ts` organiza la carga de datos para las vistas y coordina llamadas al servicio API.

### 3. Capa de servicios HTTP y consumo de OpenAPI

**Responsabilidad:** encapsular las llamadas al backend y dar al resto del frontend una forma consistente de consultar y modificar los recursos. El cliente generado evita escribir manualmente cada ruta y modelo.

**En VENDEYA:** `frontend/src/app/core/pos-api.service.ts` sirve como fachada de acceso para operaciones como listar productos, inventario, vendedores y ventas. Los servicios y modelos generados desde OpenAPI están en `frontend/src/app/generated-api/api` y `frontend/src/app/generated-api/model`. Por ejemplo, la consulta de productos usa `ProductosService`, generado a partir del contrato OpenAPI.

### 4. Interceptores HTTP

**Responsabilidad:** procesar solicitudes y respuestas de forma centralizada, sin repetir la misma lógica en cada servicio. En este proyecto uno agrega el JWT y otro trata errores HTTP.

**En VENDEYA:** `frontend/src/app/core/auth.interceptor.ts` identifica solicitudes a `/api`, obtiene el token de `AuthService`, agrega `Authorization: Bearer ...` y, ante un `401`, intenta renovar el token. `frontend/src/app/core/http-error.interceptor.ts` centraliza el tratamiento de errores. Ambos se registran en `frontend/src/app/app.config.ts`.

### Ejemplo de flujo en el frontend: agregar producto al carrito

1. El usuario interactúa con los controles de la vista en `workspace.page.html`.
2. `WorkspacePage` delega la operación de carrito a `PosCartFacade` (`core/pos-cart.facade.ts`).
3. La fachada comprueba la cantidad disponible y actualiza el estado del carrito.
4. Angular vuelve a representar la lista, el subtotal y los totales calculados.
5. Al confirmar la venta, la pantalla prepara la solicitud y la envía mediante `PosApiService`; el interceptor añade el JWT.
6. El backend valida de nuevo stock, pagos y cálculos; su respuesta se muestra en la vista.

## 1. Capa de exposición: controladores REST

**Responsabilidad:** recibir solicitudes HTTP y publicar las operaciones del sistema. El controlador traduce la ruta, el método HTTP, los parámetros y el cuerpo JSON a una llamada del servicio. También define el código HTTP de respuesta y las reglas de autorización del endpoint.

**En VENDEYA:** `backend/src/main/java/com/posbodega/modules/venta/controller/VentaController.java` publica las rutas `/api/ventas`:

- `GET /api/ventas`: lista ventas.
- `GET /api/ventas/{id}`: consulta una venta.
- `POST /api/ventas`: registra una venta y responde `201 Created`.
- `POST /api/ventas/{id}/anulacion`: solicita la anulación; solo el rol `ADMIN` puede usarla.

El controlador no calcula el total ni descuenta stock. Delega esas decisiones a `VentaService`. Esto mantiene la capa HTTP sencilla y evita duplicar reglas del negocio.

## 2. Capa de transferencia: DTO

**Responsabilidad:** definir los datos que entran y salen de la API. Los DTO no son las tablas de MariaDB ni las entidades JPA. Permiten validar y controlar el contrato JSON sin exponer directamente el modelo interno.

**En VENDEYA:** `VentaRequestDto` recibe el vendedor, cliente opcional, descuento, detalles y pagos. Sus anotaciones, como `@NotNull`, `@Positive`, `@NotEmpty` y `@Digits`, verifican la forma básica de los datos cuando el controlador usa `@Valid`.

`VentaResponseDto` representa lo que recibe el frontend después de registrar o consultar: número de comprobante, vendedor, subtotal, descuento, impuesto, total, detalles, pagos y estado. Si los datos no cumplen la validación, Spring devuelve un error HTTP en lugar de guardar una solicitud incompleta.

## 3. Capa de servicios: reglas del negocio

**Responsabilidad:** coordinar la operación y aplicar las reglas del negocio. Esta capa decide qué debe ocurrir; no debería depender de detalles de la pantalla.

**En VENDEYA:** `VentaServiceImpl` implementa el flujo de una venta. Comprueba que los productos estén activos, evita repetir productos, bloquea y revisa el inventario, valida que haya stock suficiente, calcula importes, descuento, impuesto y total, y exige que los pagos sumen el total.

Al guardar una venta, coordina el registro de la venta, sus detalles y pagos; descuenta existencias y registra un movimiento de inventario. La operación está bajo `@Transactional`: si falla una regla o el guardado de una parte, la transacción evita dejar la venta parcialmente aplicada.

El servicio también limita la consulta de ventas según el usuario autenticado: un administrador puede ver todas y un vendedor ve las suyas. La validación de permisos HTTP se define además en seguridad y en las anotaciones del controlador.

## 4. Capa de repositorio: interfaces JPA

**Responsabilidad:** ofrecer al servicio operaciones para consultar y persistir datos sin que el servicio escriba SQL directamente. Spring Data JPA genera las operaciones habituales a partir de interfaces y nombres de métodos; también permite declarar consultas cuando hacen falta.

**En VENDEYA:** `VentaRepository` extiende `JpaRepository<Venta, Long>`. Por eso dispone de operaciones comunes como `findById`, `save` y `findAll`, además de métodos del proyecto como `findByVendedor_IdOrderByFechaVentaDesc`. También declara consultas JPQL para contar y sumar ventas.

Los repositorios especializados de detalles, pagos, productos e inventario permiten que `VentaServiceImpl` coordine la persistencia de cada parte de la operación. El repositorio no decide si una venta es válida; esa regla pertenece al servicio.

## 5. Acceso a datos con Criteria JPA y predicados

**Responsabilidad:** construir consultas JPA de manera programática cuando los filtros son opcionales o combinables. `CriteriaBuilder` crea condiciones tipadas; cada condición se representa como un `Predicate` y se añade solo cuando el filtro correspondiente tiene valor.

**En VENDEYA:** los reportes llaman a `VentaRepository.buscarParaReporte(...)`, implementado en `VentaCriteriaRepositoryImpl`. La consulta puede filtrar por fechas, vendedor, cliente, método de pago, estado y producto. Por ejemplo, si llega `vendedorId`, se agrega un predicado de igualdad para el vendedor; si llega `desde`, se agrega la condición de fecha inicial. Si no llega un filtro, esa condición no limita la búsqueda.

Para método de pago y producto se utilizan subconsultas con `exists`, así la venta se incluye cuando tiene un pago o detalle que coincide. Al final, Criteria combina la lista de predicados en la consulta y ordena los resultados por fecha descendente. `ReportesServiceImpl` valida y normaliza los filtros antes de invocar este repositorio.

**Idea para explicar en la exposición:** Criteria arma una consulta distinta según los filtros elegidos; los predicados son las condiciones que se van agregando a esa consulta.

## 6. Entidades y persistencia

**Responsabilidad:** representar los datos persistidos y sus relaciones. Las entidades JPA están mapeadas a tablas y son el modelo que usan los repositorios para leer o guardar información.

**En VENDEYA:** `Venta`, `DetalleVenta` y `PagoVenta` representan partes relacionadas de una venta. `Producto` e `Inventario` representan los artículos y sus existencias. El servicio trabaja con estas entidades al aplicar los cambios; no envía las entidades directamente al navegador, sino que transforma los resultados a DTO.

## 7. Mappers

**Responsabilidad:** convertir entre entidades y DTO, manteniendo separadas la persistencia y la respuesta pública de la API.

**En VENDEYA:** `VentaMapper` convierte `Venta`, sus detalles y pagos a `VentaResponseDto`. Por ejemplo, asigna el nombre del vendedor, los datos del cliente y los totales. En reportes, `VentaReporteMapper` construye las filas resumidas. Así el servicio puede devolver datos claros sin exponer las entidades JPA.

## 8. Seguridad de endpoints

**Responsabilidad:** verificar que la solicitud tenga un JWT válido y que el usuario cuente con el rol requerido.

**En VENDEYA:** `SecurityConfig` configura la API como servidor de recursos OAuth2/JWT y convierte los roles del realm de Keycloak en autoridades de Spring (`ROLE_ADMIN` y `ROLE_VENDEDOR`). La lectura de `/api/salud` es pública; los endpoints de negocio requieren autenticación y algunos, como administración y anulación de ventas, exigen `ADMIN`. `@PreAuthorize` en los controladores añade controles específicos por operación.

## 9. OpenAPI y consumo desde Angular

**Responsabilidad:** describir el contrato de la API para que las personas y herramientas conozcan rutas, métodos, parámetros, cuerpos y respuestas. La documentación no implementa la lógica del endpoint: refleja lo que exponen los controladores.

**En VENDEYA:** Springdoc publica `/v3/api-docs` y Swagger UI en `/swagger-ui/index.html`. Las anotaciones `@Operation` y `@Tag` aportan nombres y descripciones. El frontend tiene un cliente generado en `frontend/src/app/generated-api`; los servicios/fachadas del frontend consumen ese cliente para comunicarse con el backend.

## Recorrido explicado: registrar una venta

1. Angular envía `POST /api/ventas` con un JWT y un JSON que cumple `VentaRequestDto`.
2. Spring Security valida el token y el rol. El controlador valida el cuerpo con `@Valid`.
3. `VentaController` delega el trabajo a `VentaService`.
4. `VentaServiceImpl` comprueba productos, stock, descuento y pagos; calcula subtotal, impuesto y total.
5. Los repositorios leen y guardan `Venta`, `DetalleVenta`, `PagoVenta` y los cambios de inventario dentro de una transacción.
6. `VentaMapper` transforma el resultado a `VentaResponseDto`.
7. El controlador responde `201 Created` con el DTO; Angular presenta el comprobante.

## Recorrido explicado: generar un reporte con filtros

1. Angular solicita, por ejemplo, `/api/reportes/ventas?desde=...&hasta=...&vendedorId=...`.
2. `ReportesController` entrega los filtros al servicio.
3. `ReportesServiceImpl` valida fechas e identificadores y convierte las fechas a instantes de la zona de negocio (`America/Lima`).
4. `VentaCriteriaRepositoryImpl` construye la consulta Criteria y agrega los `Predicate` que corresponden a los filtros recibidos.
5. Los resultados se convierten a DTO de reporte y vuelven al frontend.

## Resumen breve para decir en clase

> “En VENDEYA, el controlador recibe las solicitudes REST y las deriva al servicio. El servicio aplica las reglas del negocio y coordina los repositorios. Los repositorios acceden a MariaDB mediante JPA. Para los reportes, usamos Criteria JPA y agregamos predicados opcionales según los filtros enviados. Las entidades representan los datos persistidos, y los mappers las convierten en DTO para mantener estable y segura la respuesta de la API. Spring Security protege las operaciones con JWT y roles, mientras OpenAPI documenta el contrato que consume Angular.”

## Rutas de referencia en el proyecto

- Vistas y rutas Angular: `frontend/src/app/workspace/workspace.page.html`, `frontend/src/app/workspace/workspace.page.ts`, `frontend/src/app/app.routes.ts`
- Lógica de carrito: `frontend/src/app/core/pos-cart.facade.ts`
- Lógica de negocio de pantallas: `frontend/src/app/workspace/workspace-business.facade.ts`
- Coordinación de datos: `frontend/src/app/workspace/workspace-data.facade.ts`
- Servicio HTTP de la aplicación: `frontend/src/app/core/pos-api.service.ts`
- Interceptores JWT y errores: `frontend/src/app/core/auth.interceptor.ts`, `frontend/src/app/core/http-error.interceptor.ts`
- Cliente y modelos generados desde OpenAPI: `frontend/src/app/generated-api/api`, `frontend/src/app/generated-api/model`
- Controladores: `backend/src/main/java/com/posbodega/modules/*/controller`
- Servicios: `backend/src/main/java/com/posbodega/modules/*/service`
- Repositorios: `backend/src/main/java/com/posbodega/modules/*/repository`
- DTO: `backend/src/main/java/com/posbodega/modules/*/dto`
- Entidades: `backend/src/main/java/com/posbodega/modules/*/domain`
- Mappers: `backend/src/main/java/com/posbodega/modules/*/mapper`
- Seguridad y OpenAPI: `backend/src/main/java/com/posbodega/common/config`
- Cliente generado de Angular: `frontend/src/app/generated-api`
