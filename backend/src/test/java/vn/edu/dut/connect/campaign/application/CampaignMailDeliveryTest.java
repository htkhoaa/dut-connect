package vn.edu.dut.connect.campaign.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.shared.application.ApplicationFailure;
import vn.edu.dut.connect.shared.application.BrevoHttpEmailClient;
import vn.edu.dut.connect.shared.application.EmailNotificationService;

class CampaignMailDeliveryTest {

    private static ObjectProvider<JavaMailSender> emptyMailProvider() {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);
        return provider;
    }

    @Test
    void sendsCampaignThankYouViaBrevoWithPngAttachmentEvenWhenAppMailEnabledIsFalse() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var brevo = new BrevoHttpEmailClient(
            "xkeysib-campaign-key",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var smtp = new EmailNotificationService(
            emptyMailProvider(),
            brevo,
            false,
            "verified@dutconnect.org"
        );
        var identities = mock(IdentityDirectoryPort.class);
        var encoder = mock(JwtEncoder.class);
        var delivery = new CampaignMailDelivery(
            brevo,
            smtp,
            identities,
            encoder,
            new ObjectMapper(),
            "https://dutconnect.vercel.app/api/mail-relay"
        );

        assertFalse(smtp.available());
        assertTrue(delivery.available());

        byte[] pngBytes = new byte[] { (byte) 0x89, 0x50, 0x4E, 0x47, 1, 2, 3, 4 };
        String expectedBase64 = Base64.getEncoder().encodeToString(pngBytes);
        String html = CampaignThankYouEmailTemplate.buildDonationEmailHtml(
            "Nguyen Van A",
            "102210001",
            "Ánh sáng Trà My",
            "500.000",
            "Cảm ơn bạn!"
        );

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("api-key", "xkeysib-campaign-key"))
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andExpect(jsonPath("$.sender.email").value("verified@dutconnect.org"))
            .andExpect(jsonPath("$.sender.name").value("DUT Connect"))
            .andExpect(jsonPath("$.to[0].email").value("102210001@sv1.dut.udn.vn"))
            .andExpect(jsonPath("$.subject").value("[DUT Connect] Thư cảm ơn"))
            .andExpect(jsonPath("$.attachment[0].name").value("Giay_Chung_Nhan_DUT_102210001.png"))
            .andExpect(jsonPath("$.attachment[0].content").value(expectedBase64))
            .andExpect(request -> {
                String body = request.getBody().toString();
                assertFalse(body.contains("cid:certificateImage"));
            })
            .andRespond(withSuccess("{\"messageId\":\"<c1>\"}", MediaType.APPLICATION_JSON));

        assertDoesNotThrow(() ->
            delivery.send(
                UUID.randomUUID(),
                "102210001@sv1.dut.udn.vn",
                "[DUT Connect] Thư cảm ơn",
                html,
                "Giay_Chung_Nhan_DUT_102210001.png",
                pngBytes,
                "image/png"
            )
        );

        server.verify();
        // Direct Brevo path must bypass Vercel mail-relay completely
        verifyNoInteractions(identities, encoder);
    }

    @Test
    void propagatesPerRecipientErrorCodesWhenBrevoFails() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var brevo = new BrevoHttpEmailClient(
            "xkeysib-campaign-key",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var smtp = new EmailNotificationService(
            emptyMailProvider(),
            brevo,
            false,
            "verified@dutconnect.org"
        );
        var delivery = new CampaignMailDelivery(
            brevo,
            smtp,
            mock(IdentityDirectoryPort.class),
            mock(JwtEncoder.class),
            new ObjectMapper(),
            ""
        );

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(request -> {
                throw new IOException("timeout");
            });

        byte[] pngBytes = new byte[] { 1, 2, 3 };
        var authFail = assertThrows(
            ApplicationFailure.class,
            () ->
                delivery.send(
                    UUID.randomUUID(),
                    "102210001@sv1.dut.udn.vn",
                    "Subj",
                    "<p>Hi</p>",
                    "cert.png",
                    pngBytes,
                    "image/png"
                )
        );
        assertEquals("MAIL_AUTHENTICATION_FAILED", authFail.code());

        var connFail = assertThrows(
            ApplicationFailure.class,
            () ->
                delivery.send(
                    UUID.randomUUID(),
                    "102210001@sv1.dut.udn.vn",
                    "Subj",
                    "<p>Hi</p>",
                    "cert.png",
                    pngBytes,
                    "image/png"
                )
        );
        assertEquals("MAIL_CONNECTION_FAILED", connFail.code());
        server.verify();
    }

    @Test
    void fallsBackToRelayAvailabilityWhenBrevoKeyMissing() {
        var brevo = new BrevoHttpEmailClient(
            "",
            "",
            "DUT Connect",
            RestClient.builder().build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var smtp = new EmailNotificationService(emptyMailProvider(), brevo, false, "");
        var withRelay = new CampaignMailDelivery(
            brevo,
            smtp,
            mock(IdentityDirectoryPort.class),
            mock(JwtEncoder.class),
            new ObjectMapper(),
            "https://dutconnect.vercel.app/api/mail-relay"
        );
        var withoutRelay = new CampaignMailDelivery(
            brevo,
            smtp,
            mock(IdentityDirectoryPort.class),
            mock(JwtEncoder.class),
            new ObjectMapper(),
            ""
        );

        assertTrue(withRelay.available());
        assertFalse(withoutRelay.available());
    }
}
