package com.posbodega.modules.dashboard.controller;

import com.posbodega.modules.dashboard.dto.DashboardResponseDto;
import com.posbodega.modules.dashboard.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping
    public DashboardResponseDto resumen() {
        return service.obtenerResumen();
    }
}
