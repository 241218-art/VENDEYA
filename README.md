# POS Bodega

Sistema de punto de venta para una bodega, construido con Angular, Spring Boot,
MariaDB, Flyway y Keycloak.

## Requisitos

- JDK 21 y Maven 3.9+
- Node.js 24+ y npm
- MariaDB Server en `localhost:3306`
- Docker Desktop para ejecutar el servicio local de Keycloak mediante Compose

## Base de datos

La base `pos_bodega` ya fue creada en HeidiSQL. Si necesitas recrear solo la
base vacía, ejecuta `backend/database/00_create_database.sql`. No crees las
tablas manualmente: Flyway aplica las migraciones V1–V3 al iniciar el backend.

La cuenta de aplicación se prepara con `backend/database/02_create_app_user.sql`.
Sustituye el marcador por una contraseña local en la consulta de HeidiSQL, pero
no guardes el archivo con la contraseña. El usuario se limita al esquema
`pos_bodega`.

Las credenciales de MariaDB van en `.env.local`, que está excluido de Git:

```text
DB_URL=jdbc:mariadb://localhost:3306/pos_bodega
DB_USERNAME=pos_bodega_app
DB_PASSWORD=
```

Completa `DB_PASSWORD` localmente con la misma contraseña que configuraste en
HeidiSQL. No compartas ese archivo ni capturas de su contenido.

## Keycloak

El backend y el frontend requieren tokens del realm `pos-bodega`. La imagen
incluye el realm y el cliente público `pos-bodega-frontend`, con roles
`ADMIN` y `VENDEDOR`.

1. Instala e inicia Docker Desktop.
2. Copia `.env.keycloak.example` a `.env.keycloak` y define una contraseña local
   fuerte para el administrador de Keycloak. `.env.keycloak` está excluido de Git.
3. Desde la raíz del proyecto ejecuta:

   ```powershell
   docker compose up -d
   ```

4. Abre `http://localhost:8081/admin`, inicia sesión con las credenciales locales
   de `.env.keycloak` y selecciona el realm `pos-bodega`.
5. Crea un usuario para la aplicación y asígnale el rol `ADMIN`. Para los
   vendedores, crea sus usuarios con el rol `VENDEDOR`.
6. En el POS, el usuario debe estar asociado a un vendedor. La pantalla
   **Vendedores** precarga el identificador de Keycloak del administrador
   conectado; para otras cuentas, usa el ID de usuario que muestra Keycloak.

Un usuario vendedor solo puede registrar y consultar sus propias ventas. El
rol `ADMIN` puede administrar catálogos, inventario, vendedores, configuración
y reportes.

> Docker Desktop no está instalado en el entorno actual, así que todavía no se
> ha iniciado ni probado Keycloak aquí.

## Iniciar el backend

En VS Code, selecciona **Run and Debug → POS Bodega API** y pulsa F5. La
configuración lee las credenciales de `.env.local`. Al iniciar, Flyway crea las
tablas que falten y registra sus migraciones.

- API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Contrato OpenAPI: `http://localhost:8080/openapi.yaml`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

## Iniciar el frontend

En una terminal de VS Code:

```powershell
Set-Location .\frontend
npm install
npm start
```

Abre `http://localhost:4200`. El proxy de desarrollo reenvía `/api` al backend.
El inicio de sesión redirige al formulario de Keycloak.

El cliente Angular está generado desde el contrato OpenAPI. Si cambia un
endpoint o sus DTOs, actualiza primero `backend/src/main/resources/static/openapi.yaml`
y regenera el cliente:

```powershell
Set-Location .\frontend
npm run generate-api
```

## Funciones implementadas

- Catálogo: categorías y productos, creación, edición, activación/desactivación
  y búsqueda.
- Inventario: entradas/salidas con bloqueo transaccional, auditoría de stock y
  alertas por nivel mínimo.
- Punto de venta: escaneo de códigos de barras con la cámara del dispositivo,
  búsqueda compatible con lectores USB tipo teclado, catálogo manual, carrito,
  descuentos, pagos y validación de stock.
- Ventas: comprobantes, historial, impresión del navegador y anulación con
  restitución de existencias.
- Administración: vendedores vinculados al `sub` de Keycloak, métodos de pago,
  datos del negocio, dashboard y reportes por fechas.
- Acceso por roles en el frontend y el backend.

Los impuestos todavía se registran como cero: falta definir la regla fiscal y
la tasa aplicable al negocio antes de activarlos. La impresión física depende
de la configuración del navegador o sistema operativo.

### Escáner móvil

En **Punto de venta**, selecciona **Abrir cámara para escanear** y concede el
permiso cuando el navegador lo solicite. En teléfonos, el navegador debe abrir
el frontend mediante HTTPS para permitir el uso de cámara (excepto en
`localhost`). Si accedes desde otro dispositivo, Keycloak y el backend también
deben ser accesibles desde ese dispositivo, y las URL/redirecciones del cliente
Keycloak deben corresponder al host utilizado. En el backend, configura
`KEYCLOAK_ISSUER_URI` y `KEYCLOAK_JWK_SET_URI` con la URL canónica del realm
accesible desde el servidor. El catálogo manual sigue disponible si no se usa
la cámara.

## Validación local

Backend:

```powershell
mvn -f .\backend\pom.xml test
```

Frontend:

```powershell
Set-Location .\frontend
npm run build
```

Las pruebas actuales cubren reglas transaccionales de venta. La aplicación aún
requiere una prueba de integración contra MariaDB y un inicio de sesión real
contra Keycloak antes de considerarse validada de extremo a extremo.
