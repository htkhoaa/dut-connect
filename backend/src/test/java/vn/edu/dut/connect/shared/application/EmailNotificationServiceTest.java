package vn.edu.dut.connect.shared.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class EmailNotificationServiceTest {

    private static ObjectProvider<JavaMailSender> emptyMailProvider() {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);
        return provider;
    }

    private static BrevoHttpEmailClient unconfiguredBrevo() {
        return new BrevoHttpEmailClient(
            "",
            "",
            "DUT Connect",
            RestClient.builder().build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
    }

    @Test
    void volunteerFlowsSendViaBrevoEvenWhenAppMailEnabledIsFalse() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var brevo = new BrevoHttpEmailClient(
            "xkeysib-volunteer-key",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var service = new EmailNotificationService(
            emptyMailProvider(),
            brevo,
            false,
            "verified@dutconnect.org"
        );

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("api-key", "xkeysib-volunteer-key"))
            .andExpect(jsonPath("$.sender.email").value("verified@dutconnect.org"))
            .andExpect(jsonPath("$.to[0].email").value("123456789@sv1.dut.udn.vn"))
            .andExpect(jsonPath("$.subject").value("Bạn đã được chấp nhận tham gia chiến dịch"))
            .andExpect(jsonPath("$.attachment").doesNotExist())
            .andRespond(withSuccess("{\"messageId\":\"<v1>\"}", MediaType.APPLICATION_JSON));

        String expectedHtml =
            "<h1>Chứng nhận tham gia</h1><p>Xác nhận Nguyen Van A đã hoàn thành chiến dịch " +
            "<strong>Mùa hè xanh</strong>.</p><p>Số giờ được xác minh: <strong>12</strong></p>" +
            "<p>DUT Connect</p>";
        String expectedBase64 = Base64.getEncoder()
            .encodeToString(expectedHtml.getBytes(StandardCharsets.UTF_8));

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("api-key", "xkeysib-volunteer-key"))
            .andExpect(jsonPath("$.subject").value("Chứng nhận tham gia - Mùa hè xanh"))
            .andExpect(jsonPath("$.attachment[0].name").value("certificate.html"))
            .andExpect(jsonPath("$.attachment[0].content").value(expectedBase64))
            .andRespond(withSuccess("{\"messageId\":\"<v2>\"}", MediaType.APPLICATION_JSON));

        assertDoesNotThrow(() ->
            service.participationAccepted("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mùa hè xanh")
        );
        assertDoesNotThrow(() ->
            service.completionCertificate("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mùa hè xanh", "12")
        );
        // loginLink must not invoke Brevo HTTP API
        assertDoesNotThrow(() ->
            service.loginLink("123456789@sv1.dut.udn.vn", "https://dutconnect.vercel.app/login?token=abc")
        );
        server.verify();
    }

    @Test
    void skipsCleanlyWhenUnconfiguredAndDisabled() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var brevo = new BrevoHttpEmailClient(
            "",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var service = new EmailNotificationService(
            emptyMailProvider(),
            brevo,
            false,
            "verified@dutconnect.org"
        );

        assertDoesNotThrow(() ->
            service.participationAccepted("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mùa hè xanh")
        );
        assertDoesNotThrow(() ->
            service.completionCertificate("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mùa hè xanh", "8")
        );
        server.verify();
    }

    @Test
    void skipsCleanlyWhenEnabledWithoutJavaMailSender() {
        var service = new EmailNotificationService(
            emptyMailProvider(),
            unconfiguredBrevo(),
            true,
            "noreply@dut-connect.local"
        );

        assertDoesNotThrow(() -> service.loginLink("123456789@sv1.dut.udn.vn", "https://dutconnect.vercel.app/login?token=abc"));
        assertDoesNotThrow(() -> service.participationAccepted("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh"));
        assertDoesNotThrow(() -> service.completionCertificate("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh", "12"));
    }

    @Test
    void swallowsSmtpFailuresOnDirectMailFlows() {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage mimeMessage = mock(MimeMessage.class);
        when(provider.getIfAvailable()).thenReturn(sender);
        when(sender.createMimeMessage()).thenReturn(mimeMessage);
        doThrow(new MailSendException("SMTP port blocked")).when(sender).send(mimeMessage);

        var service = new EmailNotificationService(
            provider,
            unconfiguredBrevo(),
            true,
            "noreply@dut-connect.local"
        );

        assertDoesNotThrow(() -> service.loginLink("123456789@sv1.dut.udn.vn", "https://dutconnect.vercel.app/login?token=abc"));
        assertDoesNotThrow(() -> service.participationAccepted("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh"));
        assertDoesNotThrow(() -> service.completionCertificate("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh", "12"));
    }
}
