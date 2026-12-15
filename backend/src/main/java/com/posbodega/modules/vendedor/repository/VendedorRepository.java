package com.posbodega.modules.vendedor.repository;

import com.posbodega.modules.vendedor.domain.Vendedor;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VendedorRepository extends JpaRepository<Vendedor, Long> {
    java.util.Optional<Vendedor> findByIdentidadKeycloak(String identidadKeycloak);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Vendedor> findByCorreoIgnoreCase(String correo);
    boolean existsByCorreoIgnoreCase(String correo);
}
