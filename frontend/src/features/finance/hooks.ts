import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/store';
import * as api from './api';

function useFinanceQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
    const { user, initialized } = useAuth();
    return useQuery({
        queryKey: ['finance', user?.id || 'public', ...key],
        queryFn: fn,
        enabled: initialized && enabled,
    });
}

export function useFinancialSummary(id: string) {
    return useFinanceQuery(['summary', id], () => api.summary(id), !!id);
}

export function useFundraisingProgress(ids: string[]) {
    return useFinanceQuery(['progress', ids], () => api.progress(ids), ids.length > 0);
}
