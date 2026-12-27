package vn.edu.dut.connect.finance.application;

import java.util.UUID;

public final class FinanceContracts {

    private FinanceContracts() {}

    public record FinancialSummary(
        UUID campaignId,
        String institutionalFunding,
        String sponsorFunding,
        String verifiedDonations,
        String totalFunding,
        String fundraisingGoal,
        long successfulDonationCount
    ) {}

    public record FundraisingProgress(
        UUID campaignId,
        String verifiedDonations,
        long successfulDonationCount
    ) {}
}
