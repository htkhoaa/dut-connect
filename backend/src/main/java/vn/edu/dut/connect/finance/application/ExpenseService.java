package vn.edu.dut.connect.finance.application;

import static vn.edu.dut.connect.finance.application.FinanceContracts.*;

import java.util.*;
import org.slf4j.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.finance.domain.Expense;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@Service
@Transactional
public class ExpenseService {

    private static final Logger log = LoggerFactory.getLogger(ExpenseService.class);
    private final ExpenseRepository expenses;
    private final CampaignAccessPort campaigns;
    private final FinanceAuthorization access;
    private final FinanceReadService reads;
    private final IdentityDirectoryPort identities;
    private final NotificationService notifications;

    public ExpenseService(
        ExpenseRepository expenses,
        CampaignAccessPort campaigns,
        FinanceAuthorization access,
        FinanceReadService reads,
        IdentityDirectoryPort identities,
        NotificationService notifications
    ) {
        this.expenses = expenses;
        this.campaigns = campaigns;
        this.access = access;
        this.reads = reads;
        this.identities = identities;
        this.notifications = notifications;
    }

    public ExpenseDto create(UUID campaign, UUID actor, CreateRequest r) {
        access.manager(campaign, actor);
        access.mutable(campaigns.lockCampaign(campaign));
        access.manager(campaign, actor);
        var e = expenses.save(
            new Expense(
                campaign,
                actor,
                r.title(),
                r.category(),
                r.amount(),
                r.expenseDate(),
                r.description(),
                r.proofReference()
            )
        );
        log.info(
            "Expense submitted: campaignId={} expenseId={} actorId={} status={}",
            campaign,
            e.id(),
            actor,
            e.status()
        );
        var campaignSnap = campaigns.getCampaign(campaign);
        Set<UUID> recipients = new LinkedHashSet<>(identities.activeAdminIds());
        if (campaignSnap.ownerId() != null) recipients.add(campaignSnap.ownerId());
        recipients.addAll(campaigns.managers(campaign));
        notifications.notifyUsers(
            recipients,
            actor,
            "EXPENSE_SUBMITTED",
            "Khoản chi mới chờ duyệt: " + e.title(),
            "Chiến dịch '" +
                campaignSnap.title() +
                "' vừa gửi khoản chi '" +
                e.title() +
                "' (" +
                formatVnd(e.amount()) +
                ") chờ xét duyệt.",
            "CAMPAIGN",
            campaign
        );
        return reads.detail(e);
    }

    public ExpenseDto edit(UUID id, UUID actor, PatchRequest r) {
        var e = find(id);
        access.manager(e.campaignId(), actor);
        access.mutable(campaigns.lockCampaign(e.campaignId()));
        access.manager(e.campaignId(), actor);
        e.requireVersion(r.version());
        var clears = r.clearFields() == null ? Set.<String>of() : r.clearFields();
        if (
            !Set.of("description", "proofReference").containsAll(clears)
        ) throw new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Only description and proofReference may be cleared"
        );
        if (
            clears.contains("description") && r.description() != null && !r.description().isBlank()
        ) throw new vn.edu.dut.connect.finance.domain.ExpenseViolation(
            "VALIDATION_ERROR",
            "Cannot set and clear description together",
            "description"
        );
        if (
            clears.contains("proofReference") &&
            r.proofReference() != null &&
            !r.proofReference().isBlank()
        ) throw new vn.edu.dut.connect.finance.domain.ExpenseViolation(
            "VALIDATION_ERROR",
            "Cannot set and clear proof reference together",
            "proofReference"
        );
        e.edit(
            r.title() == null ? e.title() : r.title(),
            r.category() == null ? e.category() : r.category(),
            r.amount() == null ? e.amount() : r.amount(),
            r.expenseDate() == null ? e.expenseDate() : r.expenseDate(),
            clears.contains("description")
                ? null
                : r.description() == null
                  ? e.description()
                  : r.description(),
            clears.contains("proofReference")
                ? null
                : r.proofReference() == null
                  ? e.proofReference()
                  : r.proofReference()
        );
        expenses.save(e);
        log.info(
            "Expense edited: campaignId={} expenseId={} actorId={} status={}",
            e.campaignId(),
            id,
            actor,
            e.status()
        );
        return reads.detail(e);
    }

    public ExpenseDto approve(UUID id, UUID actor, long version) {
        access.admin(actor);
        var e = find(id);
        e.requireVersion(version);
        e.approve(actor);
        var dto = reviewed(e, actor);
        notifyExpenseReviewed(
            e,
            actor,
            "EXPENSE_APPROVED",
            "Khoản chi đã được phê duyệt: " + e.title(),
            "Khoản chi '" +
                e.title() +
                "' (" +
                formatVnd(e.amount()) +
                ") của chiến dịch '" +
                campaigns.getCampaign(e.campaignId()).title() +
                "' đã được phê duyệt."
        );
        return dto;
    }

    public ExpenseDto reject(UUID id, UUID actor, RejectRequest r) {
        access.admin(actor);
        var e = find(id);
        e.requireVersion(r.version());
        e.reject(actor, r.reason());
        var dto = reviewed(e, actor);
        String reason =
            r.reason() != null && !r.reason().isBlank() ? " Lý do: " + r.reason().trim() : "";
        notifyExpenseReviewed(
            e,
            actor,
            "EXPENSE_REJECTED",
            "Khoản chi bị từ chối: " + e.title(),
            "Khoản chi '" +
                e.title() +
                "' (" +
                formatVnd(e.amount()) +
                ") của chiến dịch '" +
                campaigns.getCampaign(e.campaignId()).title() +
                "' đã bị từ chối." +
                reason
        );
        return dto;
    }

    private void notifyExpenseReviewed(
        Expense e,
        UUID actor,
        String type,
        String title,
        String body
    ) {
        var campaign = campaigns.getCampaign(e.campaignId());
        Set<UUID> recipients = new LinkedHashSet<>();
        recipients.add(e.submittedByUserId());
        if (campaign.ownerId() != null) recipients.add(campaign.ownerId());
        recipients.addAll(campaigns.managers(e.campaignId()));
        notifications.notifyUsers(recipients, actor, type, title, body, "CAMPAIGN", e.campaignId());
    }

    private static String formatVnd(java.math.BigDecimal amount) {
        return java.text.NumberFormat.getInstance(java.util.Locale.forLanguageTag("vi-VN")).format(
            amount
        ) + " đ";
    }

    private ExpenseDto reviewed(Expense e, UUID actor) {
        expenses.save(e);
        log.info(
            "Expense reviewed: campaignId={} expenseId={} actorId={} status={}",
            e.campaignId(),
            e.id(),
            actor,
            e.status()
        );
        return reads.detail(e);
    }

    private Expense find(UUID id) {
        return expenses.find(id).orElseThrow(() -> ApplicationFailure.missing("Expense not found"));
    }
}
