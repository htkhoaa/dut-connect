package vn.edu.dut.connect.identity.application;

import static vn.edu.dut.connect.identity.application.IdentityContracts.*;

import java.time.Instant;
import java.util.UUID;
import org.slf4j.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.identity.domain.*;
import vn.edu.dut.connect.shared.application.AfterCommit;
import vn.edu.dut.connect.shared.application.ApplicationFailure;
import vn.edu.dut.connect.shared.application.PageResult;
import vn.edu.dut.connect.shared.application.UserSessionsRevokedEvent;

@Service
public class AdminUserService {

    private static final Logger log = LoggerFactory.getLogger(AdminUserService.class);
    private final UserRepository users;
    private final RefreshTokenRepository tokens;
    private final ApplicationEventPublisher events;

    public AdminUserService(
        UserRepository users,
        RefreshTokenRepository tokens,
        ApplicationEventPublisher events
    ) {
        this.users = users;
        this.tokens = tokens;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public PageResult<UserSummary> list(UUID actor, int page, int size) {
        return list(actor, page, size, null, null);
    }

    @Transactional(readOnly = true)
    public PageResult<UserSummary> list(
        UUID actor,
        int page,
        int size,
        String name,
        String studentId
    ) {
        IdentityAccess.requireAdmin(
            users.findUser(actor).orElseThrow(() -> ApplicationFailure.missing("User not found"))
        );
        return users.listUsers(new Pagination(page, size), name, studentId).map(UserSummary::from);
    }

    @Transactional
    public UserSummary status(UUID actor, UUID id, StatusRequest request) {
        // Stable lock ordering also covers administrators changing one another's status.
        UUID first = actor.compareTo(id) <= 0 ? actor : id;
        UUID second = first.equals(actor) ? id : actor;
        User firstUser = users
            .lockUser(first)
            .orElseThrow(() -> ApplicationFailure.missing("User not found"));
        User secondUser = first.equals(second)
            ? firstUser
            : users
                  .lockUser(second)
                  .orElseThrow(() -> ApplicationFailure.missing("User not found"));
        User administrator = first.equals(actor) ? firstUser : secondUser;
        User user = first.equals(id) ? firstUser : secondUser;
        IdentityAccess.requireAdmin(administrator);
        if (actor.equals(id) && request.status() == AccountStatus.SUSPENDED) {
            throw new ApplicationFailure(
                409,
                "SELF_SUSPENSION_NOT_ALLOWED",
                "Administrators cannot suspend their own account"
            );
        }
        RegistrationRules.version(user.version(), request.version());
        user.changeStatus(request.status());
        if (request.status() == AccountStatus.SUSPENDED) {
            tokens.revokeUserTokens(id, Instant.now());
            AfterCommit.run(() ->
                events.publishEvent(new UserSessionsRevokedEvent(id, "SUSPENDED"))
            );
        }
        users.saveUser(user);
        log.info("Account status changed actor={} user={} status={}", actor, id, request.status());
        return UserSummary.from(user);
    }
}
