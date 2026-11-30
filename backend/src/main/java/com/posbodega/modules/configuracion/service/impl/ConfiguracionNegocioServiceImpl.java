package com.posbodega.modules.configuracion.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.configuracion.domain.ConfiguracionNegocio;
import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import com.posbodega.modules.configuracion.repository.ConfiguracionNegocioRepository;
import com.posbodega.modules.configuracion.service.ConfiguracionNegocioService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ConfiguracionNegocioServiceImpl implements ConfiguracionNegocioService {

    private final ConfiguracionNegocioRepository repository;

    public ConfiguracionNegocioServiceImpl(ConfiguracionNegocioRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional(readOnly = true)
    public ConfiguracionNegocioDto obtener() {
        return repository.findFirstByOrderByIdAsc()
                .map(ConfiguracionNegocioServiceImpl::toDto)
                .orElseThrow(() -> new RecursoNoEncontradoException("Configuración del negocio", 1L));
    }

    @Override
    public ConfiguracionNegocioDto actualizar(ConfiguracionNegocioDto request) {
        ConfiguracionNegocio config = repository.findFirstByOrderByIdAsc()
                .orElseGet(ConfiguracionNegocio::new);
        config.setNombre(request.nombre().trim());
        config.setIdentificacionFiscal(clean(request.identificacionFiscal()));
        config.setDireccion(clean(request.direccion()));
        config.setTelefono(clean(request.telefono()));
        config.setCorreo(clean(request.correo()));
        config.setMoneda(request.moneda().trim().toUpperCase());
        return toDto(repository.save(config));
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static ConfiguracionNegocioDto toDto(ConfiguracionNegocio config) {
        return new ConfiguracionNegocioDto(
                config.getNombre(),
                config.getIdentificacionFiscal(),
                config.getDireccion(),
                config.getTelefono(),
                config.getCorreo(),
                config.getMoneda(),
                config.getActualizadoEn()
        );
    }
}
