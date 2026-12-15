package com.posbodega.modules.vendedor.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.AssertTrue;
import com.posbodega.modules.vendedor.validation.MetodoPagoQrImage;
import com.posbodega.modules.vendedor.domain.ModoReferencia;

public record MetodoPagoRequestDto(
        @NotBlank @Size(max = 80) String nombre,
        Boolean requiereReferencia,
        ModoReferencia modoReferencia,
        @Size(max = MetodoPagoQrImage.MAX_DATA_URL_LENGTH) String imagenQr,
        Boolean activo
) {
    public MetodoPagoRequestDto(String nombre, boolean requiereReferencia, String imagenQr) {
        this(nombre, requiereReferencia, null, imagenQr, null);
    }

    public MetodoPagoRequestDto(String nombre, boolean requiereReferencia) {
        this(nombre, requiereReferencia, null, null, null);
    }

    public ModoReferencia modoReferenciaEfectivo() {
        if (modoReferencia != null) return modoReferencia;
        return Boolean.TRUE.equals(requiereReferencia) ? ModoReferencia.OBLIGATORIA : ModoReferencia.NO_REQUERIDA;
    }

    @AssertTrue(message = "La imagen QR debe ser PNG, JPEG o WebP y no superar 512 KiB")
    public boolean isImagenQrValida() {
        return MetodoPagoQrImage.isValid(imagenQr);
    }
}
