package com.posbodega.modules.reportes.service;

import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;

import java.time.LocalDate;

public interface ReportesService {
    ReporteVentasResponseDto ventas(LocalDate desde, LocalDate hasta);
}
