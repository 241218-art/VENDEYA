package com.posbodega.modules.configuracion.repository;

import com.posbodega.modules.configuracion.domain.ConfiguracionNegocio;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ConfiguracionNegocioRepository extends JpaRepository<ConfiguracionNegocio, Long> {
    Optional<ConfiguracionNegocio> findFirstByOrderByIdAsc();
}
