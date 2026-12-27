package vn.edu.dut.connect.shared.application;

/** Raw binary media loaded on demand outside JPA entities. */
public record BinaryMedia(byte[] data, String contentType) {
    public boolean isEmpty() {
        return data == null || data.length == 0;
    }
}
