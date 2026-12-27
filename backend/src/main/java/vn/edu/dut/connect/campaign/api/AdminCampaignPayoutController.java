package vn.edu.dut.connect.campaign.api;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.dut.connect.campaign.application.CampaignAuthorization;
import vn.edu.dut.connect.campaign.application.CampaignRepository;
import vn.edu.dut.connect.campaign.domain.Campaign;
import vn.edu.dut.connect.campaign.domain.CampaignStatus;
import vn.edu.dut.connect.campaign.domain.ContributionMode;
import vn.edu.dut.connect.donation.application.DonationFundingPort;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.organization.application.OrganizationAccessPort;
import vn.edu.dut.connect.shared.api.CurrentActor;
import vn.edu.dut.connect.shared.api.UploadedFiles;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@RestController
@RequestMapping("/api/v1")
public class AdminCampaignPayoutController {

    private final CampaignRepository campaigns;
    private final CampaignAuthorization access;
    private final DonationFundingPort donations;
    private final IdentityDirectoryPort identities;
    private final OrganizationAccessPort organizations;
    private final NotificationService notifications;

    public AdminCampaignPayoutController(
        CampaignRepository campaigns,
        CampaignAuthorization access,
        DonationFundingPort donations,
        IdentityDirectoryPort identities,
        OrganizationAccessPort organizations,
        NotificationService notifications
    ) {
        this.campaigns = campaigns;
        this.access = access;
        this.donations = donations;
        this.identities = identities;
        this.organizations = organizations;
        this.notifications = notifications;
    }

    public record PayoutCampaignDto(
        UUID id,
        String slug,
        String title,
        String organizerName,
        String primaryContactName,
        String donationBankName,
        String donationAccountNumber,
        String donationAccountHolder,
        String fundraisingGoal,
        String currentBalance,
        String campaignStatus,
        String payoutStatus,
        String payoutAmount,
        Instant payoutTransferredAt,
        String payoutNote,
        boolean hasPayoutReceipt,
        boolean hasDonationQr,
        long version
    ) {}

    @GetMapping("/admin/campaign-payouts")
    @Transactional(readOnly = true)
    public List<PayoutCampaignDto> list(Authentication auth) {
        if (auth == null) throw new ApplicationFailure(
            401,
            "AUTHENTICATION_REQUIRED",
            "Login required"
        );
        access.active(CurrentActor.id(auth));
        if (!access.active(CurrentActor.id(auth)).admin()) {
            throw new ApplicationFailure(403, "ACCESS_DENIED", "Admin permission required");
        }

        // List all campaigns from repository
        List<Campaign> all = new ArrayList<>();
        int pageNumber = 0;
        boolean hasNext;
        do {
            var query = new vn.edu.dut.connect.campaign.application.CampaignQuery(
                pageNumber++,
                100,
                "",
                null,
                null,
                null,
                null,
                "newest"
            );
            var page = campaigns.list(query, null, CampaignRepository.Visibility.ALL);
            all.addAll(page.items());
            hasNext = page.hasNext();
        } while (hasNext);
        var donationCampaigns = all
            .stream()
            .filter(c -> c.content().contributionMode() != ContributionMode.VOLUNTEER_ONLY)
            .toList();

        var campaignIds = donationCampaigns.stream().map(Campaign::id).collect(Collectors.toSet());
        var mediaFlags = campaigns.mediaFlags(campaignIds);
        var balances = donations.paidFunding(campaignIds);
        var contactAccounts = identities.findAccounts(
            donationCampaigns.stream().map(Campaign::contactId).collect(Collectors.toSet())
        );
        var orgNames = organizations.names(
            donationCampaigns
                .stream()
                .map(c -> c.content().organizationId())
                .filter(Objects::nonNull)
                .collect(Collectors.toSet())
        );

        return donationCampaigns
            .stream()
            .map(c -> {
                var funding = balances.getOrDefault(
                    c.id(),
                    new DonationFundingPort.Funding(BigDecimal.ZERO, 0)
                );
                var contact = contactAccounts.get(c.contactId());
                String orgName =
                    c.content().organizationId() == null
                        ? contact == null
                            ? ""
                            : contact.fullName()
                        : orgNames.get(c.content().organizationId());
                BigDecimal current = funding.amount();
                BigDecimal goal =
                    c.content().fundraisingGoal() == null
                        ? BigDecimal.ZERO
                        : c.content().fundraisingGoal();

                String status = c.payoutStatus();
                if (!"PAID_OUT".equals(status)) {
                    if (
                        c.status() == CampaignStatus.COMPLETED ||
                        (c.status() != CampaignStatus.DRAFT &&
                            c.status() != CampaignStatus.CANCELLED &&
                            c.content().fundraisingDeadline() != null &&
                            !Instant.now().isBefore(c.content().fundraisingDeadline()))
                    ) {
                        status = "READY_FOR_PAYOUT";
                    } else if (goal.signum() > 0 && current.compareTo(goal) >= 0) {
                        status = "GOAL_REACHED";
                    } else {
                        status = "PENDING_FUNDS";
                    }
                }

                var flags = mediaFlags.getOrDefault(c.id(), CampaignRepository.MediaFlags.NONE);
                return new PayoutCampaignDto(
                    c.id(),
                    c.slug(),
                    c.content().title(),
                    orgName,
                    contact != null ? contact.fullName() : "",
                    c.content().donationBankName(),
                    c.content().donationAccountNumber(),
                    c.content().donationAccountHolder(),
                    goal.toPlainString(),
                    current.toPlainString(),
                    c.status().name(),
                    status,
                    c.payoutAmount() == null
                        ? current.toPlainString()
                        : c.payoutAmount().toPlainString(),
                    c.payoutTransferredAt(),
                    c.payoutNote(),
                    flags.hasPayoutReceipt(),
                    flags.hasDonationQr(),
                    c.version()
                );
            })
            .toList();
    }

