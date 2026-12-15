package com.posbodega.common.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.MOCK,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:openapi;MODE=MariaDB",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.jpa.hibernate.ddl-auto=none",
                "spring.flyway.enabled=false"
        }
)
@AutoConfigureMockMvc
class OpenApiDocumentTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void exposesOnlyTheHealthResourceWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/api/salud"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("UP"))
                .andExpect(jsonPath("$.aplicacion").value("VendeYA"));

        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void generatesAndWritesTheSpringdocContractForAngularGeneration() throws Exception {
        String content = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode document = objectMapper.readTree(content);

        assertTrue(document.path("openapi").asText().startsWith("3."));
        assertEquals("VENDEYA API", document.path("info").path("title").asText());
        assertTrue(document.path("paths").has("/api/ventas"));
        assertTrue(document.path("paths").has("/api/reportes/ventas"));
        assertTrue(document.path("paths").has("/api/salud"));
        assertFalse(document.path("paths").path("/api/salud").path("get").has("security"));
        JsonNode inventoryResponseContent = document.path("paths")
                .path("/api/inventario")
                .path("get")
                .path("responses")
                .path("200")
                .path("content");
        assertTrue(inventoryResponseContent.has("application/json"));
        assertFalse(inventoryResponseContent.has("*/*"));
        JsonNode saleRequestContent = document.path("paths")
                .path("/api/ventas")
                .path("post")
                .path("requestBody")
                .path("content");
        assertTrue(saleRequestContent.has("application/json"));
        assertFalse(saleRequestContent.has("*/*"));
        assertEquals(
                "http",
                document.path("components").path("securitySchemes").path("bearerAuth").path("type").asText()
        );

        Path output = Path.of("target", "generated", "openapi.json");
        Files.createDirectories(output.getParent());
        Files.writeString(output, content);
    }
}
