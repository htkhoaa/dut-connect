export interface FinancialSummary {
    campaignId: string;
    institutionalFunding: string;
    sponsorFunding: string;
    verifiedDonations: string;
    totalFunding: string;
    fundraisingGoal: string | null;
    successfulDonationCount: number;
}

export interface FundraisingProgress {
    campaignId: string;
    verifiedDonations: string;
    successfulDonationCount: number;
}
