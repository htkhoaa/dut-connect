import { apiClient } from '../../shared/api/client';
import type { FinancialSummary, FundraisingProgress } from './types';

export async function summary(id: string) {
    return (await apiClient.get<FinancialSummary>(`/campaigns/${id}/financial-summary`)).data;
}

export async function progress(ids: string[]) {
    return (
        await apiClient.get<FundraisingProgress[]>('/campaigns/fundraising-progress', {
            params: { campaignIds: ids.join(',') },
        })
    ).data;
}
