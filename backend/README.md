# Backend POS Bodega

La guía general de instalación, Keycloak y frontend está en el [README principal](../README.md).

## Requisitos

- JDK 21
- Maven 3.9 o compatible
- MariaDB Server en `127.0.0.1:3306`
- HeidiSQL para administrar MariaDB

## Crear la base de datos en HeidiSQL

1. Conecta a MariaDB con el host, puerto y usuario de tu sesión.
2. Abre una pestaña de consulta SQL.
3. Ejecuta el contenido de `database/00_create_database.sql`.
4. Actualiza el árbol de bases de datos y verifica que exista `pos_bodega`.

En desarrollo local, Flyway aplica y registra V1–V14 al iniciar Spring Boot.
No cambies `ddl-auto` a `update`.

Para una base nueva de nube, ejecuta `database/00_create_database.sql` y luego
`database/01_create_initial_schema.sql` una sola vez con una cuenta
administradora. El segundo script crea el esquema completo y los datos iniciales
de métodos de pago y consumidor final. Arranca con el perfil
`cloud`: Flyway está desactivado y Hibernate usa `ddl-auto=validate`, por lo que
el backend falla si falta una tabla o columna, pero no crea ni altera tablas.
Conservamos las migraciones V1–V14 como historial y para el flujo local.

## Configuración de conexión

El proyecto utiliza estas variables de entorno:

- `DB_URL`: opcional; por defecto `jdbc:mariadb://localhost:3306/pos_bodega`
- `DB_USERNAME`: usuario MariaDB (la configuración de VS Code usa `pos_bodega_app`)
- `DB_PASSWORD`: contraseña MariaDB, configurada localmente en `.env.local`
- `SERVER_PORT`: opcional; por defecto `8080`
- `KEYCLOAK_ADMIN_BASE_URL`: URL base de Keycloak; por defecto `http://localhost:8081`
- `KEYCLOAK_ADMIN_REALM`: realm para crear vendedores; por defecto `pos-bodega`
- `KEYCLOAK_ADMIN_CLIENT_ID`: cliente de servicio; por defecto `vendeya-provisioning`
- `KEYCLOAK_ADMIN_CLIENT_SECRET`: secreto del cliente de servicio, solo en entorno local
- `KEYCLOAK_FRONTEND_CLIENT_ID`: cliente OIDC de la app; por defecto `pos-bodega-frontend`
- `KEYCLOAK_FRONTEND_REDIRECT_URI`: destino del enlace de invitación; por defecto `http://localhost:4200/`
- `CORS_ALLOWED_ORIGINS`: orígenes permitidos separados por coma; localmente usa Angular en los puertos `4200` de localhost.

El perfil cloud requiere `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`,
`KEYCLOAK_ISSUER_URI`, `KEYCLOAK_JWK_SET_URI`, `KEYCLOAK_ADMIN_BASE_URL`,
`KEYCLOAK_ADMIN_CLIENT_SECRET`, `KEYCLOAK_FRONTEND_REDIRECT_URI`,
`JWT_AUDIENCE` y `CORS_ALLOWED_ORIGINS`. Consulta `.env.cloud.example` para los marcadores de
dominios. Define contraseñas y secretos en el gestor de secretos de tu proveedor
o de TeamCity; nunca guardes ese ejemplo con valores reales.

La creación de vendedores usa la cuenta de servicio del cliente confidencial de
Keycloak, con los roles `realm-management/manage-users` y `view-realm`. El secreto
se queda en el backend. Keycloak debe tener configurado SMTP para enviar una
invitación que solicite verificar el correo y establecer la contraseña. El secreto
SMTP de Gmail se configura únicamente en **Realm settings → Email**; no se guarda
en Angular ni en el repositorio.
En Keycloak 26.8 o posterior, asigna además el alcance integrado `kc-admin-api`
al cliente `vendeya-provisioning` como alcance predeterminado; el backend lo
solicita explícitamente al obtener el token de servicio.

