package vn.edu.dut.connect.volunteer.application;

import static vn.edu.dut.connect.volunteer.application.CoordinationContracts.*;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.identity.application.Pagination;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.shared.application.*;
import vn.edu.dut.connect.volunteer.domain.*;

@Service
@Transactional(readOnly = true)
public class MeetingService {

    private final MeetingRepository repository;
    private final CoordinationAuthorization access;
    private final AcceptedVolunteerRepository volunteers;
    private final CampaignAccessPort campaigns;
    private final NotificationService notifications;

    public MeetingService(
        MeetingRepository repository,
        CoordinationAuthorization access,
        AcceptedVolunteerRepository volunteers,
        CampaignAccessPort campaigns,
        NotificationService notifications
    ) {
        this.repository = repository;
        this.access = access;
        this.volunteers = volunteers;
        this.campaigns = campaigns;
        this.notifications = notifications;
    }

    public PageResult<MeetingDto> list(UUID campaign, UUID actor, Pagination p) {
        boolean manager = access.view(campaign, actor) && access.operational(campaign);
        return repository.meetings(campaign, p).map(v -> dto(v, manager));
    }

    @Transactional
    public MeetingDto create(UUID c, UUID actor, MeetingRequest r) {
        access.requireOperationalWrite(c, actor);
        access.requireManager(c, actor);
        CoordinationPatch.clear(r.clearFields(), Set.of());
        var saved = repository.saveMeeting(
            new Meeting(
                c,
                actor,
                r.title(),
                r.description(),
                r.meetingType(),
                r.startsAt(),
                r.endsAt(),
                r.location(),
                r.meetingUrl()
            )
        );
        notifyParticipants(
            c,
            actor,
            "MEETING_CREATED",
            "Cuộc họp mới: " + saved.title(),
            "Ban quản lý chiến dịch '" +
                campaigns.getCampaign(c).title() +
                "' vừa tạo lịch họp '" +
                saved.title() +
                "'. Vui lòng kiểm tra thời gian và địa điểm tham gia."
        );
        return dto(saved, true);
    }

    @Transactional
    public MeetingDto edit(UUID id, UUID actor, MeetingRequest r) {
        UUID c = repository
            .meetingCampaign(id)
            .orElseThrow(() -> ApplicationFailure.missing("Meeting not found"));
        access.requireOperationalWrite(c, actor);
        access.requireManager(c, actor);
        var v = repository
            .meeting(id)
            .orElseThrow(() -> ApplicationFailure.missing("Meeting not found"));
        v.requireVersion(r.version());
        CoordinationPatch.clear(r.clearFields(), Set.of("description", "location", "meetingUrl"));
        v.edit(
            r.title() == null ? v.title() : r.title(),
            CoordinationPatch.text(
                r.description(),
                v.description(),
                "description",
                r.clearFields()
            ),
            r.meetingType() == null ? v.meetingType() : r.meetingType(),
            r.startsAt() == null ? v.startsAt() : r.startsAt(),
            r.endsAt() == null ? v.endsAt() : r.endsAt(),
            CoordinationPatch.text(r.location(), v.location(), "location", r.clearFields()),
            CoordinationPatch.text(r.meetingUrl(), v.meetingUrl(), "meetingUrl", r.clearFields())
        );
        var saved = repository.saveMeeting(v);
        notifyParticipants(
            c,
            actor,
            "MEETING_UPDATED",
            "Cập nhật lịch họp: " + saved.title(),
            "Ban quản lý chiến dịch '" +
                campaigns.getCampaign(c).title() +
                "' vừa cập nhật thông tin cuộc họp '" +
                saved.title() +
                "'."
        );
        return dto(saved, true);
    }

    @Transactional
    public void delete(UUID id, UUID actor, Long version) {
        UUID c = repository
            .meetingCampaign(id)
            .orElseThrow(() -> ApplicationFailure.missing("Meeting not found"));
        access.requireOperationalWrite(c, actor);
        access.requireManager(c, actor);
        var v = repository
            .meeting(id)
            .orElseThrow(() -> ApplicationFailure.missing("Meeting not found"));
        v.requireVersion(version);
        String title = v.title();
        repository.deleteMeeting(id);
        notifyParticipants(
            c,
            actor,
            "MEETING_CANCELLED",
            "Cuộc họp đã bị hủy: " + title,
            "Cuộc họp '" +
                title +
                "' trong chiến dịch '" +
                campaigns.getCampaign(c).title() +
                "' đã được hủy bởi Ban quản lý."
        );
    }

    private void notifyParticipants(
        UUID campaignId,
        UUID actor,
        String type,
        String title,
        String body
    ) {
        Set<UUID> recipients = new LinkedHashSet<>(volunteers.acceptedUserIds(campaignId));
        var campaign = campaigns.getCampaign(campaignId);
        if (campaign.ownerId() != null) recipients.add(campaign.ownerId());
        recipients.addAll(campaigns.managers(campaignId));
        notifications.notifyUsers(recipients, actor, type, title, body, "CAMPAIGN", campaignId);
    }

    private MeetingDto dto(Meeting v, boolean manager) {
        return new MeetingDto(
            v.id(),
            v.campaignId(),
            v.title(),
            v.description(),
            v.meetingType(),
            v.startsAt(),
            v.endsAt(),
            v.location(),
            v.meetingUrl(),
            v.createdByUserId(),
            v.createdAt(),
            v.updatedAt(),
            v.version(),
            manager
        );
    }
}
