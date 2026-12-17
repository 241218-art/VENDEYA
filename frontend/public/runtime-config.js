// Configuración pública de despliegue. No guardar secretos en este archivo.
// El script de publicacion configura API, Keycloak, realm y cliente.
// Los valores vacios conservan el destino local de desarrollo.
window.__VENDEYA_CONFIG__ = window.__VENDEYA_CONFIG__ || {
  apiBaseUrl: '',
  keycloakUrl: '',
  keycloakRealm: 'pos-bodega',
  keycloakClientId: 'pos-bodega-frontend'
};
