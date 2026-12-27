import { QueryClient } from '@tanstack/react-query';
import { retryBackoffDelay, shouldRetryGetQuery } from './coldStart';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: shouldRetryGetQuery,
            retryDelay: retryBackoffDelay,
            refetchOnWindowFocus: true,
        },
    },
});
