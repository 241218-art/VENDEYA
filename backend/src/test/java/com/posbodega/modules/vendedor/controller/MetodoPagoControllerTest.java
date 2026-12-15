package com.posbodega.modules.vendedor.controller;

import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.domain.ModoReferencia;
import com.posbodega.modules.vendedor.dto.MetodoPagoRequestDto;
import com.posbodega.modules.vendedor.mapper.MetodoPagoMapper;
import com.posbodega.modules.vendedor.repository.MetodoPagoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MetodoPagoControllerTest {

    private MetodoPagoRepository repository;
    private MetodoPagoController controller;

    @BeforeEach
    void setUp() {
        repository = mock(MetodoPagoRepository.class);
        MetodoPagoMapper mapper = Mappers.getMapper(MetodoPagoMapper.class);
        controller = new MetodoPagoController(repository, mapper);
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsMethodAndReturnsConfiguredQrImage() {
        String qrImage = "data:image/png;base64,iVBORw0KGgo=";
        var response = controller.crear(new MetodoPagoRequestDto("Yape", false, qrImage));

        assertEquals(qrImage, response.imagenQr());
    }

    @Test
    void createsMethodWithOptionalReferenceModeAndInactiveState() {
        var response = controller.crear(new MetodoPagoRequestDto(
                "Transferencia", false, ModoReferencia.OPCIONAL, null, false
        ));

        assertEquals(ModoReferencia.OPCIONAL, response.modoReferencia());
        assertEquals(false, response.requiereReferencia());
        assertEquals(false, response.activo());
    }

    @Test
    void updatesReferenceModeAndStatusWithoutLosingQrImage() {
        MetodoPago method = new MetodoPago();
        method.setNombre("Transferencia");
        method.setModoReferencia(ModoReferencia.NO_REQUERIDA);
        method.setImagenQr("data:image/png;base64,iVBORw0KGgo=");
        method.setActivo(true);
        when(repository.findById(2L)).thenReturn(Optional.of(method));

        var response = controller.actualizar(2L, new MetodoPagoRequestDto(
                "Transferencia", false, ModoReferencia.OPCIONAL, null, false
        ));

        assertEquals(ModoReferencia.OPCIONAL, response.modoReferencia());
        assertEquals(false, response.requiereReferencia());
        assertEquals(false, response.activo());
        assertEquals(method.getImagenQr(), response.imagenQr());
    }

    @Test
    void preservesQrWhenAnOlderClientOmitsItAndClearsItWhenRequested() {
        MetodoPago method = new MetodoPago();
        method.setNombre("Yape");
        method.setImagenQr("data:image/png;base64,iVBORw0KGgo=");
        when(repository.findById(1L)).thenReturn(Optional.of(method));

        var preserved = controller.actualizar(1L, new MetodoPagoRequestDto("Yape", false, null));
        assertEquals(method.getImagenQr(), preserved.imagenQr());

        var cleared = controller.actualizar(1L, new MetodoPagoRequestDto("Yape", false, ""));
        assertNull(cleared.imagenQr());
    }
}
