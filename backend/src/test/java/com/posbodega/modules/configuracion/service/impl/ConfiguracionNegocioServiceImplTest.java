package com.posbodega.modules.configuracion.service.impl;

import com.posbodega.modules.configuracion.domain.ConfiguracionNegocio;
import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import com.posbodega.modules.configuracion.mapper.ConfiguracionNegocioMapper;
import com.posbodega.modules.configuracion.repository.ConfiguracionNegocioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConfiguracionNegocioServiceImplTest {

    @Mock
    private ConfiguracionNegocioRepository repository;

    @Mock
    private ConfiguracionNegocioMapper mapper;

    @InjectMocks
    private ConfiguracionNegocioServiceImpl service;

    @Test
    void updatesTicketPreferencesWithoutReplacingTheExistingConfiguration() {
        ConfiguracionNegocio existing = new ConfiguracionNegocio();
        existing.setNombre("Bodega Central");
        existing.setMoneda("PEN");
        ConfiguracionNegocioDto request = new ConfiguracionNegocioDto(
                "Bodega Central", null, null, null, null, "PEN",
                "S/.", "Gracias por su compra", "80", null
        );
        when(repository.findFirstByOrderByIdAsc()).thenReturn(Optional.of(existing));
        when(repository.save(any(ConfiguracionNegocio.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(mapper.toDto(existing)).thenReturn(request);

        ConfiguracionNegocioDto result = service.actualizar(request);

        assertSame(request, result);
        assertEquals("Bodega Central", existing.getNombre());
        assertEquals("S/.", existing.getSimboloMoneda());
        assertEquals("Gracias por su compra", existing.getMensajePieTicket());
        assertEquals("80", existing.getTamanoPapel());
        verify(mapper).update(request, existing);
        verify(repository).save(existing);
    }

    @Test
    void suppliesDefaultsWhenNewPreferencesAreAbsentFromAnOlderClient() {
        ConfiguracionNegocioDto request = new ConfiguracionNegocioDto(
                "Bodega Nueva", null, null, null, null, "PEN",
                null, null, null, null
        );
        when(repository.findFirstByOrderByIdAsc()).thenReturn(Optional.empty());
        when(repository.save(any(ConfiguracionNegocio.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(mapper.toDto(any(ConfiguracionNegocio.class))).thenAnswer(invocation -> request);

        service.actualizar(request);

        ArgumentCaptor<ConfiguracionNegocio> captor = ArgumentCaptor.forClass(ConfiguracionNegocio.class);
        verify(repository).save(captor.capture());
        assertEquals("S/", captor.getValue().getSimboloMoneda());
        assertEquals("58", captor.getValue().getTamanoPapel());
    }
}
