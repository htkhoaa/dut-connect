package vn.edu.dut.connect.campaign.application;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.identity.application.*;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.organization.application.OrganizationAccessPort;
import vn.edu.dut.connect.shared.application.*;

@Service
public class ProposalService {

    private static final Logger log = LoggerFactory.getLogger(ProposalService.class);
    private final ProposalRepository proposals;
    private final CampaignRepository campaigns;
    private final CategoryRepository categories;
    private final CampaignAuthorization access;
    private final PlanEligibility eligibility;
    private final IdentityDirectoryPort identities;
    private final OrganizationAccessPort organizations;
    private final NotificationService notifications;

    public ProposalService(
        ProposalRepository proposals,
        CampaignRepository campaigns,
        CategoryRepository categories,
        CampaignAuthorization access,
        PlanEligibility eligibility,
        IdentityDirectoryPort identities,
        OrganizationAccessPort organizations,
        NotificationService notifications
    ) {
        this.proposals = proposals;
        this.campaigns = campaigns;
        this.categories = categories;
        this.access = access;
        this.eligibility = eligibility;
        this.identities = identities;
        this.organizations = organizations;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public PageResult<ProposalSummary> mine(UUID actor, CampaignQuery query) {
        access.active(actor);
        return proposals.list(query, actor, null).map(this::summary);
    }

    @Transactional(readOnly = true)
    public PageResult<ProposalSummary> adminList(
        UUID actor,
        CampaignQuery query,
        ProposalStatus status
    ) {
        access.admin(actor);
        return proposals.list(query, null, status).map(this::summary);
    }

    @Transactional(readOnly = true)
    public ProposalDetail get(UUID id, UUID actor) {
        var proposal = proposals
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        if (
            !access.active(actor).admin() && !proposal.proposerId().equals(actor)
        ) throw new ApplicationFailure(403, "ACCESS_DENIED", "Proposal is private");
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail create(UUID actor, CreateRequest request) {
        access.active(actor);
        var content = new CampaignContent(request.content());
        eligibility.category(content, null);
        eligibility.representative(content, actor);
        ProposalStatus initialStatus = Boolean.TRUE.equals(request.asDraft())
            ? ProposalStatus.DRAFT
            : ProposalStatus.PENDING;
        var proposal = proposals.save(new Proposal(actor, content, initialStatus));
        log.info(
            "Proposal created actor={} proposal={} status={}",
            actor,
            proposal.id(),
            initialStatus
        );
        if (initialStatus == ProposalStatus.PENDING) {
            notifyAdminsProposalSubmitted(proposal, actor);
        }
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail submit(UUID id, UUID actor, VersionRequest request) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.requireVersion(request.version());
        if (
            proposal.content().contributionMode() != ContributionMode.VOLUNTEER_ONLY &&
            !proposals.mediaFlags(id).hasDonationQr()
        ) {
            throw new ApplicationFailure(
                400,
                "VALIDATION_ERROR",
                "Chiến dịch quyên góp cần tải lên ảnh mã QR nhận giải ngân."
            );
        }
        proposal.submit();
        proposals.save(proposal);
        notifyAdminsProposalSubmitted(proposal, actor);
        return detail(proposal, actor);
    }

    private void notifyAdminsProposalSubmitted(Proposal proposal, UUID actor) {
        String proposerName = identities
            .findAccount(actor)
            .map(IdentityDirectoryPort.Account::fullName)
            .orElse("Một sinh viên");
        notifications.notifyUsers(
            identities.activeAdminIds(),
            actor,
            "PROPOSAL_SUBMITTED",
            "Đề xuất chiến dịch mới chờ duyệt",
            proposerName +
                " vừa gửi đề xuất chiến dịch '" +
                proposal.content().title() +
                "' chờ xét duyệt.",
            "PROPOSAL",
            proposal.id()
        );
    }

    @Transactional
    public ProposalDetail uploadDonationQr(
        UUID id,
        UUID actor,
        byte[] bytes,
        String contentType
    ) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.updateDonationQr(contentType);
        proposals.save(proposal);
        proposals.saveDonationQr(id, bytes, contentType);
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail clearDonationQr(UUID id, UUID actor) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.clearDonationQr();
        proposals.save(proposal);
        proposals.clearDonationQr(id);
        return detail(proposal, actor);
    }

    @Transactional(readOnly = true)
    public BinaryMedia loadDonationQr(UUID id, UUID actor) {
        requirePrivateRead(id, actor);
        return proposals
            .findDonationQr(id)
            .orElseThrow(() ->
                ApplicationFailure.missing("No donation QR uploaded for this proposal")
            );
    }

    @Transactional(readOnly = true)
    public BinaryMedia loadCoverImage(UUID id, UUID actor) {
        requirePrivateRead(id, actor);
        return proposals
            .findCoverImage(id)
            .orElseThrow(() ->
                ApplicationFailure.missing("No cover image uploaded for this proposal")
            );
    }

    private void requirePrivateRead(UUID id, UUID actor) {
        var proposal = proposals
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        if (
            !access.active(actor).admin() && !proposal.proposerId().equals(actor)
        ) throw new ApplicationFailure(403, "ACCESS_DENIED", "Proposal is private");
    }

    @Transactional
    public ProposalDetail uploadCoverImage(
        UUID id,
        UUID actor,
        byte[] bytes,
        String contentType
    ) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.updateCoverImage(contentType);
        proposals.save(proposal);
        proposals.saveCoverImage(id, bytes, contentType);
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail clearCoverImage(UUID id, UUID actor) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.clearCoverImage();
        proposals.save(proposal);
        proposals.clearCoverImage(id);
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail edit(UUID id, UUID actor, PatchRequest request) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.requireVersion(request.version());
        var content = proposal.content().merge(request.content(), request.clearFields());
        eligibility.category(content, proposal.content().categoryId());
        eligibility.representative(content, actor);
        proposal.edit(content);
        proposals.save(proposal);
        return detail(proposal, actor);
    }

    @Transactional
    public ProposalDetail cancel(UUID id, UUID actor, VersionRequest request) {
        var proposal = proposals
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        access.proposer(proposal, actor);
        proposal.requireVersion(request.version());
        proposal.cancel();
        proposals.save(proposal);
        return detail(proposal, actor);
    }

    public ProposalDetail detail(Proposal p, UUID actor) {
        var proposer = identities
            .findAccount(p.proposerId())
            .orElseThrow(() -> ApplicationFailure.missing("Proposer not found"));
        String category = categories.find(p.content().categoryId()).orElseThrow().name();
        String organization =
            p.content().organizationId() == null
                ? null
                : organizations
                      .names(Set.of(p.content().organizationId()))
                      .get(p.content().organizationId());
        var flags = proposals.mediaFlags(p.id());
        return new ProposalDetail(
            p.id(),
            p.proposerId(),
            proposer.fullName(),
            ContentDto.from(p.content()),
            category,
            organization,
            p.status(),
            p.rejectionReason(),
            p.reviewerId(),
            p.reviewedAt(),
            p.createdAt(),
            p.updatedAt(),
            p.version(),
            campaigns.idByProposal(p.id()).orElse(null),
            (p.status() == ProposalStatus.DRAFT ||
                p.status() == ProposalStatus.PENDING ||
                p.status() == ProposalStatus.REJECTED) &&
                p.proposerId().equals(actor),
            flags.hasDonationQr(),
            flags.hasCoverImage()
        );
    }

    private ProposalSummary summary(Proposal p) {
        return new ProposalSummary(
            p.id(),
            p.content().title(),
            p.content().organizerType(),
            p.status(),
            p.version(),
            p.createdAt()
        );
    }
}
