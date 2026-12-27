package vn.edu.dut.connect.campaign.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campaigns")
public class Campaign {

    @Id
    private UUID id;

    @Embedded
    private CampaignContent content;

    @Column(nullable = false)
    private UUID proposalId;

    @Column(nullable = false, length = 240)
    private String slug;

    @Column(nullable = false)
    private UUID primaryContactUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CampaignStatus status;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;

    @Column(length = 30)
    private String payoutStatus;

    @Column(length = 100)
    private String payoutReceiptContentType;

    @Column(precision = 19, scale = 0)
    private java.math.BigDecimal payoutAmount;

    private Instant payoutTransferredAt;

    @Column(columnDefinition = "text")
    private String payoutNote;

    @Column(name = "donation_qr_content_type", length = 100)
    private String donationQrContentType;

    @Column(name = "cover_image_content_type", length = 100)
    private String coverImageContentType;

    protected Campaign() {}

    public Campaign(Proposal proposal, String slug) {
        if (proposal.status() != ProposalStatus.APPROVED) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Only an approved proposal can create a campaign"
        );
        id = UUID.randomUUID();
        proposalId = proposal.id();
        primaryContactUserId = proposal.proposerId();
        this.content = new CampaignContent(proposal.content().values());
        this.slug = slug;
        this.donationQrContentType = proposal.donationQrContentType();
        this.coverImageContentType = proposal.coverImageContentType();
        status = CampaignStatus.ACTIVE;
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    public void edit(CampaignContent content) {
        requireMutable();
        if (
            content.organizerType() != this.content.organizerType() ||
            !java.util.Objects.equals(content.organizationId(), this.content.organizationId())
        ) throw new CampaignViolation(
            "VALIDATION_ERROR",
            "Campaign ownership cannot change",
            "organizerType"
        );
        if (
            status != CampaignStatus.DRAFT &&
            content.contributionMode() != this.content.contributionMode()
        ) throw new CampaignViolation(
            "VALIDATION_ERROR",
            "Contribution mode can change only in Draft",
            "contributionMode"
        );
        this.content = content;
        touch();
    }

    public void requireMutable() {
        if (
            status == CampaignStatus.ACTIVE ||
            status == CampaignStatus.COMPLETED ||
            status == CampaignStatus.CANCELLED
        ) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Chiến dịch đã bắt đầu hoặc đã kết thúc, không thể chỉnh sửa nội dung"
        );
    }

    public void transition(CampaignStatus next) {
        boolean allowed = switch (status) {
            case DRAFT -> next == CampaignStatus.OPEN ||
                next == CampaignStatus.ACTIVE ||
                next == CampaignStatus.CANCELLED;
            case OPEN -> next == CampaignStatus.ACTIVE ||
                next == CampaignStatus.COMPLETED ||
                next == CampaignStatus.CANCELLED;
            case ACTIVE -> next == CampaignStatus.COMPLETED || next == CampaignStatus.CANCELLED;
            default -> false;
        };
        if (!allowed) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Campaign cannot perform this transition"
        );
        status = next;
        touch();
    }

    public UUID proposalId() {
        return proposalId;
    }

    public UUID contactId() {
        return primaryContactUserId;
    }

    public String slug() {
        return slug;
    }

    public void requireVersion(long expected) {
        if (version != expected) throw new CampaignViolation(
            "OPTIMISTIC_LOCK_CONFLICT",
            "This record changed. Reload and try again."
        );
    }

    public void touch() {
        updatedAt = Instant.now();
    }

    public UUID id() {
        return id;
    }

    public CampaignContent content() {
        return content;
    }

    public CampaignStatus status() {
        return status;
    }

    public Long version() {
        return version;
    }

    public String payoutStatus() {
        return payoutStatus;
    }

    public String payoutReceiptContentType() {
        return payoutReceiptContentType;
    }

    public java.math.BigDecimal payoutAmount() {
        return payoutAmount;
    }

    public Instant payoutTransferredAt() {
        return payoutTransferredAt;
    }

    public String payoutNote() {
        return payoutNote;
    }

    public void confirmPayout(
        java.math.BigDecimal amount,
        String contentType,
        String note
    ) {
        if ("PAID_OUT".equals(payoutStatus)) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Payout was already confirmed"
        );
        if (
            amount == null ||
            amount.signum() <= 0 ||
            amount.stripTrailingZeros().scale() > 0 ||
            (long) amount.precision() - amount.scale() > 19
        ) throw new CampaignViolation(
            "VALIDATION_ERROR",
            "Payout must be a positive whole VND amount up to 19 digits",
            "amount"
        );
        this.payoutStatus = "PAID_OUT";
        this.payoutAmount = amount;
        this.payoutReceiptContentType = contentType;
        this.payoutNote = note;
        this.payoutTransferredAt = Instant.now();
        touch();
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public String donationQrContentType() {
        return donationQrContentType;
    }

    public void updateDonationQr(String contentType) {
        if ("PAID_OUT".equals(payoutStatus)) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Payout was already confirmed"
            );
        }
        this.donationQrContentType = contentType;
        touch();
    }

    public String coverImageContentType() {
        return coverImageContentType;
    }

    public void updateCoverImage(String contentType) {
        if (status == CampaignStatus.COMPLETED || status == CampaignStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Campaign no longer accepts cover image changes"
            );
        }
        this.coverImageContentType = contentType;
        touch();
    }

    public void clearCoverImage() {
        if (status == CampaignStatus.COMPLETED || status == CampaignStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Campaign no longer accepts cover image changes"
            );
        }
        this.coverImageContentType = null;
        touch();
    }
}
