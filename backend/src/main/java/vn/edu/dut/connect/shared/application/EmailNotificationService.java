package vn.edu.dut.connect.shared.application;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);
    private final Optional<JavaMailSender> sender;
    private final BrevoHttpEmailClient brevo;
    private final boolean enabled;
    private final String from;

    public boolean available() {
        return enabled && sender.isPresent();
    }

    public EmailNotificationService(
        ObjectProvider<JavaMailSender> sender,
        BrevoHttpEmailClient brevo,
        @Value("${app.mail.enabled:false}") boolean enabled,
        @Value("${app.mail.from:}") String from
    ) {
        this.sender = Optional.ofNullable(sender.getIfAvailable());
        this.brevo = brevo;
        this.enabled = enabled;
        this.from = from;
    }

    public void loginLink(String email, String link) {
        send(
            email,
            "Đăng nhập DUT Connect",
            "<p>Nhấn vào liên kết sau để đăng nhập DUT Connect:</p><p><a href=\"" +
                escape(link) +
                "\">Đăng nhập an toàn</a></p><p>Liên kết có hiệu lực trong 15 phút và chỉ dùng một lần.</p>",
            null
        );
    }

    @org.springframework.scheduling.annotation.Async
    public void participationAccepted(String email, String name, String campaign) {
        String subject = "Bạn đã được chấp nhận tham gia chiến dịch";
        String html =
            "<p>Chào " +
            escape(name) +
            ",</p><p>Bạn đã được chấp nhận tham gia chiến dịch <strong>" +
            escape(campaign) +
            "</strong> trên DUT Connect.</p>";
        String text =
            "Chào " +
            name +
            ",\nBạn đã được chấp nhận tham gia chiến dịch " +
            campaign +
            " trên DUT Connect.";
        sendVolunteerNotification("participationAccepted", email, name, subject, html, text, null);
    }

    @org.springframework.scheduling.annotation.Async
    public void completionCertificate(String email, String name, String campaign, String hours) {
        String title = "Chứng nhận tham gia - " + campaign;
        String body =
            "<h1>Chứng nhận tham gia</h1><p>Xác nhận " +
            escape(name) +
            " đã hoàn thành chiến dịch <strong>" +
            escape(campaign) +
            "</strong>.</p><p>Số giờ được xác minh: <strong>" +
            escape(hours) +
            "</strong></p><p>DUT Connect</p>";
        String text =
            "Chứng nhận tham gia\nXác nhận " +
            name +
            " đã hoàn thành chiến dịch " +
            campaign +
            ".\nSố giờ được xác minh: " +
            hours +
            "\nDUT Connect";
        sendVolunteerNotification(
            "completionCertificate",
            email,
            name,
            title,
            body,
            text,
            new Attachment("certificate.html", body)
        );
    }

    private void sendVolunteerNotification(
        String flow,
        String recipient,
        String recipientName,
        String subject,
        String html,
        String text,
        Attachment attachment
    ) {
        if (brevo.isConfigured()) {
            List<BrevoHttpEmailClient.Attachment> attachments =
                attachment != null
                    ? List.of(
                          new BrevoHttpEmailClient.Attachment(
                              attachment.name(),
                              attachment.content().getBytes(StandardCharsets.UTF_8)
                          )
                      )
                    : List.of();
            brevo.sendBestEffort(
                flow,
                new BrevoHttpEmailClient.EmailMessage(
                    recipient,
                    recipientName,
                    subject,
                    html,
                    text,
                    attachments
                )
            );
            return;
        }
        if (enabled) {
            send(recipient, subject, html, attachment);
            return;
        }
        log.warn(
            "Volunteer email skipped because APP_BREVO_API_KEY or APP_MAIL_FROM is not configured flow={}",
            flow
        );
    }

    public void sendWithImageAttachment(
        String recipient,
        String subject,
        String html,
        String attachmentName,
        byte[] imageBytes,
        String contentType
    ) {
        if (!enabled) {
            throw new ApplicationFailure(503, "MAIL_UNAVAILABLE", "Email delivery is disabled");
        }
        JavaMailSender mail = sender.orElseThrow(() ->
            new IllegalStateException("Email is enabled but SMTP is not configured")
        );
        try {
            var message = mail.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(html, true);
            if (imageBytes != null && imageBytes.length > 0) {
                var resource = new ByteArrayResource(imageBytes);
                helper.addAttachment(
                    attachmentName,
                    resource,
                    contentType != null ? contentType : "image/png"
                );
                try {
                    helper.addInline(
                        "certificateImage",
                        resource,
                        contentType != null ? contentType : "image/png"
                    );
                } catch (Exception ignored) {}
            }
            mail.send(message);
        } catch (Exception ex) {
            Throwable root = ex;
            while (root.getCause() != null && root.getCause() != root) root = root.getCause();
            String code =
                ex instanceof MailAuthenticationException
                    ? "MAIL_AUTHENTICATION_FAILED"
                    : root instanceof java.net.SocketTimeoutException ||
                        root instanceof java.net.ConnectException ||
                        root instanceof java.net.UnknownHostException
                      ? "MAIL_CONNECTION_FAILED"
                      : "MAIL_DELIVERY_FAILED";
            log.error(
                "Email notification failed error={} root={}",
                ex.getClass().getSimpleName(),
                root.getClass().getSimpleName()
            );
            throw new ApplicationFailure(
                502,
                code,
                "Email provider rejected the message or could not be reached"
            );
        }
    }

    private void send(String recipient, String subject, String html, Attachment attachment) {
        if (!enabled) {
            log.info(
                "Email notification skipped because APP_MAIL_ENABLED=false subject={}",
                subject
            );
            return;
        }
        JavaMailSender mail = sender.orElse(null);
        if (mail == null) {
            log.warn(
                "Email notification skipped because SMTP is not configured subject={}",
                subject
            );
            return;
        }
        try {
            var message = mail.createMimeMessage();
            var helper = new MimeMessageHelper(
                message,
                attachment != null,
                StandardCharsets.UTF_8.name()
            );
            helper.setFrom(from);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(html, true);
            if (attachment != null) helper.addAttachment(
                attachment.name(),
                new ByteArrayResource(attachment.content().getBytes(StandardCharsets.UTF_8))
            );
            mail.send(message);
        } catch (Exception ex) {
            log.warn(
                "Email notification skipped due to SMTP failure subject={} error={}",
                subject,
                ex.getClass().getSimpleName()
            );
        }
    }

    private static String escape(String value) {
        return value
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;");
    }

    private record Attachment(String name, String content) {}
}
