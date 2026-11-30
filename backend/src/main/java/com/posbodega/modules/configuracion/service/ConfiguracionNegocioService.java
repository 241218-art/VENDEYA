package com.posbodega.modules.configuracion.service;

import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;

public interface ConfiguracionNegocioService {
    ConfiguracionNegocioDto obtener();
    ConfiguracionNegocioDto actualizar(ConfiguracionNegocioDto request);
}
