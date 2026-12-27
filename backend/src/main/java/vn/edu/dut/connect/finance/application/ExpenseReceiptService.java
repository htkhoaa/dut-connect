package vn.edu.dut.connect.finance.application;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.domain.CampaignStatus;
import vn.edu.dut.connect.finance.domain.Expense;
import vn.edu.dut.connect.finance.domain.ExpenseStatus;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@Service
public class ExpenseReceiptService {

    private final ExpenseRepository expenseRepository;
    private final FinanceAuthorization access;
    private final vn.edu.dut.connect.campaign.application.CampaignAccessPort campaigns;

    public ExpenseReceiptService(
        ExpenseRepository expenseRepository,
        FinanceAuthorization access,
        vn.edu.dut.connect.campaign.application.CampaignAccessPort campaigns
    ) {
        this.expenseRepository = expenseRepository;
        this.access = access;
        this.campaigns = campaigns;
    }

    public record ReceiptData(byte[] data, String contentType, boolean publicCacheable) {}

    @Transactional
    public void upload(UUID expenseId, UUID actorId, byte[] data, String contentType) {
        Expense expense = expenseRepository
            .find(expenseId)
            .orElseThrow(() -> ApplicationFailure.missing("Expense not found"));
        // Require manager access on campaign
        access.manager(expense.campaignId(), actorId);
        access.mutable(campaigns.lockCampaign(expense.campaignId()));
        if (expense.status() != ExpenseStatus.PENDING) {
            throw new ApplicationFailure(
                400,
                "EXPENSE_NOT_PENDING",
                "Can only upload receipt for pending expenses"
            );
        }
        expense.updateReceiptContentType(contentType);
        expenseRepository.save(expense);
        expenseRepository.saveReceipt(expenseId, data, contentType);
    }

    @Transactional(readOnly = true)
    public ReceiptData download(UUID expenseId, UUID actorId) {
        Expense expense = expenseRepository
            .find(expenseId)
            .orElseThrow(() -> ApplicationFailure.missing("Expense not found"));
        boolean publicCacheable = false;
        if (expense.status() == ExpenseStatus.APPROVED) {
            var campaign = campaigns.getCampaign(expense.campaignId());
            access.visible(campaign, actorId);
            publicCacheable = campaign.status() != CampaignStatus.DRAFT;
        } else {
            if (actorId == null) throw new ApplicationFailure(
                401,
                "AUTHENTICATION_REQUIRED",
                "Login required"
            );
            access.manager(expense.campaignId(), actorId);
        }
        var receipt = expenseRepository
            .findReceipt(expenseId)
            .orElseThrow(() -> ApplicationFailure.missing("No receipt uploaded for this expense"));
        return new ReceiptData(
            receipt.data(),
            receipt.contentType() != null ? receipt.contentType() : "image/jpeg",
            publicCacheable
        );
    }

    @Transactional
    public void delete(UUID expenseId, UUID actorId) {
        Expense expense = expenseRepository
            .find(expenseId)
            .orElseThrow(() -> ApplicationFailure.missing("Expense not found"));
        access.manager(expense.campaignId(), actorId);
        access.mutable(campaigns.lockCampaign(expense.campaignId()));
        if (expense.status() != ExpenseStatus.PENDING) {
            throw new ApplicationFailure(
                400,
                "EXPENSE_NOT_PENDING",
                "Can only delete receipt for pending expenses"
            );
        }
        expense.updateReceiptContentType(null);
        expenseRepository.save(expense);
        expenseRepository.clearReceipt(expenseId);
    }
}
