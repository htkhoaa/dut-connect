package vn.edu.dut.connect.shared.application;

import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Shared transactional email client using Brevo HTTP REST API v3 over HTTPS (port 443).
 * Safe for Render Free where outbound SMTP ports are blocked.
 */
@Component
public class BrevoHttpEmailClient {

    public static final String DEFAULT_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
    private static final Logger log = LoggerFactory.getLogger(BrevoHttpEmailClient.class);

    public record Attachment(String name, byte[] content) {}

    public record EmailMessage(
        String toEmail,
        String toName,
        String subject,
        String htmlContent,
        String textContent,
        List<Attachment> attachments
    ) {}

    private final String apiKey;
    private final String fromEmail;
    private final String fromName;
    private final RestClient http;
    private final String endpoint;

    @Autowired
    public BrevoHttpEmailClient(
        @Value("${app.mail.brevo-api-key:}") String apiKey,
        @Value("${app.mail.from:}") String fromEmail,
        @Value("${app.mail.from-name:DUT Connect}") String fromName
    ) {
        this(apiKey, fromEmail, fromName, defaultClient(), DEFAULT_ENDPOINT);
    }

    public BrevoHttpEmailClient(
        String apiKey,
        String fromEmail,
        String fromName,
        RestClient http,
        String endpoint
    ) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.fromEmail = fromEmail == null ? "" : fromEmail.trim();
        this.fromName = fromName == null || fromName.isBlank() ? "DUT Connect" : fromName.trim();
        this.http = http;
        this.endpoint = endpoint;
    }

    private static RestClient defaultClient() {
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(5));
        requests.setReadTimeout(Duration.ofSeconds(10));
        return RestClient.builder().requestFactory(requests).build();
    }

    public boolean isConfigured() {
        return !apiKey.isBlank() && isValidEmailAddress(fromEmail);
    }

    /** Sends via Brevo API and maps errors to ApplicationFailure codes for per-recipient tracking. */
    public void sendStrict(EmailMessage message) {
        if (!isConfigured()) {
            throw new ApplicationFailure(503, "MAIL_UNAVAILABLE", "Brevo email is not configured");
        }
        if (message == null || !isValidEmailAddress(message.toEmail())) {
            throw new ApplicationFailure(400, "VALIDATION_ERROR", "Invalid recipient email");
        }
        try {
            postToBrevo(message);
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            String code = (status == 401 || status == 403)
                ? "MAIL_AUTHENTICATION_FAILED"
                : "MAIL_DELIVERY_FAILED";
            log.warn("Brevo email delivery failed status={}", status);
            throw new ApplicationFailure(502, code, "Brevo API rejected the message");
        } catch (Exception ex) {
            log.warn("Brevo email delivery failed error={}", ex.getClass().getSimpleName());
            throw new ApplicationFailure(
                502,
                "MAIL_CONNECTION_FAILED",
                "Brevo API could not be reached"
            );
        }
    }

    /** Best-effort delivery for async notifications; never throws and never logs the API key. */
    public boolean sendBestEffort(String flow, EmailMessage message) {
        if (!isConfigured()) {
            log.warn(
                "Brevo email skipped because APP_BREVO_API_KEY or APP_MAIL_FROM is not configured flow={}",
                flow
            );
            return false;
        }
        if (message == null || !isValidEmailAddress(message.toEmail())) {
            log.warn("Brevo email skipped because recipient address is invalid flow={}", flow);
            return false;
        }
        try {
            postToBrevo(message);
            return true;
        } catch (RestClientResponseException ex) {
            log.warn(
                "Brevo email delivery failed flow={} status={}",
                flow,
                ex.getStatusCode().value()
            );
            return false;
        } catch (Exception ex) {
            log.warn(
                "Brevo email delivery failed flow={} error={}",
                flow,
                ex.getClass().getSimpleName()
            );
            return false;
        }
    }

    private void postToBrevo(EmailMessage message) {
        Map<String, Object> toEntry = new LinkedHashMap<>();
        toEntry.put("email", message.toEmail().trim());
        if (message.toName() != null && !message.toName().isBlank()) {
            toEntry.put("name", message.toName().trim());
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", Map.of("name", fromName, "email", fromEmail));
        payload.put("to", List.of(toEntry));
        payload.put("subject", message.subject());
        if (message.htmlContent() != null && !message.htmlContent().isBlank()) {
            payload.put("htmlContent", message.htmlContent());
        }
        if (message.textContent() != null && !message.textContent().isBlank()) {
            payload.put("textContent", message.textContent());
        }
        if (message.attachments() != null && !message.attachments().isEmpty()) {
            List<Map<String, String>> encoded = message
                .attachments()
                .stream()
                .filter(a -> a != null && a.content() != null && a.content().length > 0)
                .map(a ->
                    Map.of(
                        "name",
                        a.name(),
                        "content",
                        Base64.getEncoder().encodeToString(a.content())
                    )
                )
                .toList();
            if (!encoded.isEmpty()) {
                payload.put("attachment", encoded);
            }
        }

        http
            .post()
            .uri(endpoint)
            .contentType(MediaType.APPLICATION_JSON)
            .accept(MediaType.APPLICATION_JSON)
            .header("api-key", apiKey)
            .body(payload)
            .retrieve()
            .toBodilessEntity();
    }

    static boolean isValidEmailAddress(String value) {
        if (value == null) return false;
        String trimmed = value.trim();
        int at = trimmed.indexOf('@');
        return at > 0 && at < trimmed.length() - 1 && !trimmed.contains(" ");
    }
}
