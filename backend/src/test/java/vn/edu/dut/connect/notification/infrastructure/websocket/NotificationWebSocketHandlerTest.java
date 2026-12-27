package vn.edu.dut.connect.notification.infrastructure.websocket;

import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.shared.application.UserSessionsRevokedEvent;

class NotificationWebSocketHandlerTest {

    private final JwtDecoder jwtDecoder = mock(JwtDecoder.class);
    private final IdentityDirectoryPort identities = mock(IdentityDirectoryPort.class);
    private final NotificationWebSocketHandler handler = new NotificationWebSocketHandler(
        new ObjectMapper(),
        jwtDecoder,
        identities
    );

    @Test
    void closesExpiredSessionInMemoryOnPingWithoutDatabaseLookup() throws Exception {
        UUID userId = UUID.randomUUID();
        WebSocketSession session = mock(WebSocketSession.class);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("userId", userId);
        attrs.put("expiresAt", Instant.now().minusSeconds(5));
        when(session.getAttributes()).thenReturn(attrs);
        when(session.isOpen()).thenReturn(true);

        handler.handleTextMessage(session, new TextMessage("ping"));

        verify(session).close(CloseStatus.POLICY_VIOLATION);
        verifyNoInteractions(identities);
    }

    @Test
    void closesUserSessionsOnRevocationEvent() throws Exception {
        UUID userId = UUID.randomUUID();
        WebSocketSession session = mock(WebSocketSession.class);
        Map<String, Object> attrs = new HashMap<>();
        when(session.getAttributes()).thenReturn(attrs);
        when(session.getUri()).thenReturn(URI.create("wss://example.test/ws/notifications?token=valid-token"));
        when(session.isOpen()).thenReturn(true);
        when(session.getId()).thenReturn("s-1");

        Jwt jwt = Jwt.withTokenValue("valid-token")
            .header("alg", "HS256")
            .subject(userId.toString())
            .issuedAt(Instant.now().minusSeconds(10))
            .expiresAt(Instant.now().plusSeconds(300))
            .build();
        when(jwtDecoder.decode("valid-token")).thenReturn(jwt);
        when(identities.findAccount(userId)).thenReturn(
            Optional.of(
                new IdentityDirectoryPort.Account(userId, "102210001", "102210001@sv1.dut.udn.vn", "Student", false, true)
            )
        );

        handler.afterConnectionEstablished(session);
        handler.onUserSessionsRevoked(new UserSessionsRevokedEvent(userId, "SUSPENDED"));

        verify(session).close(CloseStatus.POLICY_VIOLATION);
    }
}
