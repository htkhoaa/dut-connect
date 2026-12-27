package vn.edu.dut.connect.volunteer.application;

import static vn.edu.dut.connect.volunteer.application.CoordinationContracts.*;

import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.identity.application.Pagination;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.shared.application.*;
import vn.edu.dut.connect.volunteer.domain.*;

@Service
@Transactional(readOnly = true)
public class AttendanceService {

    private final AttendanceRepository repository;
    private final CoordinationAuthorization access;
    private final IdentityDirectoryPort identities;
    private final AcceptedVolunteerRepository volunteers;
    private final CampaignAccessPort campaigns;
    private final NotificationService notifications;

    public AttendanceService(
        AttendanceRepository repository,
        CoordinationAuthorization access,
        IdentityDirectoryPort identities,
        AcceptedVolunteerRepository volunteers,
        CampaignAccessPort campaigns,
        NotificationService notifications
    ) {
        this.repository = repository;
        this.access = access;
        this.identities = identities;
        this.volunteers = volunteers;
        this.campaigns = campaigns;
        this.notifications = notifications;
    }

    public PageResult<SessionDto> list(UUID c, UUID actor, Pagination p) {
        access.view(c, actor);
        return repository.sessions(c, p).map(AttendanceService::dto);
    }

    @Transactional
    public SessionDto create(UUID c, UUID actor, SessionRequest r) {
        access.requireOperationalWrite(c, actor);
        access.requireManager(c, actor);
        var saved = repository.saveSession(
            new AttendanceSession(c, actor, r.title(), r.startsAt(), r.endsAt())
        );
        var campaign = campaigns.getCampaign(c);
        notifications.notifyUsers(
            volunteers.acceptedUserIds(c),
            actor,
            "ATTENDANCE_SESSION_CREATED",
            "Buổi điểm danh mới: " + saved.title(),
            "Ban quản lý chiến dịch '" +
                campaign.title() +
                "' vừa mở lịch điểm danh '" +
                saved.title() +
                "'.",
            "CAMPAIGN",
            c
        );
        return dto(saved);
    }

    @Transactional
    public SessionDto edit(UUID id, UUID actor, SessionRequest r) {
        var v = writable(id, actor);
        v.requireVersion(r.version());
        v.edit(
            r.title() == null ? v.title() : r.title(),
            r.startsAt() == null ? v.startsAt() : r.startsAt(),
            r.endsAt() == null ? v.endsAt() : r.endsAt()
        );
        return dto(repository.saveSession(v));
    }

    @Transactional
    public void delete(UUID id, UUID actor, Long version) {
        var v = writable(id, actor);
        v.requireVersion(version);
        repository.deleteSession(id);
    }

    public PageResult<AttendanceDto> records(UUID id, UUID actor, Pagination p) {
        var c = repository
            .sessionCampaign(id)
            .orElseThrow(() -> ApplicationFailure.missing("Session not found"));
        access.view(c, actor);
        var page = repository.records(id, p);
        var mapped = recordDtos(page.items());
        var byId = mapped
            .stream()
            .collect(java.util.stream.Collectors.toMap(AttendanceDto::id, v -> v));
        return page.map(v -> byId.get(v.id()));
    }

    @Transactional
    public AttendanceResult record(UUID id, UUID actor, AttendanceRequest r) {
        var v = writable(id, actor);
        v.requireVersion(r.version());
        access.accepted(v.campaignId(), r.records().stream().map(AttendanceInput::userId).toList());
        var rows = repository.upsert(id, actor, r.records());
        v.touch();
        repository.saveSession(v);
        var campaign = campaigns.getCampaign(v.campaignId());
        for (var input : r.records()) {
            if (input.userId().equals(actor)) continue;
            String statusLabel = switch (input.status()) {
                case PRESENT -> "Có mặt";
                case ABSENT -> "Vắng mặt";
            };
            notifications.notifyUsers(
                List.of(input.userId()),
                actor,
                "ATTENDANCE_RECORDED",
                "Kết quả điểm danh: " + v.title(),
                "Bạn được ghi nhận '" +
                    statusLabel +
                    "' cho buổi '" +
                    v.title() +
                    "' trong chiến dịch '" +
                    campaign.title() +
                    "'.",
                "CAMPAIGN",
                v.campaignId()
            );
        }
        return new AttendanceResult(dto(v), recordDtos(rows));
    }

    @Transactional
    public QrSessionDto generateQr(UUID sessionId, UUID actor) {
        var session = writable(sessionId, actor);
        String token = session.generateQrToken();
        repository.saveSession(session);
        String checkinUrl = "/attendance/checkin?token=" + token;
        return new QrSessionDto(session.id(), token, session.qrExpiresAt(), checkinUrl, "");
    }

    @Transactional
    public QrCheckinResponse checkinQr(String token, UUID actor) {
        if (token == null || token.isBlank()) throw new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Token is required"
        );
        var session = repository
            .sessionByQrToken(token)
            .orElseThrow(() ->
                ApplicationFailure.missing("Attendance session not found for this QR code")
            );
        access.requireOperationalWrite(session.campaignId(), actor);
        Instant now = Instant.now();
        if (
            now.isBefore(session.startsAt()) || !now.isBefore(session.endsAt())
        ) throw new ApplicationFailure(
            409,
            "ATTENDANCE_NOT_OPEN",
            "Check-in is only available during this session"
        );
        if (session.qrExpiresAt() != null && Instant.now().isAfter(session.qrExpiresAt())) {
            throw new ApplicationFailure(400, "QR_EXPIRED", "This attendance QR code has expired");
        }
        access.accepted(session.campaignId(), List.of(actor));
        repository.upsert(
            session.id(),
            actor,
            List.of(new AttendanceInput(actor, AttendanceStatus.PRESENT))
        );
        return new QrCheckinResponse(
            session.id(),
            session.title(),
            session.campaignId(),
            Instant.now()
        );
    }

    private AttendanceSession writable(UUID id, UUID actor) {
        UUID c = repository
            .sessionCampaign(id)
            .orElseThrow(() -> ApplicationFailure.missing("Session not found"));
        access.requireOperationalWrite(c, actor);
        access.requireManager(c, actor);
        return repository
            .session(id)
            .orElseThrow(() -> ApplicationFailure.missing("Session not found"));
    }

    private List<AttendanceDto> recordDtos(List<AttendanceRow> rows) {
        var names = identities.findAccounts(
            rows.stream().map(AttendanceRow::userId).collect(java.util.stream.Collectors.toSet())
        );
        return rows
            .stream()
            .map(v -> {
                var a = names.get(v.userId());
                return new AttendanceDto(
                    v.id(),
                    v.sessionId(),
                    v.userId(),
                    a.fullName(),
                    a.studentId(),
                    v.status(),
                    v.recordedByUserId(),
                    v.recordedAt(),
                    v.updatedAt()
                );
            })
            .toList();
    }

    static SessionDto dto(AttendanceSession v) {
        return new SessionDto(
            v.id(),
            v.campaignId(),
            v.title(),
            v.startsAt(),
            v.endsAt(),
            v.createdByUserId(),
            v.createdAt(),
            v.updatedAt(),
            v.version()
        );
    }
}
