package com.posbodega.modules.configuracion.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.configuracion.domain.ConfiguracionNegocio;
import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import com.posbodega.modules.configuracion.mapper.ConfiguracionNegocioMapper;
import com.posbodega.modules.configuracion.repository.ConfiguracionNegocioRepository;
import com.posbodega.modules.configuracion.service.ConfiguracionNegocioService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ConfiguracionNegocioServiceImpl implements ConfiguracionNegocioService {

    private final ConfiguracionNegocioRepository repository;
    private final ConfiguracionNegocioMapper mapper;

    public ConfiguracionNegocioServiceImpl(
            ConfiguracionNegocioRepository repository,
            ConfiguracionNegocioMapper mapper
    ) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    public ConfiguracionNegocioDto obtener() {
        return repository.findFirstByOrderByIdAsc()
                .map(mapper::toDto)
                .orElseThrow(() -> new RecursoNoEncontradoException("Configuración del negocio", 1L));
    }

    @Override
    public ConfiguracionNegocioDto actualizar(ConfiguracionNegocioDto request) {
        ConfiguracionNegocio config = repository.findFirstByOrderByIdAsc()
                .orElseGet(ConfiguracionNegocio::new);
        mapper.update(request, config);
        config.setNombre(request.nombre().trim());
        config.setIdentificacionFiscal(clean(request.identificacionFiscal()));
        config.setDireccion(clean(request.direccion()));
        config.setTelefono(clean(request.telefono()));
        config.setCorreo(clean(request.correo()));
        config.setMoneda(request.moneda().trim().toUpperCase());
        config.setSimboloMoneda(clean(request.simboloMoneda()) == null ? "S/" : clean(request.simboloMoneda()));
        config.setMensajePieTicket(clean(request.mensajePieTicket()));
        config.setTamanoPapel("80".equals(request.tamanoPapel()) ? "80" : "58");
        return mapper.toDto(repository.save(config));
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

}
