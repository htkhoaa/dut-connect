package vn.edu.dut.connect.shared.api;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import vn.edu.dut.connect.shared.application.ApplicationFailure;
import static org.junit.jupiter.api.Assertions.*;

class UploadedFilesTest {
    @Test void rejectsSvgEvenWhenBrowserCallsItJpeg() {
        var file = new MockMultipartFile("file", "photo.jpg", "image/jpeg", "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>".getBytes());
        assertThrows(ApplicationFailure.class, () -> UploadedFiles.image(file));
    }

    @Test void determinesTypeFromImageBytes() throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", output);
        var image = UploadedFiles.image(new MockMultipartFile("file", "wrong.jpg", "text/html", output.toByteArray()));
        assertEquals("image/png", image.contentType());
        assertNotNull(ImageIO.read(new java.io.ByteArrayInputStream(image.bytes())));
    }

    @Test void rejectsOversizedDimensionsBeforeDecodingPixels() throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(4097, 1, BufferedImage.TYPE_INT_RGB), "png", output);
        var file = new MockMultipartFile("file", "large.png", "image/png", output.toByteArray());
        assertThrows(ApplicationFailure.class, () -> UploadedFiles.image(file));
    }

    @Test void acceptsPdfReceiptButNotAsGalleryImage() throws Exception {
        var file = new MockMultipartFile("file", "receipt.pdf", "application/pdf", "%PDF-1.4\nexample".getBytes());
        assertEquals("application/pdf", UploadedFiles.receipt(file).contentType());
        assertThrows(ApplicationFailure.class, () -> UploadedFiles.image(file));
    }

    @Test void detectsMp4QuickTimeWebmAndPngInGalleryMedia() throws Exception {
        byte[] mp4 = new byte[] {0x00, 0x00, 0x00, 0x18, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm', 0x00, 0x00, 0x00, 0x00};
        assertEquals("video/mp4", UploadedFiles.galleryMedia(new MockMultipartFile("file", "clip.mp4", "application/octet-stream", mp4)).contentType());

        byte[] mov = new byte[] {0x00, 0x00, 0x00, 0x14, 'f', 't', 'y', 'p', 'q', 't', ' ', ' ', 0x00, 0x00, 0x00, 0x00};
        assertEquals("video/quicktime", UploadedFiles.galleryMedia(new MockMultipartFile("file", "clip.mov", "video/quicktime", mov)).contentType());

        byte[] webm = new byte[] {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10};
        assertEquals("video/webm", UploadedFiles.galleryMedia(new MockMultipartFile("file", "clip.webm", "video/webm", webm)).contentType());

        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", output);
        assertEquals("image/png", UploadedFiles.galleryMedia(new MockMultipartFile("file", "photo.png", "image/png", output.toByteArray())).contentType());

        var bogus = new MockMultipartFile("file", "fake.mp4", "video/mp4", "not-a-video-file".getBytes());
        assertThrows(ApplicationFailure.class, () -> UploadedFiles.galleryMedia(bogus));
    }
}
