package vn.edu.dut.connect.notification.infrastructure.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.shared.application.UserSessionsRevokedEvent;

@Component
public class NotificationWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(NotificationWebSocketHandler.class);
    private final Map<UUID, Set<WebSocketSession>> userSessions = new ConcurrentHashMap<>();
    private final Set<WebSocketSession> allSessions = ConcurrentHashMap.newKeySet();
    private final ObjectMapper json;
    private final JwtDecoder jwtDecoder;
    private final IdentityDirectoryPort identities;

    public NotificationWebSocketHandler(
        ObjectMapper json,
        JwtDecoder jwtDecoder,
        IdentityDirectoryPort identities
    ) {
        this.json = json;
        this.jwtDecoder = jwtDecoder;
        this.identities = identities;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        String rawToken = extractRawToken(session);
        if (rawToken != null) {
            UUID userId = validateToken(session, rawToken);
            if (userId == null) {
                try {
                    session.close(CloseStatus.POLICY_VIOLATION);
                } catch (IOException ignored) {}
                return;
            }
            allSessions.add(session);
            session.getAttributes().put("userId", userId);
            userSessions.compute(userId, (k, existing) -> {
                Set<WebSocketSession> set = existing != null
                    ? existing
                    : ConcurrentHashMap.newKeySet();
                set.add(session);
                return set;
            });
            log.info("WebSocket connected user={} session={}", userId, session.getId());
        } else {
            allSessions.add(session);
            log.info("WebSocket connected anonymous session={}", session.getId());
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        allSessions.remove(session);
        UUID userId = (UUID) session.getAttributes().get("userId");
        if (userId != null) {
            userSessions.computeIfPresent(userId, (id, set) -> {
                set.remove(session);
                return set.isEmpty() ? null : set;
            });
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if (isExpired(session)) {
            closeSession(session, CloseStatus.POLICY_VIOLATION);
            return;
        }
        try {
            if ("ping".equalsIgnoreCase(message.getPayload().trim())) {
                synchronized (session) {
                    session.sendMessage(new TextMessage("pong"));
                }
            }
        } catch (Exception ignored) {}
    }

    public void sendToUser(UUID userId, Object message) {
        Set<WebSocketSession> sessions = userSessions.get(userId);
        if (sessions == null || sessions.isEmpty()) return;
        if (
            identities
                .findAccount(userId)
                .filter(IdentityDirectoryPort.Account::active)
                .isEmpty()
        ) {
            closeUserSessions(userId, CloseStatus.POLICY_VIOLATION);
            return;
        }

        try {
            String text = json.writeValueAsString(message);
            TextMessage textMessage = new TextMessage(text);
            for (WebSocketSession session : List.copyOf(sessions)) {
                if (isExpired(session)) {
                    closeSession(session, CloseStatus.POLICY_VIOLATION);
                    continue;
                }
                if (session.isOpen()) {
                    try {
                        synchronized (session) {
                            session.sendMessage(textMessage);
                        }
                    } catch (Exception e) {
                        log.warn("Failed sending WS to user={}: {}", userId, e.getMessage());
                    }
                }
            }
        } catch (Exception e) {
            log.warn("JSON error serialization for WS: {}", e.getMessage());
        }
    }

    public void broadcast(Object message) {
        try {
            String text = json.writeValueAsString(message);
            TextMessage textMessage = new TextMessage(text);
            for (WebSocketSession session : allSessions) {
                if (session.isOpen()) {
                    try {
                        synchronized (session) {
                            session.sendMessage(textMessage);
                        }
                    } catch (Exception e) {
                        log.warn("Failed broadcasting WS: {}", e.getMessage());
                    }
                }
            }
        } catch (Exception e) {
            log.warn("JSON error serialization for WS broadcast: {}", e.getMessage());
        }
    }

    private String extractRawToken(WebSocketSession session) {
        URI uri = session.getUri();
        if (uri == null || uri.getQuery() == null) return null;
        for (String param : uri.getQuery().split("&")) {
            String[] parts = param.split("=", 2);
            if (parts.length == 2 && "token".equalsIgnoreCase(parts[0]) && !parts[1].isBlank()) {
                return parts[1];
            }
        }
        return null;
    }

    private UUID validateToken(WebSocketSession session, String token) {
        try {
            Jwt jwt = jwtDecoder.decode(token);
            if (jwt.getClaim("purpose") != null) return null;
            UUID id = UUID.fromString(jwt.getSubject());
            if (
                identities
                    .findAccount(id)
                    .filter(IdentityDirectoryPort.Account::active)
                    .isEmpty()
            ) return null;
            session.getAttributes().put("expiresAt", jwt.getExpiresAt());
            return id;
        } catch (Exception e) {
            log.debug("Invalid token in WS connection: {}", e.getMessage());
            return null;
        }
    }

    @EventListener
    public void onUserSessionsRevoked(UserSessionsRevokedEvent event) {
        closeUserSessions(event.userId(), CloseStatus.POLICY_VIOLATION);
    }

    public void closeUserSessions(UUID userId, CloseStatus status) {
        Set<WebSocketSession> sessions = userSessions.remove(userId);
        if (sessions == null || sessions.isEmpty()) return;
        for (WebSocketSession session : List.copyOf(sessions)) {
            allSessions.remove(session);
            closeSession(session, status);
        }
    }

    private boolean isExpired(WebSocketSession session) {
        if (session.getAttributes().get("userId") == null) return false;
        Instant expiry = (Instant) session.getAttributes().get("expiresAt");
        return expiry == null || !Instant.now().isBefore(expiry);
    }

    private void closeSession(WebSocketSession session, CloseStatus status) {
        allSessions.remove(session);
        UUID userId = (UUID) session.getAttributes().get("userId");
        if (userId != null) {
            userSessions.computeIfPresent(userId, (id, set) -> {
                set.remove(session);
                return set.isEmpty() ? null : set;
            });
        }
        if (session.isOpen()) {
            try {
                session.close(status);
            } catch (IOException e) {
                log.debug("Unable to close WebSocket session", e);
            }
        }
    }
}
