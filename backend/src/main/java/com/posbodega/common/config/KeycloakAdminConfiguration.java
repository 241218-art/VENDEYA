package com.posbodega.common.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(KeycloakAdminProperties.class)
public class KeycloakAdminConfiguration {

    @Bean
    RestClient keycloakAdminRestClient(RestClient.Builder builder, KeycloakAdminProperties properties) {
        return builder.baseUrl(properties.baseUrl()).build();
    }
}
