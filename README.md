# POS Bodega

Sistema de punto de venta para una bodega, construido con Angular, Spring Boot,
MariaDB, Flyway y Keycloak.

## Requisitos

- JDK 21 y Maven 3.9+
- Node.js 24+ y npm
- MariaDB Server en `localhost:3306`
- Docker Desktop para ejecutar el servicio local de Keycloak mediante Compose

## Base de datos

En desarrollo local, conserva la base `pos_bodega` y las migraciones Flyway
V1–V14; Flyway las aplica al arrancar el perfil local. Para una instalación
nueva en nube, ejecuta una sola vez `backend/database/00_create_database.sql` y
luego `backend/database/01_create_initial_schema.sql` con un usuario administrador
de MariaDB y arranca con el perfil `cloud`. Ese
perfil desactiva Flyway y Hibernate solo valida el esquema existente. No ejecutes
el script inicial sobre una base con datos.

La cuenta de aplicación se prepara con `backend/database/02_create_app_user.sql`.
Sustituye el marcador por una contraseña local en la consulta de HeidiSQL, pero
no guardes el archivo con la contraseña. El usuario se limita al esquema
`pos_bodega`.

Las credenciales de MariaDB van en `.env.local`, que está excluido de Git:

```text
DB_URL=jdbc:mariadb://localhost:3306/pos_bodega
DB_USERNAME=pos_bodega_app
DB_PASSWORD=
KEYCLOAK_ADMIN_BASE_URL=http://localhost:8081
KEYCLOAK_ADMIN_REALM=pos-bodega
KEYCLOAK_ADMIN_CLIENT_ID=vendeya-provisioning
KEYCLOAK_ADMIN_CLIENT_SECRET=
```

Completa `DB_PASSWORD` localmente con la misma contraseña que configuraste en
HeidiSQL. Completa `KEYCLOAK_ADMIN_CLIENT_SECRET` con el secreto local del
cliente de servicio de Keycloak. Ambos valores deben permanecer locales: no
compartas este archivo ni capturas de su contenido.

### Preparación del entorno cloud

El archivo `.env.cloud.example` enumera las variables requeridas y marcadores
para reemplazar cuando definas el proveedor y los dominios. No contiene
credenciales reales y no debe usarse como almacén de secretos. Configura
`DB_PASSWORD` y `KEYCLOAK_ADMIN_CLIENT_SECRET` en el gestor de secretos del
proveedor o de TeamCity. Las variables `KEYCLOAK_ISSUER_URI`,
`KEYCLOAK_JWK_SET_URI`, `KEYCLOAK_ADMIN_BASE_URL`, `KEYCLOAK_FRONTEND_REDIRECT_URI`
y `CORS_ALLOWED_ORIGINS` deben usar las direcciones públicas reales.

Arranca el backend con `SPRING_PROFILES_ACTIVE=cloud`. Ejecuta primero el SQL
inicial con una cuenta administradora; la cuenta usada por la aplicación debe
tener permisos de lectura y escritura necesarios para operar, no permisos de
administración del esquema. En Keycloak configura el cliente frontend con el
dominio de VendeYA en **Valid redirect URIs** y **Web origins**. El frontend
carga la URL HTTPS del backend y la URL de Keycloak desde la configuración de
`frontend/public/runtime-config.js`. El interceptor solo adjunta el JWT al
origen HTTPS configurado para la API; el backend permite el dominio del frontend
mediante `CORS_ALLOWED_ORIGINS`.

Después de compilar el frontend en Windows, el paso de publicación genera el
archivo público de runtime con la URL que proporciona TeamCity o el entorno de
despliegue (sin añadir secretos al bundle):

```powershell
cd frontend
npm run build
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\write-runtime-config.ps1
```

Define `VENDAYA_KEYCLOAK_URL` y `VENDAYA_API_URL` como URL HTTPS antes de
ejecutar el script. `VENDAYA_API_URL` debe ser el origen del backend; la app
agrega las rutas `/api`. El realm y cliente pueden ajustarse mediante
`VENDAYA_KEYCLOAK_REALM` y `VENDAYA_KEYCLOAK_CLIENT_ID`; sus valores
predeterminados son `pos-bodega` y `pos-bodega-frontend`. Publica luego
`frontend/dist/frontend/browser`.

