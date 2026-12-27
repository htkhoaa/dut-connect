package vn.edu.dut.connect.finance.application;

import static vn.edu.dut.connect.finance.application.FinanceContracts.*;

import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.donation.application.DonationFundingPort;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class FinanceReadService {

    private final CampaignAccessPort campaigns;
    private final DonationFundingPort donations;
    private final FinanceAuthorization access;

    public FinanceReadService(
        CampaignAccessPort campaigns,
        DonationFundingPort donations,
        FinanceAuthorization access
    ) {
        this.campaigns = campaigns;
        this.donations = donations;
        this.access = access;
    }

    public FinancialSummary summary(UUID campaign, UUID actor) {
        access.visible(campaigns.getCampaign(campaign), actor);
        var funding = campaigns.funding(campaign);
        var paid = donations
            .paidFunding(Set.of(campaign))
            .getOrDefault(campaign, new DonationFundingPort.Funding(BigDecimal.ZERO, 0));
        var total = funding.institutional().add(funding.sponsor()).add(paid.amount());
        return new FinancialSummary(
            campaign,
            funding.institutional().toPlainString(),
            funding.sponsor().toPlainString(),
            paid.amount().toPlainString(),
            total.toPlainString(),
            funding.goal() == null ? null : funding.goal().toPlainString(),
            paid.count()
        );
    }

    public List<FundraisingProgress> progress(Set<UUID> ids, UUID actor) {
        if (
            ids.isEmpty() || ids.size() > 100 || ids.stream().anyMatch(Objects::isNull)
        ) throw new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Provide between 1 and 100 valid campaign IDs"
        );
        var found = campaigns.getCampaigns(ids);
        if (found.size() != ids.size()) throw ApplicationFailure.missing("Campaign not found");
        access.visible(found.values(), actor);
        var paid = donations.paidFunding(ids);
        return ids
            .stream()
            .sorted()
            .map(id -> {
                var p = paid.getOrDefault(id, new DonationFundingPort.Funding(BigDecimal.ZERO, 0));
                return new FundraisingProgress(id, p.amount().toPlainString(), p.count());
            })
            .toList();
    }
}
