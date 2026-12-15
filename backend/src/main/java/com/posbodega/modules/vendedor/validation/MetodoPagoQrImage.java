package com.posbodega.modules.vendedor.validation;

import java.util.Base64;

public final class MetodoPagoQrImage {

    public static final int MAX_DECODED_BYTES = 512 * 1024;
    private static final int MAX_BASE64_LENGTH = ((MAX_DECODED_BYTES + 2) / 3) * 4;
    public static final int MAX_DATA_URL_LENGTH = MAX_BASE64_LENGTH + 23;

    private MetodoPagoQrImage() {
    }

    public static boolean isValid(String dataUrl) {
        if (dataUrl == null || dataUrl.isEmpty()) {
            return true;
        }

        if (dataUrl.length() > MAX_DATA_URL_LENGTH) {
            return false;
        }

        String mediaType;
        if (dataUrl.startsWith("data:image/png;base64,")) {
            mediaType = "image/png";
        } else if (dataUrl.startsWith("data:image/jpeg;base64,")) {
            mediaType = "image/jpeg";
        } else if (dataUrl.startsWith("data:image/webp;base64,")) {
            mediaType = "image/webp";
        } else {
            return false;
        }

        byte[] image;
        try {
            image = Base64.getDecoder().decode(dataUrl.substring(dataUrl.indexOf(',') + 1));
        } catch (IllegalArgumentException exception) {
            return false;
        }

        return image.length > 0
                && image.length <= MAX_DECODED_BYTES
                && hasMatchingSignature(mediaType, image);
    }

    public static String normalize(String dataUrl) {
        return dataUrl == null || dataUrl.isEmpty() ? null : dataUrl;
    }

    private static boolean hasMatchingSignature(String mediaType, byte[] image) {
        return switch (mediaType) {
            case "image/png" -> image.length >= 8
                    && (image[0] & 0xff) == 0x89
                    && image[1] == 'P'
                    && image[2] == 'N'
                    && image[3] == 'G'
                    && (image[4] & 0xff) == 0x0d
                    && (image[5] & 0xff) == 0x0a
                    && (image[6] & 0xff) == 0x1a
                    && (image[7] & 0xff) == 0x0a;
            case "image/jpeg" -> image.length >= 3
                    && (image[0] & 0xff) == 0xff
                    && (image[1] & 0xff) == 0xd8
                    && (image[2] & 0xff) == 0xff;
            case "image/webp" -> image.length >= 12
                    && image[0] == 'R'
                    && image[1] == 'I'
                    && image[2] == 'F'
                    && image[3] == 'F'
                    && image[8] == 'W'
                    && image[9] == 'E'
                    && image[10] == 'B'
                    && image[11] == 'P';
            default -> false;
        };
    }
}