## Keycloak

El backend y el frontend requieren tokens del realm `pos-bodega`. La imagen
incluye el realm y el cliente público `pos-bodega-frontend`, con roles
`ADMIN` y `VENDEDOR`. Para conservar realms anteriores, la aplicación también
reconoce `ADMINISTRACIÓN` como alias de `ADMIN` y `PROVEEDOR` como alias de
`VENDEDOR`; al crear nuevos vendedores usa `VENDEDOR` si existe y, en realms
anteriores, puede usar `PROVEEDOR`.

Puedes usar Keycloak con Docker Compose o una instalación ZIP. Con el ZIP,
inicia tu instalación con `.\bin\kc.bat start-dev --http-port=8081` y conserva
el realm existente `pos-bodega`; no necesitas Docker ni reimportar el realm.

Para Docker Compose:

1. Instala e inicia Docker Desktop.
2. Copia `.env.keycloak.example` a `.env.keycloak` y define una contraseña local
   fuerte para el administrador de Keycloak. `.env.keycloak` está excluido de Git.
3. Desde la raíz del proyecto ejecuta `docker compose up -d`.
4. Abre `http://localhost:8081/admin`, inicia sesión con las credenciales locales
   de `.env.keycloak` y selecciona el realm `pos-bodega`.
   El tema `vendeya` hereda las plantillas oficiales de `keycloak.v2` de
   Keycloak 26.2.5; la pantalla y el pie de página personalizados conservan el
   formulario, las acciones y el flujo de inicio de sesión nativos de Keycloak.

### Alta de vendedores e invitaciones

1. Crea o conserva la cuenta de aplicación `pos admin` con el rol `ADMIN`
   (en un realm anterior también se reconoce `ADMINISTRACIÓN`).
2. En **Realm settings → Email**, configura el SMTP del realm. Para Gmail usa
   `smtp.gmail.com`, puerto `587`, STARTTLS, tu dirección Gmail y una contraseña
   de aplicación de Google. No uses la contraseña normal de Gmail. Prueba y
   guarda la configuración; la contraseña de aplicación queda solo en Keycloak.
3. En **Clients**, crea `vendeya-provisioning` como cliente confidencial, activa
   **Service accounts** y desactiva los flujos de navegador que no necesita.
4. En **Service account roles**, filtra por el cliente `realm-management` y
   asigna solamente `manage-users` y `view-realm`.
5. En **Client scopes**, asigna el alcance integrado `kc-admin-api` al cliente
   `vendeya-provisioning` como alcance predeterminado. Keycloak 26.8.2 lo requiere
   para autorizar llamadas a la API administrativa.
6. Copia el secreto de **Credentials** al campo `KEYCLOAK_ADMIN_CLIENT_SECRET`
   de `.env.local` en el backend. No lo guardes en Angular ni en Git.
7. En VendeYA, entra a **Vendedores** y escribe el nombre y correo del vendedor.
   El backend crea su cuenta, asigna `VENDEDOR` (o el rol anterior `PROVEEDOR`)
   y solicita a Keycloak que envíe una invitación a **ese correo** para verificar
   la cuenta y crear una contraseña. El administrador no define ni recibe esa
   contraseña.

### Aplicar el tema VendeYA

La fuente `keycloak/themes/vendeya/login` se monta automáticamente en
`/opt/keycloak/themes:ro` y el realm importado selecciona `vendeya`, muestra
“VendeYA” y habilita español como idioma predeterminado y compatible.

Para una primera importación, el archivo
`keycloak/pos-bodega-realm.json` debe importarse al crear el contenedor con
`start-dev --import-realm`. Para un realm que ya existe:

1. Abre `http://localhost:8081/admin`.
2. Selecciona el realm `pos-bodega`.
3. Ve a **Realm settings → Themes**.
4. En **Login theme**, selecciona `vendeya` y guarda.
5. Reinicia el contenedor solo si hace falta recargar la carpeta de temas.

