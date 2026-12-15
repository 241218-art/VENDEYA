package com.posbodega.modules.vendedor.validation;

import com.posbodega.modules.vendedor.dto.MetodoPagoRequestDto;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MetodoPagoQrImageTest {

    @Test
    void acceptsSupportedFormatsWithMatchingSignatures() {
        assertTrue(MetodoPagoQrImage.isValid(dataUrl("image/png",
                new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10})));
        assertTrue(MetodoPagoQrImage.isValid(dataUrl("image/jpeg",
                new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff})));
        assertTrue(MetodoPagoQrImage.isValid(dataUrl("image/webp",
                new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'})));
    }

    @Test
    void rejectsUnsupportedOrMismatchedDataUrlsAndOversizedImages() {
        assertFalse(MetodoPagoQrImage.isValid("data:image/gif;base64,R0lGODlh"));
        assertFalse(MetodoPagoQrImage.isValid(dataUrl("image/png", new byte[]{1, 2, 3})));
        assertFalse(MetodoPagoQrImage.isValid("data:image/png;base64,not-base64"));
        assertFalse(MetodoPagoQrImage.isValid("x".repeat(MetodoPagoQrImage.MAX_DATA_URL_LENGTH + 1)));

        byte[] oversized = new byte[MetodoPagoQrImage.MAX_DECODED_BYTES + 1];
        oversized[0] = (byte) 0x89;
        oversized[1] = 'P';
        oversized[2] = 'N';
        oversized[3] = 'G';
        oversized[4] = 13;
        oversized[5] = 10;
        oversized[6] = 26;
        oversized[7] = 10;
        assertFalse(MetodoPagoQrImage.isValid(dataUrl("image/png", oversized)));
    }

    @Test
    void acceptsMissingImageAndRejectsEmptyOrIncorrectSignatures() {
        assertTrue(MetodoPagoQrImage.isValid(null));
        assertTrue(MetodoPagoQrImage.isValid(""));
        assertFalse(MetodoPagoQrImage.isValid(dataUrl("image/png", new byte[0])));
        assertFalse(MetodoPagoQrImage.isValid(dataUrl("image/jpeg", new byte[]{1, 2})));
        assertFalse(MetodoPagoQrImage.isValid(dataUrl("image/webp", new byte[]{1, 2, 3})));

        assertInvalidSignatureAtPositions("image/png",
                new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10},
                0, 1, 2, 3, 4, 5, 6, 7);
        assertInvalidSignatureAtPositions("image/jpeg",
                new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff},
                0, 1, 2);
        assertInvalidSignatureAtPositions("image/webp",
                new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'},
                0, 1, 2, 3, 8, 9, 10, 11);
    }

    @Test
    void normalizesAnEmptyImageAsRemoval() {
        assertNull(MetodoPagoQrImage.normalize(""));
        assertNull(MetodoPagoQrImage.normalize(null));
        assertEquals("data:image/png;base64,AA==",
                MetodoPagoQrImage.normalize("data:image/png;base64,AA=="));
    }

    @Test
    void requestValidationRejectsInvalidQrDataUrls() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            var request = new MetodoPagoRequestDto("Yape", false, "data:image/gif;base64,R0lGODlh");

            assertTrue(validator.validate(new MetodoPagoRequestDto("Efectivo", false)).isEmpty());
            assertFalse(validator.validate(request).isEmpty());
        }
    }

    private String dataUrl(String type, byte[] image) {
        return "data:" + type + ";base64," + Base64.getEncoder().encodeToString(image);
    }

    private void assertInvalidSignatureAtPositions(String type, byte[] signature, int... positions) {
        for (int index : positions) {
            byte[] invalidSignature = signature.clone();
            invalidSignature[index] ^= 0x01;
            assertFalse(MetodoPagoQrImage.isValid(dataUrl(type, invalidSignature)),
                    type + " signature position " + index);
        }
    }
}
