package vn.edu.dut.connect.donation.application;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import vn.edu.dut.connect.donation.domain.PaymentViolation;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@Service
public class PaymentCallbackService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(
        PaymentCallbackService.class
    );

    public record Acknowledgment(int return_code, String return_message) {}

    private final PaymentService payments;

    public PaymentCallbackService(PaymentService payments) {
        this.payments = payments;
    }

    public Acknowledgment receivePayOS(String body) {
        if (body == null || body.length() > 65536) return invalid();
        try {
            payments.callback("payos", new PaymentGateway.Callback(body, "", 0));
            return new Acknowledgment(0, "Success");
        } catch (PaymentViolation | DataIntegrityViolationException e) {
            log.warn("PayOS webhook rejected failureType={}", e.getClass().getSimpleName());
            return invalid();
        } catch (ApplicationFailure e) {
            log.warn("PayOS webhook rejected code={} status={}", e.code(), e.status());
            return e.status() >= 500 ? new Acknowledgment(1, "Temporarily unavailable") : invalid();
        } catch (Exception e) {
            log.warn("PayOS webhook exception", e);
            return invalid();
        }
    }

    private static Acknowledgment invalid() {
        return new Acknowledgment(2, "Invalid");
    }
}
