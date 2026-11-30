package com.posbodega.common.security;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class UsuarioActualService {

    private final VendedorRepository vendedorRepository;

    public UsuarioActualService(VendedorRepository vendedorRepository) {
        this.vendedorRepository = vendedorRepository;
    }

    public boolean esAdministrador() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
    }

    public Vendedor obtenerVendedorActual() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new RecursoNoEncontradoException("Identidad autenticada", 0L);
        }
        return vendedorRepository.findByIdentidadKeycloak(authentication.getName())
                .filter(Vendedor::isActivo)
                .orElseThrow(() -> new RecursoNoEncontradoException("Vendedor asociado a la identidad", 0L));
    }

    public String identidadActual() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new RecursoNoEncontradoException("Identidad autenticada", 0L);
        }
        return authentication.getName();
    }
}
