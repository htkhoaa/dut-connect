package vn.edu.dut.connect.shared.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import vn.edu.dut.connect.campaign.application.CampaignMailDelivery;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;

class EmailNotificationServiceTest {

    @Test
    void skipsCleanlyWhenEnabledWithoutJavaMailSender() {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);

        var service = new EmailNotificationService(provider, true, "noreply@dut-connect.local");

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

        var service = new EmailNotificationService(provider, true, "noreply@dut-connect.local");

        assertDoesNotThrow(() -> service.loginLink("123456789@sv1.dut.udn.vn", "https://dutconnect.vercel.app/login?token=abc"));
        assertDoesNotThrow(() -> service.participationAccepted("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh"));
        assertDoesNotThrow(() -> service.completionCertificate("123456789@sv1.dut.udn.vn", "Nguyen Van A", "Mua he xanh", "12"));
    }

    @Test
    void campaignMailRelayRemainsAvailableWhenRenderDirectMailIsDisabled() {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);
        var smtp = new EmailNotificationService(provider, false, "noreply@dut-connect.local");
        var delivery = new CampaignMailDelivery(
            smtp,
            mock(IdentityDirectoryPort.class),
            mock(JwtEncoder.class),
            new ObjectMapper(),
            "https://dutconnect.vercel.app/api/mail-relay"
        );

        assertFalse(smtp.available());
        assertTrue(delivery.available());
    }
}
