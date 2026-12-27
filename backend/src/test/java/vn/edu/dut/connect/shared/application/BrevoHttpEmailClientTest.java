package vn.edu.dut.connect.shared.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class BrevoHttpEmailClientTest {

    @Test
    void sendsJsonPayloadWithAndWithoutPngBase64Attachment() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new BrevoHttpEmailClient(
            "xkeysib-test-key",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );

        assertTrue(client.isConfigured());

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("api-key", "xkeysib-test-key"))
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andExpect(jsonPath("$.sender.email").value("verified@dutconnect.org"))
            .andExpect(jsonPath("$.sender.name").value("DUT Connect"))
            .andExpect(jsonPath("$.to[0].email").value("102210001@sv1.dut.udn.vn"))
            .andExpect(jsonPath("$.to[0].name").value("Nguyen Van A"))
            .andExpect(jsonPath("$.subject").value("Subject 1"))
            .andExpect(jsonPath("$.htmlContent").value("<p>Hello</p>"))
            .andExpect(jsonPath("$.textContent").value("Hello"))
            .andExpect(jsonPath("$.attachment").doesNotExist())
            .andRespond(withSuccess("{\"messageId\":\"<m1>\"}", MediaType.APPLICATION_JSON));

        byte[] pngBytes = new byte[] { (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        String expectedBase64 = Base64.getEncoder().encodeToString(pngBytes);

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("api-key", "xkeysib-test-key"))
            .andExpect(jsonPath("$.attachment[0].name").value("Giay_Chung_Nhan_DUT_102210001.png"))
            .andExpect(jsonPath("$.attachment[0].content").value(expectedBase64))
            .andRespond(withSuccess("{\"messageId\":\"<m2>\"}", MediaType.APPLICATION_JSON));

        assertTrue(
            client.sendBestEffort(
                "testFlow",
                new BrevoHttpEmailClient.EmailMessage(
                    "102210001@sv1.dut.udn.vn",
                    "Nguyen Van A",
                    "Subject 1",
                    "<p>Hello</p>",
                    "Hello",
                    List.of()
                )
            )
        );
        assertDoesNotThrow(() ->
            client.sendStrict(
                new BrevoHttpEmailClient.EmailMessage(
                    "102210001@sv1.dut.udn.vn",
                    null,
                    "Thư cảm ơn",
                    "<p>Cảm ơn</p>",
                    null,
                    List.of(
                        new BrevoHttpEmailClient.Attachment(
                            "Giay_Chung_Nhan_DUT_102210001.png",
                            pngBytes
                        )
                    )
                )
            )
        );
        server.verify();
    }

    @Test
    void skipsWhenUnconfiguredWithoutHttpCalls() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();

        var missingKey = new BrevoHttpEmailClient(
            "  ",
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );
        var missingFrom = new BrevoHttpEmailClient(
            "xkeysib-test-key",
            "",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );

        assertFalse(missingKey.isConfigured());
        assertFalse(missingFrom.isConfigured());

        var msg = new BrevoHttpEmailClient.EmailMessage(
            "102210001@sv1.dut.udn.vn",
            "Student",
            "Subj",
            "<p>Hi</p>",
            "Hi",
            List.of()
        );
        assertFalse(missingKey.sendBestEffort("test", msg));
        assertFalse(missingFrom.sendBestEffort("test", msg));
        var ex = assertThrows(ApplicationFailure.class, () -> missingKey.sendStrict(msg));
        assertEquals(503, ex.status());
        assertEquals("MAIL_UNAVAILABLE", ex.code());

        server.verify();
    }

    @Test
    void mapsErrorsCleanlyAndNeverLogsApiKey() {
        String secretKey = "xkeysib-ultra-secret-do-not-log-99999";
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new BrevoHttpEmailClient(
            secretKey,
            "verified@dutconnect.org",
            "DUT Connect",
            builder.build(),
            BrevoHttpEmailClient.DEFAULT_ENDPOINT
        );

        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(
                withStatus(HttpStatus.UNAUTHORIZED).body(
                    "{\"message\":\"bad key " + secretKey + "\"}"
                )
            );
        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(withServerError());
        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(request -> {
                throw new IOException("Read timed out");
            });
        server
            .expect(requestTo(BrevoHttpEmailClient.DEFAULT_ENDPOINT))
            .andRespond(withStatus(HttpStatus.FORBIDDEN));

        var msg = new BrevoHttpEmailClient.EmailMessage(
            "102210001@sv1.dut.udn.vn",
            "Student",
            "Subj",
            "<p>Hi</p>",
            "Hi",
            List.of(
                new BrevoHttpEmailClient.Attachment(
                    "certificate.html",
                    "<h1>OK</h1>".getBytes(StandardCharsets.UTF_8)
                )
            )
        );

        Logger logger = (Logger) LoggerFactory.getLogger(BrevoHttpEmailClient.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            assertFalse(client.sendBestEffort("participationAccepted", msg));

            var serverErr = assertThrows(ApplicationFailure.class, () -> client.sendStrict(msg));
            assertEquals("MAIL_DELIVERY_FAILED", serverErr.code());
            assertFalse(serverErr.getMessage().contains(secretKey));

            var connErr = assertThrows(ApplicationFailure.class, () -> client.sendStrict(msg));
            assertEquals("MAIL_CONNECTION_FAILED", connErr.code());

            var authErr = assertThrows(ApplicationFailure.class, () -> client.sendStrict(msg));
            assertEquals("MAIL_AUTHENTICATION_FAILED", authErr.code());
        } finally {
            logger.detachAppender(appender);
        }

        server.verify();
        assertTrue(appender.list.stream().anyMatch(e -> e.getFormattedMessage().contains("status=401")));
        assertTrue(appender.list.stream().anyMatch(e -> e.getFormattedMessage().contains("status=500")));
        assertTrue(appender.list.stream().anyMatch(e -> e.getFormattedMessage().contains("status=403")));
        for (ILoggingEvent event : appender.list) {
            assertFalse(
                event.getFormattedMessage().contains(secretKey),
                "API key must never appear in log output"
            );
        }
    }
}
