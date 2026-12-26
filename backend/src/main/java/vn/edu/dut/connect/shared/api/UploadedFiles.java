package vn.edu.dut.connect.shared.api;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

/** Small shared validation for gallery media and receipts. Never trust the browser MIME type. */
public final class UploadedFiles {

    public static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;
    public static final long MAX_VIDEO_BYTES = 25L * 1024 * 1024;

    public record FileData(byte[] bytes, String contentType) {}

    private UploadedFiles() {}

    public static FileData image(MultipartFile file) throws IOException {
        byte[] bytes = read(file, MAX_IMAGE_BYTES);
        return decodeImage(bytes);
    }

    public static FileData galleryMedia(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > MAX_VIDEO_BYTES) {
            throw invalidGalleryMedia();
        }
        byte[] bytes = file.getBytes();
        String videoType = detectVideoContentType(bytes);
        if (videoType != null) {
            return new FileData(bytes, videoType);
        }
        if (bytes.length > MAX_IMAGE_BYTES) {
            throw invalidGalleryMedia();
        }
        try {
            return decodeImage(bytes);
        } catch (ApplicationFailure e) {
            throw invalidGalleryMedia();
        }
    }

    public static FileData receipt(MultipartFile file) throws IOException {
        byte[] bytes = read(file, MAX_IMAGE_BYTES);
        if (
            bytes.length >= 5 &&
            new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")
        ) {
            return new FileData(bytes, "application/pdf");
        }
        return decodeImage(bytes);
    }

    private static FileData decodeImage(byte[] bytes) throws IOException {
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalid();
            var reader = readers.next();
            try {
                reader.setInput(input);
                String format = reader.getFormatName().toLowerCase(java.util.Locale.ROOT);
                if (!java.util.Set.of("png", "jpeg", "jpg").contains(format)) throw invalid();
                int width = reader.getWidth(0),
                    height = reader.getHeight(0);
                if (
                    width > 4096 || height > 4096 || (long) width * height > 8_000_000
                ) throw invalid();
                var image = reader.read(0);
                var output = new ByteArrayOutputStream();
                String outputFormat = format.equals("png") ? "png" : "jpeg";
                ImageIO.write(image, outputFormat, output);
                if (output.size() > MAX_IMAGE_BYTES) throw invalid();
                return new FileData(output.toByteArray(), "image/" + outputFormat);
            } finally {
                reader.dispose();
            }
        } catch (javax.imageio.IIOException e) {
            throw invalid();
        }
    }

    private static String detectVideoContentType(byte[] bytes) {
        if (bytes.length >= 12) {
            // ISO Base Media File Format (MP4 / MOV): bytes 4..7 == "ftyp"
            if (
                bytes[4] == 'f' &&
                bytes[5] == 't' &&
                bytes[6] == 'y' &&
                bytes[7] == 'p'
            ) {
                String brand = new String(bytes, 8, 4, StandardCharsets.US_ASCII);
                if ("qt  ".equals(brand)) {
                    return "video/quicktime";
                }
                return "video/mp4";
            }
        }
        if (bytes.length >= 4) {
            // WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
            if (
                (bytes[0] & 0xFF) == 0x1A &&
                (bytes[1] & 0xFF) == 0x45 &&
                (bytes[2] & 0xFF) == 0xDF &&
                (bytes[3] & 0xFF) == 0xA3
            ) {
                return "video/webm";
            }
        }
        return null;
    }

    private static byte[] read(MultipartFile file, long maxBytes) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > maxBytes) throw invalid();
        return file.getBytes();
    }

    private static ApplicationFailure invalid() {
        return new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Use a PNG/JPEG image up to 5 MB, 4096 pixels per side and 8 megapixels (or PDF for an expense receipt)"
        );
    }

    private static ApplicationFailure invalidGalleryMedia() {
        return new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Use a PNG/JPEG image (up to 5 MB) or MP4/WebM/MOV video (up to 25 MB)"
        );
    }
}
