package vn.edu.dut.connect.volunteer.application;

import static vn.edu.dut.connect.volunteer.application.VolunteerContracts.*;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.campaign.domain.CampaignStatus;
import vn.edu.dut.connect.campaign.domain.ContributionMode;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.shared.application.*;
import vn.edu.dut.connect.shared.application.EmailNotificationService;
import vn.edu.dut.connect.volunteer.domain.*;

@Service
@Transactional(readOnly = true)
public class VolunteerService {

    private static final Logger log = LoggerFactory.getLogger(VolunteerService.class);
    private final VolunteerRepository registrations;
    private final CampaignAccessPort campaigns;
    private final IdentityDirectoryPort identities;
    private final EmailNotificationService email;
    private final NotificationService notifications;

    public VolunteerService(
        VolunteerRepository registrations,
        CampaignAccessPort campaigns,
        IdentityDirectoryPort identities,
        EmailNotificationService email,
        NotificationService notifications
    ) {
        this.registrations = registrations;
        this.campaigns = campaigns;
        this.identities = identities;
        this.email = email;
        this.notifications = notifications;
    }

    @Transactional
    public ApplicationDto apply(UUID campaignId, UUID actor, ApplyRequest request) {
        var campaign = campaigns.lockCampaign(campaignId);
        activeLocked(actor);
        if (registrations.exists(campaignId, actor)) throw new ApplicationFailure(
            409,
            "DUPLICATE_APPLICATION",
            "You already have an application for this campaign"
        );
        if (
            campaign.status() != CampaignStatus.OPEN && campaign.status() != CampaignStatus.ACTIVE
        ) throw new ApplicationFailure(
            409,
            "CAMPAIGN_NOT_OPEN",
            "Campaign must be open or active for applications"
        );
        if (
            campaign.contributionMode() == ContributionMode.DONATION_ONLY
        ) throw new ApplicationFailure(
            409,
            "CAMPAIGN_NOT_ACCEPTING_VOLUNTEERS",
            "This campaign does not accept volunteers"
        );
        if (
            campaign.applicationDeadline() != null &&
            Instant.now().isAfter(campaign.applicationDeadline())
        ) throw new ApplicationFailure(
            409,
            "CAMPAIGN_NOT_ACCEPTING_VOLUNTEERS",
            "The application deadline has passed"
        );
        var v = registrations.save(
            new VolunteerRegistration(
                campaignId,
                actor,
                request.preferredTrack(),
                request.motivation(),
                request.availability()
            )
        );
        log.info(
            "Volunteer applied actor={} campaign={} application={}",
            actor,
            campaignId,
            v.id()
        );
        try {
            var applicantAccount = identities.findAccount(actor);
            String applicantName = applicantAccount
                .map(IdentityDirectoryPort.Account::fullName)
                .orElse("Một tình nguyện viên");
            Set<UUID> recipients = new HashSet<>();
            if (campaign.ownerId() != null) {
                recipients.add(campaign.ownerId());
            }
            try {
                recipients.addAll(campaigns.managers(campaignId));
            } catch (Exception e) {
                log.warn(
                    "Failed retrieving campaign managers for volunteer notification: {}",
                    e.getMessage()
                );
            }
            for (UUID recipientId : recipients) {
                try {
                    notifications.notifyUser(
                        recipientId,
                        "VOLUNTEER_APPLIED",
                        "Đăng ký tình nguyện mới",
                        applicantName +
                            " vừa nộp đơn đăng ký tham gia chiến dịch '" +
                            campaign.title() +
                            "'.",
                        "CAMPAIGN",
                        campaignId
                    );
                } catch (Exception e) {
                    log.warn(
                        "Failed sending volunteer applied notification to user={}: {}",
                        recipientId,
                        e.getMessage()
                    );
                }
            }
            AfterCommit.run(() ->
                notifications.broadcastActivity(
                    campaignId,
                    "VOLUNTEER",
                    applicantName + " vừa đăng ký tình nguyện"
                )
            );
        } catch (Exception e) {
            log.warn("Failed sending volunteer applied notification: {}", e.getMessage());
        }
        return dto(v);
    }

