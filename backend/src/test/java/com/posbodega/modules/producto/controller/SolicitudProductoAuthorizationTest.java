package com.posbodega.modules.producto.controller;

import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import com.posbodega.modules.producto.dto.SolicitudProductoRecibidaDto;
import com.posbodega.modules.producto.dto.SolicitudProductoResponseDto;
import com.posbodega.modules.producto.service.SolicitudProductoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.MOCK,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:product-request-auth;MODE=MariaDB",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.jpa.hibernate.ddl-auto=none",
                "spring.flyway.enabled=false"
        }
)
@AutoConfigureMockMvc
class SolicitudProductoAuthorizationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SolicitudProductoService service;

    @Test
    void vendorCanSubmitRequestAndAdminCanReviewIt() throws Exception {
        when(service.registrar("123456", null, "seller-sub"))
                .thenReturn(new SolicitudProductoRecibidaDto(
                        "123456", null, EstadoSolicitudProducto.PENDIENTE, false
                ));
        when(service.listarPendientes()).thenReturn(List.of(
                new SolicitudProductoResponseDto(
                        1L, "123456", null, EstadoSolicitudProducto.PENDIENTE,
                        "Vendedor", "seller@example.test", Instant.parse("2026-01-01T10:00:00Z")
                )
        ));

        mockMvc.perform(post("/api/productos/solicitudes")
                        .with(jwt().jwt(token -> token.subject("seller-sub")).authorities(() -> "ROLE_VENDEDOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigoBarras":"123456"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(get("/api/productos/solicitudes")
                        .with(jwt().authorities(() -> "ROLE_ADMIN")))
                .andExpect(status().isOk());

        verify(service).registrar("123456", null, "seller-sub");
        verify(service).listarPendientes();
    }

    @Test
    void vendorCannotReadTheAdminRequestQueue() throws Exception {
        mockMvc.perform(get("/api/productos/solicitudes")
                        .with(jwt().authorities(() -> "ROLE_VENDEDOR")))
                .andExpect(status().isForbidden());

        verify(service, never()).listarPendientes();
    }

    @Test
    void adminCannotSubmitVendorRequests() throws Exception {
        mockMvc.perform(post("/api/productos/solicitudes")
                        .with(jwt().authorities(() -> "ROLE_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigoBarras":"123456"}
                                """))
                .andExpect(status().isForbidden());

        verify(service, never()).registrar(any(), any(), any());
    }

    @Test
    void adminCanMarkARequestAsAttended() throws Exception {
        when(service.cambiarEstado(1L, EstadoSolicitudProducto.ATENDIDA))
                .thenReturn(new SolicitudProductoResponseDto(
                        1L, "123456", null, EstadoSolicitudProducto.ATENDIDA,
                        "Vendedor", "seller@example.test", Instant.parse("2026-01-01T10:00:00Z")
                ));

        mockMvc.perform(patch("/api/productos/solicitudes/1")
                        .with(jwt().authorities(() -> "ROLE_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"ATENDIDA"}
                                """))
                .andExpect(status().isOk());

        verify(service).cambiarEstado(1L, EstadoSolicitudProducto.ATENDIDA);
    }
}