El servicio Compose no declara un volumen durable para los datos de Keycloak.
Exporta una copia de seguridad del realm y realiza una copia de seguridad de
los usuarios antes de recrear el contenedor. El cambio de tema no sustituye
ese respaldo. No se modifican usuarios, secretos ni datos del realm desde este
proyecto.

Un usuario vendedor solo puede registrar y consultar sus propias ventas. El
rol `ADMIN` puede administrar catálogos, inventario, vendedores, configuración
y reportes. El acceso al punto de venta y el registro de ventas están reservados
al rol `VENDEDOR`; `ADMIN` conserva el acceso de lectura al historial.

> Docker Desktop no está instalado en el entorno actual, así que todavía no se
> ha iniciado ni probado Keycloak aquí.

## Iniciar el backend

En VS Code, selecciona **Run and Debug → POS Bodega API** y pulsa F5. La
configuración local lee las credenciales de `.env.local`; Flyway aplica las
migraciones locales pendientes. Para cloud, usa el perfil `cloud` descrito arriba,
que valida el esquema manual sin ejecutar migraciones al arrancar.

- API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Contrato OpenAPI JSON: `http://localhost:8080/v3/api-docs`

## Iniciar el frontend

En una terminal de VS Code:

```powershell
Set-Location .\frontend
npm install
npm start
```

Abre `http://localhost:4200`. El proxy de desarrollo reenvía `/api` al backend.
El inicio de sesión redirige al formulario de Keycloak.

Springdoc publica el contrato a partir de los controladores y DTOs reales del
backend. Para regenerar los servicios Angular con OpenAPI Generator oficial,
ejecuta:

```powershell
Set-Location .\frontend
npm run generate-api
```

El comando ejecuta `OpenApiDocumentTest` para escribir el contrato en
`backend/target/generated/openapi.json` y luego genera el cliente en
`frontend/src/app/generated-api`.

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
  datos del negocio, dashboard y reportes. Los reportes permiten combinar
  filtros por fechas, vendedor, cliente, método de pago, estado y producto; su
  pantalla y estado de consulta están separados de `WorkspacePage`.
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
npm test -- --watch=false
npm run build
```

Las pruebas backend actuales cubren reglas de venta, configuración, mapeo de
inventario, productos, reportes, métodos de pago y vendedores. Las pruebas
frontend cubren componentes y servicios. Estas pruebas no sustituyen una prueba
de integración contra MariaDB ni una sesión real de Keycloak, necesarias para
validar la aplicación de extremo a extremo.

### Cobertura con SonarQube

Los proyectos frontend y backend se analizan por separado con sus archivos
`sonar-project.properties`. Ejecuta primero las pruebas para generar JaCoCo y
LCOV:

```powershell
Set-Location .\backend
mvn test
Set-Location ..\frontend
npm test -- --coverage
```

Con SonarQube disponible en `http://localhost:9000` y SonarScanner instalado en
el `PATH`, crea en SonarQube los proyectos con las claves `VendeYA-Backend` y
`vendeya-frontend` (o ajusta las claves de los archivos de propiedades para usar
proyectos existentes). Luego crea un token de análisis con permiso para cada
proyecto y úsalo solo en la sesión local de PowerShell (no lo escribas en el
repositorio ni lo compartas):

```powershell
$secureToken = Read-Host "Token de análisis del backend" -AsSecureString
$env:SONAR_TOKEN = [System.Net.NetworkCredential]::new("", $secureToken).Password
Set-Location ..\backend
sonar-scanner
Remove-Item Env:SONAR_TOKEN
$secureToken = Read-Host "Token de análisis del frontend" -AsSecureString
$env:SONAR_TOKEN = [System.Net.NetworkCredential]::new("", $secureToken).Password
Set-Location ..\frontend
sonar-scanner
Remove-Item Env:SONAR_TOKEN
```

Las exclusiones de cobertura no excluyen esos archivos del análisis estático:
el backend omite DTOs, mapeadores y la clase de arranque, y el frontend omite
plantillas HTML y el cliente OpenAPI generado. Revisa el porcentaje final en
cada proyecto de SonarQube; no representa la cobertura si los reportes no se
generaron antes del análisis.
