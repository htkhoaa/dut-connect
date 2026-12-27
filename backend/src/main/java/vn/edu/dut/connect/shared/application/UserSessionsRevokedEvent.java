package vn.edu.dut.connect.shared.application;

import java.util.UUID;

/** Published after commit when a user's active realtime sessions should be closed. */
public record UserSessionsRevokedEvent(UUID userId, String reason) {}
