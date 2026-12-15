package com.posbodega.common.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import io.swagger.v3.oas.models.tags.Tag;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI vendeyaOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("VENDEYA API")
                        .version("1.0.0")
                        .description("API REST del sistema VENDEYA."))
                .servers(List.of(new Server().url("/")))
                .tags(List.of(
                        new Tag().name("Categorias"),
                        new Tag().name("Productos"),
                        new Tag().name("Inventario"),
                        new Tag().name("Vendedores"),
                        new Tag().name("MetodosPago"),
                        new Tag().name("Ventas"),
                        new Tag().name("Dashboard"),
                        new Tag().name("Reportes"),
                        new Tag().name("Configuracion"),
                        new Tag().name("Salud")
                ))
                .components(new Components().addSecuritySchemes(
                        "bearerAuth",
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                ));
    }

    @Bean
    OpenApiCustomizer jsonContentTypes() {
        return openApi -> openApi.getPaths().values().forEach(path ->
                path.readOperations().forEach(operation -> {
                    if (operation.getRequestBody() != null) {
                        normalizeJsonContent(operation.getRequestBody().getContent());
                    }
                    operation.getResponses().values().forEach(response ->
                            normalizeJsonContent(response.getContent()));
                }));
    }

    @Bean
    OpenApiCustomizer endpointSecurityRequirements() {
        return openApi -> openApi.getPaths().forEach((path, pathItem) ->
                pathItem.readOperations().forEach(operation -> {
                    if (!"/api/salud".equals(path)) {
                        operation.addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
                    }
                }));
    }

    private static void normalizeJsonContent(Content content) {
        if (content == null) {
            return;
        }
        io.swagger.v3.oas.models.media.MediaType wildcardContent = content.remove("*/*");
        if (wildcardContent != null) {
            content.addMediaType(MediaType.APPLICATION_JSON_VALUE, wildcardContent);
        }
    }
}