    @Transactional
    public ApplicationDto accept(UUID id, UUID actor, AcceptRequest request) {
        var v = reviewable(id, actor);
        v.requireVersion(request.version());
        activeLocked(v.userId());
        v.accept(request.assignedTrack(), actor);
        registrations.save(v);
        logTransition(v, actor);
        var account = identities.findAccount(v.userId()).orElseThrow();
        var campaign = campaigns.getCampaign(v.campaignId());
        vn.edu.dut.connect.shared.application.AfterCommit.run(() ->
            email.participationAccepted(account.email(), account.fullName(), campaign.title())
        );
        try {
            notifications.notifyUser(
                v.userId(),
                "VOLUNTEER_ACCEPTED",
                "Đăng ký tình nguyện được chấp nhận!",
                "Đơn đăng ký tham gia chiến dịch '" +
                    campaign.title() +
                    "' của bạn đã được chấp nhận.",
                "CAMPAIGN",
                v.campaignId()
            );
        } catch (Exception e) {
            log.warn("Failed sending volunteer accepted notification: {}", e.getMessage());
        }
        return dto(v);
    }

    @Transactional
    public ApplicationDto reject(UUID id, UUID actor, RejectRequest request) {
        var v = reviewable(id, actor);
        v.requireVersion(request.version());
        v.reject(request.reason(), actor);
        registrations.save(v);
        logTransition(v, actor);
        try {
            var campaign = campaigns.getCampaign(v.campaignId());
            String reason =
                request.reason() != null && !request.reason().isBlank()
                    ? ": " + request.reason()
                    : ".";
            notifications.notifyUser(
                v.userId(),
                "VOLUNTEER_REJECTED",
                "Đăng ký tình nguyện chưa được chấp nhận",
                "Đơn đăng ký tham gia chiến dịch '" +
                    campaign.title() +
                    "' chưa được chấp nhận" +
                    reason,
                "CAMPAIGN",
                v.campaignId()
            );
        } catch (Exception e) {
            log.warn("Failed sending volunteer rejected notification: {}", e.getMessage());
        }
        return dto(v);
    }

    @Transactional
    public ApplicationDto cancel(UUID id, UUID actor, VersionRequest request) {
        UUID campaignId = campaignOf(id);
        campaigns.lockCampaign(campaignId);
        activeLocked(actor);
        var v = locked(id);
        if (!v.userId().equals(actor)) denied();
        v.requireVersion(request.version());
        v.cancel();
        registrations.save(v);
        logTransition(v, actor);
        var campaign = campaigns.getCampaign(campaignId);
        String volunteerName = identities
            .findAccount(actor)
            .map(IdentityDirectoryPort.Account::fullName)
            .orElse("Một tình nguyện viên");
        Set<UUID> managers = new LinkedHashSet<>();
        if (campaign.ownerId() != null) managers.add(campaign.ownerId());
        managers.addAll(campaigns.managers(campaignId));
        notifications.notifyUsers(
            managers,
            actor,
            "VOLUNTEER_CANCELLED",
            "Tình nguyện viên đã hủy đăng ký",
            volunteerName +
                " đã hủy đăng ký tham gia chiến dịch '" +
                campaign.title() +
                "'.",
            "CAMPAIGN",
            campaignId
        );
        return dto(v);
    }

    public PageResult<ApplicationDto> mine(UUID actor, UUID campaignId, VolunteerQuery query) {
        active(actor);
        return dtos(registrations.list(campaignId, actor, query));
    }

    public PageResult<ApplicationDto> applicants(
        UUID campaignId,
        UUID actor,
        VolunteerQuery query
    ) {
        if (query.status() == RegistrationStatus.ACCEPTED) {
            active(actor);
            var a = identities.findAccount(actor).orElse(null);
            boolean isMgr = a != null && (a.admin() || campaigns.isManager(campaignId, actor));
            boolean isVol = isAcceptedVolunteer(campaignId, actor);
            if (!isMgr && !isVol) denied();
        } else {
            manager(campaignId, actor);
        }
        campaigns.getCampaign(campaignId);
        return dtos(registrations.list(campaignId, null, query));
    }

