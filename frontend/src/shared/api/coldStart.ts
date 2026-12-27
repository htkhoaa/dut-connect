export const API_TIMEOUT_MS = 50_000;
export const COLD_START_MAX_RETRIES = 2;

type ErrorLike = {
    code?: unknown;
    response?: { status?: unknown };
};

export function getHttpStatus(error: unknown): number | undefined {
    if (!error || typeof error !== 'object') return undefined;
    const status = (error as ErrorLike).response?.status;
    return typeof status === 'number' ? status : undefined;
}

export function isAuthRejectionError(error: unknown): boolean {
    const status = getHttpStatus(error);
    return status === 401 || status === 403;
}

export function isTransientColdStartError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const code = (error as ErrorLike).code;
    if (code === 'ERR_CANCELED') return false;
    const status = getHttpStatus(error);
    if (status === 502 || status === 503 || status === 504) return true;
    return status === undefined;
}

export function shouldRetryGetQuery(failureCount: number, error: unknown): boolean {
    return failureCount < COLD_START_MAX_RETRIES && isTransientColdStartError(error);
}

export function retryBackoffDelay(attemptIndex: number): number {
    return Math.min(10_000, 1_500 * 2 ** Math.max(0, attemptIndex));
}

export interface RefreshOutcomeHandlers {
    clearSession: () => void;
    markInitialized: () => void;
}

/**
 * Only clear stored session credentials when the server explicitly rejects auth (401/403).
 * Keep existing session state intact during Render/Neon cold starts, timeouts, or 5xx outages.
 */
export function handleRefreshFailure(
    error: unknown,
    handlers: RefreshOutcomeHandlers,
    deferInitOnTransientError = false,
): void {
    if (isAuthRejectionError(error)) {
        handlers.clearSession();
    } else if (!deferInitOnTransientError) {
        handlers.markInitialized();
    }
}

export interface InitializeAuthOptions {
    refresh: () => Promise<unknown>;
    clearSession: () => void;
    markInitialized: () => void;
    onWakingUp?: (waking: boolean) => void;
    sleep?: (ms: number) => Promise<void>;
    maxRetries?: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function initializeAuthWithRetry({
    refresh,
    clearSession,
    markInitialized,
    onWakingUp,
    sleep = defaultSleep,
    maxRetries = COLD_START_MAX_RETRIES,
}: InitializeAuthOptions): Promise<void> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            await refresh();
            onWakingUp?.(false);
            return;
        } catch (error) {
            if (isAuthRejectionError(error)) {
                clearSession();
                onWakingUp?.(false);
                return;
            }
            if (isTransientColdStartError(error) && attempt < maxRetries) {
                onWakingUp?.(true);
                await sleep(retryBackoffDelay(attempt));
                continue;
            }
            markInitialized();
            onWakingUp?.(false);
            return;
        }
    }
}
