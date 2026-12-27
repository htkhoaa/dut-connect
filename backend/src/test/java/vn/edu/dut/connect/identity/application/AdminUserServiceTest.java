package vn.edu.dut.connect.identity.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.lang.reflect.Field;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import vn.edu.dut.connect.identity.application.IdentityContracts.StatusRequest;
import vn.edu.dut.connect.identity.domain.AccountStatus;
import vn.edu.dut.connect.identity.domain.GlobalRole;
import vn.edu.dut.connect.identity.domain.User;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

class AdminUserServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final RefreshTokenRepository tokens = mock(RefreshTokenRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final AdminUserService service = new AdminUserService(users, tokens, events);

    @Test
    void rejectsAdminSuspendingOwnAccount() {
        User admin = user("ADMIN001", "admin@dut.udn.vn", GlobalRole.ADMIN, 0L);
        when(users.lockUser(admin.id())).thenReturn(Optional.of(admin));

        var failure = assertThrows(ApplicationFailure.class, () ->
            service.status(admin.id(), admin.id(), new StatusRequest(AccountStatus.SUSPENDED, 0L))
        );

        assertEquals(409, failure.status());
        assertEquals("SELF_SUSPENSION_NOT_ALLOWED", failure.code());
        assertEquals(AccountStatus.ACTIVE, admin.status());
        verify(tokens, never()).revokeUserTokens(any(), any());
        verify(users, never()).saveUser(any());
    }

    @Test
    void allowsAdminSuspendingAnotherAccount() {
        User admin = user("ADMIN001", "admin@dut.udn.vn", GlobalRole.ADMIN, 0L);
        User student = user("102230001", "102230001@sv1.dut.udn.vn", GlobalRole.USER, 2L);
        when(users.lockUser(admin.id())).thenReturn(Optional.of(admin));
        when(users.lockUser(student.id())).thenReturn(Optional.of(student));

        var summary = service.status(
            admin.id(),
            student.id(),
            new StatusRequest(AccountStatus.SUSPENDED, 2L)
        );

        assertEquals(AccountStatus.SUSPENDED, summary.status());
        assertEquals(AccountStatus.SUSPENDED, student.status());
        verify(tokens).revokeUserTokens(eq(student.id()), any());
        verify(users).saveUser(student);
    }

    @Test
    void rejectsNonAdminEvenForOwnAccount() {
        User student = user("102230002", "102230002@sv1.dut.udn.vn", GlobalRole.USER, 0L);
        when(users.lockUser(student.id())).thenReturn(Optional.of(student));

        var failure = assertThrows(ApplicationFailure.class, () ->
            service.status(
                student.id(),
                student.id(),
                new StatusRequest(AccountStatus.SUSPENDED, 0L)
            )
        );

        assertEquals(403, failure.status());
        assertEquals("ACCESS_DENIED", failure.code());
        verify(users, never()).saveUser(any());
    }

    private static User user(String studentId, String email, GlobalRole role, long version) {
        User u = new User(studentId, email, "$2a$10$hash", "Test User", role);
        try {
            Field f = User.class.getDeclaredField("version");
            f.setAccessible(true);
            f.set(u, version);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        return u;
    }
}
