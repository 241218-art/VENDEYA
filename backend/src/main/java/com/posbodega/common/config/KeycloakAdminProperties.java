package com.posbodega.common.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "vendeya.keycloak.admin")
public record KeycloakAdminProperties(
        String baseUrl,
        String realm,
        String clientId,
        String clientSecret,
        String frontendClientId,
        String frontendRedirectUri,
        int invitationLifespanSeconds
) {
    @Override
    public String toString() {
        return "KeycloakAdminProperties[baseUrl=" + baseUrl
                + ", realm=" + realm
                + ", clientId=" + clientId
                + ", clientSecret=[redacted]"
                + ", frontendClientId=" + frontendClientId
                + ", frontendRedirectUri=" + frontendRedirectUri
                + ", invitationLifespanSeconds=" + invitationLifespanSeconds + "]";
    }
}
