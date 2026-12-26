package vn.edu.dut.connect.campaign.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "proposals")
public class Proposal {

    @Id
    private UUID id;

    @Embedded
    private CampaignContent content;

    @Column(nullable = false)
    private UUID proposerUserId;

    @Column(length = 1000)
    private String rejectionReason;

    private UUID reviewedByUserId;
    private Instant reviewedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ProposalStatus status;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;

    @Column(name = "donation_qr_data", columnDefinition = "bytea")
    private byte[] donationQrData;

    @Column(name = "donation_qr_content_type", length = 100)
    private String donationQrContentType;

    @Column(name = "cover_image_data", columnDefinition = "bytea")
    private byte[] coverImageData;

    @Column(name = "cover_image_content_type", length = 100)
    private String coverImageContentType;

    protected Proposal() {}

    public Proposal(UUID proposer, CampaignContent content) {
        this(proposer, content, ProposalStatus.PENDING);
    }

    public Proposal(UUID proposer, CampaignContent content, ProposalStatus status) {
        id = UUID.randomUUID();
        proposerUserId = proposer;
        this.content = content;
        this.status = status != null ? status : ProposalStatus.PENDING;
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    public void edit(CampaignContent content) {
        if (
            status != ProposalStatus.DRAFT &&
            status != ProposalStatus.PENDING &&
            status != ProposalStatus.REJECTED
        ) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Only draft, pending or rejected proposals can be changed"
        );
        this.content = content;
        touch();
        if (status == ProposalStatus.REJECTED) {
            status = ProposalStatus.PENDING;
            rejectionReason = null;
            reviewedByUserId = null;
            reviewedAt = null;
        }
    }

    public void submit() {
        if (status != ProposalStatus.DRAFT) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Only draft proposals can be submitted"
        );
        status = ProposalStatus.PENDING;
        touch();
    }

    public void requirePending() {
        if (status != ProposalStatus.PENDING) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Only pending proposals can be changed or reviewed"
        );
    }

    public void approve(UUID actor) {
        requirePending();
        status = ProposalStatus.APPROVED;
        review(actor);
    }

    public void reject(UUID actor, String reason) {
        requirePending();
        if (reason != null && reason.indexOf('\0') >= 0) throw new CampaignViolation(
            "VALIDATION_ERROR",
            "Text cannot contain null characters",
            "reason"
        );
        if (
            reason == null || reason.isBlank() || reason.trim().length() > 1000
        ) throw new CampaignViolation(
            "VALIDATION_ERROR",
            "A rejection reason of at most 1000 characters is required",
            "reason"
        );
        rejectionReason = reason.trim();
        status = ProposalStatus.REJECTED;
        review(actor);
    }

    public void cancel() {
        if (
            status != ProposalStatus.REJECTED && status != ProposalStatus.DRAFT
        ) throw new CampaignViolation(
            "INVALID_STATE_TRANSITION",
            "Only rejected or draft proposals can be cancelled"
        );
        status = ProposalStatus.CANCELLED;
        touch();
    }

    private void review(UUID actor) {
        reviewedByUserId = actor;
        reviewedAt = Instant.now();
        touch();
    }

    public UUID proposerId() {
        return proposerUserId;
    }

    public String rejectionReason() {
        return rejectionReason;
    }

    public UUID reviewerId() {
        return reviewedByUserId;
    }

    public Instant reviewedAt() {
        return reviewedAt;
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

    public ProposalStatus status() {
        return status;
    }

    public Long version() {
        return version;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public byte[] donationQrData() {
        return donationQrData;
    }

    public String donationQrContentType() {
        return donationQrContentType;
    }

    public boolean hasDonationQr() {
        return donationQrData != null && donationQrData.length > 0;
    }

    public void updateDonationQr(byte[] data, String contentType) {
        if (status == ProposalStatus.APPROVED || status == ProposalStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Proposal no longer accepts QR image changes"
            );
        }
        this.donationQrData = data;
        this.donationQrContentType = contentType;
        touch();
    }

    public void clearDonationQr() {
        if (status == ProposalStatus.APPROVED || status == ProposalStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Proposal no longer accepts QR image changes"
            );
        }
        this.donationQrData = null;
        this.donationQrContentType = null;
        touch();
    }

    public byte[] coverImageData() {
        return coverImageData;
    }

    public String coverImageContentType() {
        return coverImageContentType;
    }

    public boolean hasCoverImage() {
        return coverImageData != null && coverImageData.length > 0;
    }

    public void updateCoverImage(byte[] data, String contentType) {
        if (status == ProposalStatus.APPROVED || status == ProposalStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Proposal no longer accepts cover image changes"
            );
        }
        this.coverImageData = data;
        this.coverImageContentType = contentType;
        touch();
    }

    public void clearCoverImage() {
        if (status == ProposalStatus.APPROVED || status == ProposalStatus.CANCELLED) {
            throw new CampaignViolation(
                "INVALID_STATE_TRANSITION",
                "Proposal no longer accepts cover image changes"
            );
        }
        this.coverImageData = null;
        this.coverImageContentType = null;
        touch();
    }
}