### Crear el usuario de aplicación

1. En HeidiSQL, abre `database/02_create_app_user.sql`.
2. En la pestaña de consulta, reemplaza `REPLACE_WITH_A_STRONG_PASSWORD` por una contraseña nueva que tú elijas.
3. Ejecuta el script conectado con una cuenta que pueda crear usuarios y conceder permisos.
4. No guardes los cambios del archivo con la contraseña ni la compartas por el chat.

El usuario local tiene permisos para que Flyway aplique migraciones. Para nube,
usa una cuenta distinta de ejecución con permisos de lectura y escritura de los
datos; no le concedas `CREATE`, `ALTER` ni `DROP` si el esquema se administra
manualmente. El ejemplo `database/03_create_cloud_runtime_user.sql` crea esa
cuenta de ejecución con permisos de datos solamente; reemplaza el host y la
contraseña en la sesión SQL, sin guardar esos valores en el archivo.

### Iniciar el backend desde VS Code

Abre `.env.local` en la raíz del proyecto y escribe la contraseña local después
de `DB_PASSWORD=`. Guarda el archivo; está excluido de Git. Luego selecciona
**Run and Debug** → **POS Bodega API** y pulsa F5. No compartas el archivo ni
capturas que muestren su contenido.

También puedes iniciar con PowerShell después de definir `DB_USERNAME` y
`DB_PASSWORD` en la sesión local:

```powershell
mvn spring-boot:run
```

Para verificar el perfil cloud localmente, carga variables válidas de una base
ya inicializada y ejecuta `mvn spring-boot:run -Dspring-boot.run.profiles=cloud`.
El log debe indicar el perfil `cloud`, no mostrar una ejecución de migraciones
Flyway y terminar el arranque con éxito tras validar el esquema.

No escribas contraseñas reales en este archivo ni las agregues al control de
versiones.

## Compilar y probar

Desde la carpeta `backend`:

```powershell
mvn test
```

## API disponible

- `GET /api/categorias`
- `GET /api/categorias/{id}`
- `POST /api/categorias`
- `PUT /api/categorias/{id}`
- `PATCH /api/categorias/{id}`
- `DELETE /api/categorias/{id}` (desactiva)
- `GET /api/productos`
- `GET /api/productos/{id}`
- `POST /api/productos`
- `PUT /api/productos/{id}`
- `PATCH /api/productos/{id}`
- `DELETE /api/productos/{id}` (desactiva)
- `GET, POST /api/vendedores` (administración)
- `PATCH /api/vendedores/{id}/estado`
- `GET /api/vendedores/me` (vendedor autenticado)
- `GET /api/metodos-pago` y `GET /api/metodos-pago/admin`
- `POST /api/metodos-pago`, `PUT /api/metodos-pago/{id}`,
  `PATCH /api/metodos-pago/{id}/estado`
- `GET /api/inventario` y `GET /api/inventario/movimientos`
- `POST /api/inventario/movimientos`
- `GET, POST /api/ventas`
- `GET /api/ventas/{id}`
- `POST /api/ventas/{id}/anulacion`
- `GET /api/dashboard`
- `GET /api/reportes/ventas?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`
- `GET, PUT /api/configuracion/negocio`

Los endpoints de negocio requieren JWT del realm `pos-bodega` enviado como
Bearer token en la cabecera `Authorization`, y las sesiones son stateless. Por
eso CSRF se ignora solo en `/api/**`; fuera de la API la protección permanece
activa. Swagger/OpenAPI se puede consultar sin autenticación. Springdoc genera
el contrato desde los controladores y DTOs en `/v3/api-docs`; Swagger UI consume
esa especificación. El frontend ejecuta `OpenApiDocumentTest` para guardar una
copia reproducible en `target/generated/openapi.json`, que OpenAPI Generator
usa al ejecutar `npm run generate-api`.
