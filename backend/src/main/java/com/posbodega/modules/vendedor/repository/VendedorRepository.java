package com.posbodega.modules.vendedor.repository;

import com.posbodega.modules.vendedor.domain.Vendedor;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VendedorRepository extends JpaRepository<Vendedor, Long> {
    java.util.Optional<Vendedor> findByIdentidadKeycloak(String identidadKeycloak);
}