    public RecruitmentSummary summary(UUID campaignId, UUID actor) {
        active(actor);
        var a = identities.findAccount(actor).orElse(null);
        boolean isMgr = a != null && (a.admin() || campaigns.isManager(campaignId, actor));
        boolean isVol = isAcceptedVolunteer(campaignId, actor);
        if (!isMgr && !isVol) denied();
        var c = campaigns.getCampaign(campaignId);
        var counts = registrations.counts(campaignId);
        return new RecruitmentSummary(
            counts.accepted(),
            counts.technical(),
            counts.logistics(),
            c.targetVolunteerCount(),
            c.targetTechnicalCount(),
            c.targetLogisticsCount(),
            c.status() == CampaignStatus.OPEN || c.status() == CampaignStatus.ACTIVE
        );
    }

    private boolean isAcceptedVolunteer(UUID campaignId, UUID actor) {
        return !registrations
            .list(campaignId, actor, new VolunteerQuery(0, 1, RegistrationStatus.ACCEPTED, null))
            .items()
            .isEmpty();
    }

    private VolunteerRegistration reviewable(UUID id, UUID actor) {
        UUID campaignId = campaignOf(id);
        var c = campaigns.lockCampaign(campaignId);
        activeLocked(actor);
        manager(campaignId, actor);
        if (
            c.status() != CampaignStatus.OPEN && c.status() != CampaignStatus.ACTIVE
        ) throw new ApplicationFailure(
            409,
            "INVALID_STATE_TRANSITION",
            "Applications can be reviewed only in open or active campaigns"
        );
        return locked(id);
    }

    private UUID campaignOf(UUID id) {
        return registrations
            .campaignOf(id)
            .orElseThrow(() -> ApplicationFailure.missing("Application not found"));
    }

    private VolunteerRegistration locked(UUID id) {
        return registrations
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Application not found"));
    }

    private IdentityDirectoryPort.Account active(UUID actor) {
        var account = identities
            .findAccount(actor)
            .orElseThrow(() ->
                new ApplicationFailure(401, "AUTHENTICATION_REQUIRED", "Account unavailable")
            );
        if (!account.active()) denied();
        return account;
    }

    private void activeLocked(UUID actor) {
        var account = identities
            .lockAccount(actor)
            .orElseThrow(() -> ApplicationFailure.missing("Account not found"));
        if (!account.active()) throw new ApplicationFailure(
            403,
            "ACCESS_DENIED",
            "Account is suspended"
        );
    }

    private void manager(UUID campaignId, UUID actor) {
        if (!active(actor).admin() && !campaigns.isManager(campaignId, actor)) denied();
    }

    private static void denied() {
        throw new ApplicationFailure(403, "ACCESS_DENIED", "Application permission required");
    }

    private void logTransition(VolunteerRegistration v, UUID actor) {
        log.info(
            "Volunteer application transitioned actor={} campaign={} application={} status={}",
            actor,
            v.campaignId(),
            v.id(),
            v.status()
        );
    }

    private ApplicationDto dto(VolunteerRegistration v) {
        return dtos(new PageResult<>(List.of(v), 0, 1, 1, 1, false, false))
            .items()
            .getFirst();
    }

    private PageResult<ApplicationDto> dtos(PageResult<VolunteerRegistration> page) {
        var accounts = identities.findAccounts(
            page.items().stream().map(VolunteerRegistration::userId).collect(Collectors.toSet())
        );
        var campaignViews = campaigns.getCampaigns(
            page.items().stream().map(VolunteerRegistration::campaignId).collect(Collectors.toSet())
        );
        return page.map(v -> {
            var account = accounts.get(v.userId());
            var campaign = campaignViews.get(v.campaignId());
            return new ApplicationDto(
                v.id(),
                v.campaignId(),
                campaign.title(),
                campaign.slug(),
                v.userId(),
                account.fullName(),
                account.studentId(),
                v.preferredTrack(),
                v.assignedTrack(),
                v.motivation(),
                v.availability(),
                v.status(),
                v.rejectionReason(),
                v.reviewedByUserId(),
                v.reviewedAt(),
                v.createdAt(),
                v.updatedAt(),
                v.version()
            );
        });
    }
}
