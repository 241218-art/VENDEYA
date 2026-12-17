package com.posbodega.modules.venta.controller;

import com.posbodega.modules.venta.dto.VentaRequestDto;
import com.posbodega.modules.venta.dto.VentaResponseDto;
import com.posbodega.modules.venta.service.VentaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.MOCK,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:venta-auth;MODE=MariaDB",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.jpa.hibernate.ddl-auto=none",
                "spring.flyway.enabled=false"
        }
)
@AutoConfigureMockMvc
class VentaAuthorizationTest {

    private static final String VALID_SALE = """
            {
              "vendedorId": 1,
              "descuento": 0.00,
              "detalles": [{"productoId": 1, "cantidad": 1}],
              "pagos": [{"metodoPagoId": 1, "monto": 10.00}]
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private VentaService ventaService;

    @Test
    void vendorCanCreateSale() throws Exception {
        when(ventaService.crear(any(VentaRequestDto.class))).thenReturn(saleResponse());

        mockMvc.perform(post("/api/ventas")
                        .with(jwt().authorities(() -> "ROLE_VENDEDOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SALE))
                .andExpect(status().isCreated());

        verify(ventaService).crear(any(VentaRequestDto.class));
    }

    @Test
    void adminCannotCreateSale() throws Exception {
        mockMvc.perform(post("/api/ventas")
                        .with(jwt().authorities(() -> "ROLE_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SALE))
                .andExpect(status().isForbidden());

        verify(ventaService, never()).crear(any(VentaRequestDto.class));
    }

    @Test
    void userWithoutVendorRoleCannotCreateSale() throws Exception {
        mockMvc.perform(post("/api/ventas")
                        .with(jwt().authorities(() -> "ROLE_AUDITOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SALE))
                .andExpect(status().isForbidden());

        verify(ventaService, never()).crear(any(VentaRequestDto.class));
    }

    @Test
    void adminWithVendorRoleStillCannotCreateSale() throws Exception {
        mockMvc.perform(post("/api/ventas")
                        .with(jwt().authorities(() -> "ROLE_ADMIN", () -> "ROLE_VENDEDOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SALE))
                .andExpect(status().isForbidden());

        verify(ventaService, never()).crear(any(VentaRequestDto.class));
    }

    @Test
    void adminCanStillReadSalesHistory() throws Exception {
        when(ventaService.listar()).thenReturn(List.of());

        mockMvc.perform(get("/api/ventas")
                        .with(jwt().authorities(() -> "ROLE_ADMIN")))
                .andExpect(status().isOk());

        verify(ventaService).listar();
    }

    private VentaResponseDto saleResponse() {
        return new VentaResponseDto(
                1L,
                "B001-000001",
                Instant.parse("2026-01-01T10:00:00Z"),
                1L,
                "Vendedor",
                null,
                null,
                new BigDecimal("10.00"),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                new BigDecimal("10.00"),
                new BigDecimal("4.00"),
                "COMPLETADA",
                null,
                List.of(),
                List.of()
        );
    }
}