    @PostMapping(
        value = "/admin/campaigns/{id}/payout",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public ResponseEntity<Void> confirmPayout(
        @PathVariable UUID id,
        @RequestParam("amount") BigDecimal amount,
        @RequestParam(value = "note", required = false) String note,
        @RequestParam("version") Long version,
        @RequestPart(value = "receipt", required = false) MultipartFile file,
        Authentication auth
    ) throws IOException {
        if (auth == null) throw new ApplicationFailure(
            401,
            "AUTHENTICATION_REQUIRED",
            "Login required"
        );
        access.active(CurrentActor.id(auth));
        if (!access.active(CurrentActor.id(auth)).admin()) {
            throw new ApplicationFailure(403, "ACCESS_DENIED", "Admin permission required");
        }

        Campaign campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        campaign.requireVersion(version);
        if (
            campaign.content().contributionMode() == ContributionMode.VOLUNTEER_ONLY ||
            campaign.status() == CampaignStatus.DRAFT ||
            campaign.status() == CampaignStatus.CANCELLED
        ) {
            throw ApplicationFailure.conflict("This campaign does not allow payout");
        }
        var collected = donations
            .paidFunding(Set.of(id))
            .getOrDefault(id, new DonationFundingPort.Funding(BigDecimal.ZERO, 0))
            .amount();
        if (
            amount == null ||
            amount.signum() <= 0 ||
            amount.stripTrailingZeros().scale() > 0 ||
            amount.compareTo(collected) != 0
        ) {
            throw new ApplicationFailure(
                400,
                "VALIDATION_ERROR",
                "Payout must equal the verified donation total and use positive whole VND"
            );
        }

        boolean isEnded =
            campaign.status() == CampaignStatus.COMPLETED ||
            (campaign.content().fundraisingDeadline() != null &&
                !Instant.now().isBefore(campaign.content().fundraisingDeadline()));
        if (!isEnded) {
            throw new ApplicationFailure(
                400,
                "CAMPAIGN_NOT_ENDED",
                "Chỉ có thể giải ngân khi chiến dịch đã kết thúc"
            );
        }

        if (file == null || file.isEmpty()) {
            throw new ApplicationFailure(
                400,
                "VALIDATION_ERROR",
                "Vui lòng tải lên biên lai chuyển khoản thành công."
            );
        }
        var uploaded = UploadedFiles.image(file);
        byte[] receiptBytes = uploaded.bytes();
        String contentType = uploaded.contentType();

        campaign.confirmPayout(amount, contentType, note);
        campaigns.save(campaign);
        campaigns.savePayoutReceipt(id, receiptBytes, contentType);
        Set<UUID> managers = new LinkedHashSet<>();
        if (campaign.contactId() != null) managers.add(campaign.contactId());
        managers.addAll(campaigns.managers(id));
        String formattedAmount = java.text.NumberFormat.getInstance(
            java.util.Locale.forLanguageTag("vi-VN")
        ).format(amount) + " đ";
        notifications.notifyUsers(
            managers,
            CurrentActor.id(auth),
            "CAMPAIGN_PAYOUT_CONFIRMED",
            "Chiến dịch đã được giải ngân: " + formattedAmount,
            "Quản trị viên đã xác nhận giải ngân " +
                formattedAmount +
                " cho chiến dịch '" +
                campaign.content().title() +
                "'.",
            "CAMPAIGN",
            id
        );
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/campaigns/{id}/donation-qr")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> downloadDonationQr(@PathVariable UUID id, Authentication auth) {
        access.manager(id, CurrentActor.id(auth));
        campaigns
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        var qr = campaigns
            .findDonationQr(id)
            .orElseThrow(() ->
                ApplicationFailure.missing("No donation QR uploaded for this campaign")
            );
        return ResponseEntity.ok()
            .cacheControl(org.springframework.http.CacheControl.noStore().cachePrivate())
            .contentType(
                MediaType.parseMediaType(
                    qr.contentType() != null ? qr.contentType() : "image/jpeg"
                )
            )
            .body(qr.data());
    }

    @PostMapping(
        value = "/campaigns/{id}/donation-qr",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public ResponseEntity<Void> uploadCampaignDonationQr(
        @PathVariable UUID id,
        @RequestParam("file") MultipartFile file,
        Authentication auth
    ) throws IOException {
        access.manager(id, CurrentActor.id(auth));
        Campaign campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        var uploaded = UploadedFiles.image(file);
        campaign.updateDonationQr(uploaded.contentType());
        campaigns.save(campaign);
        campaigns.saveDonationQr(id, uploaded.bytes(), uploaded.contentType());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/campaigns/{id}/payout-receipt")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> downloadReceipt(@PathVariable UUID id, Authentication auth) {
        access.manager(id, CurrentActor.id(auth));
        campaigns
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        var receipt = campaigns
            .findPayoutReceipt(id)
            .orElseThrow(() ->
                ApplicationFailure.missing("No payout receipt uploaded for this campaign")
            );
        return ResponseEntity.ok()
            .cacheControl(org.springframework.http.CacheControl.noStore().cachePrivate())
            .header(
                org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=payout-receipt.img"
            )
            .contentType(
                MediaType.parseMediaType(
                    receipt.contentType() != null ? receipt.contentType() : "image/jpeg"
                )
            )
            .body(receipt.data());
    }
}
