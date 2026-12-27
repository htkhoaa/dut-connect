import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    API_TIMEOUT_MS,
    COLD_START_MAX_RETRIES,
    handleRefreshFailure,
    initializeAuthWithRetry,
    isAuthRejectionError,
    isTransientColdStartError,
    retryBackoffDelay,
    shouldRetryGetQuery,
} from '../src/shared/api/coldStart.ts';

test('cold start timeout and GET retry policy match free-tier bounds', () => {
    assert.equal(API_TIMEOUT_MS, 50_000);
    assert.equal(COLD_START_MAX_RETRIES, 2);

    assert.equal(shouldRetryGetQuery(0, { code: 'ECONNABORTED' }), true);
    assert.equal(shouldRetryGetQuery(1, { response: { status: 503 } }), true);
    assert.equal(shouldRetryGetQuery(2, { response: { status: 502 } }), false);
    assert.equal(shouldRetryGetQuery(0, { response: { status: 504 } }), true);

    assert.equal(shouldRetryGetQuery(0, { response: { status: 401 } }), false);
    assert.equal(shouldRetryGetQuery(0, { response: { status: 403 } }), false);
    assert.equal(shouldRetryGetQuery(0, { response: { status: 404 } }), false);
    assert.equal(shouldRetryGetQuery(0, { code: 'ERR_CANCELED' }), false);

    assert.ok(retryBackoffDelay(1) > retryBackoffDelay(0));
});

test('handleRefreshFailure clears session only on 401/403 and preserves session on timeout/5xx', () => {
    for (const status of [401, 403]) {
        let cleared = 0;
        let initialized = 0;
        handleRefreshFailure(
            { response: { status } },
            { clearSession: () => cleared++, markInitialized: () => initialized++ },
        );
        assert.equal(cleared, 1);
        assert.equal(initialized, 0);
        assert.equal(isAuthRejectionError({ response: { status } }), true);
    }

    for (const error of [
        { code: 'ECONNABORTED' },
        { code: 'ERR_NETWORK' },
        { response: { status: 502 } },
        { response: { status: 503 } },
        { response: { status: 504 } },
    ]) {
        let cleared = 0;
        let initialized = 0;
        handleRefreshFailure(error, {
            clearSession: () => cleared++,
            markInitialized: () => initialized++,
        });
        assert.equal(cleared, 0);
        assert.equal(initialized, 1);
        assert.equal(isTransientColdStartError(error), true);
    }
});

test('initializeAuthWithRetry retries transient cold-start errors up to 2 times and marks initialized without clearing session', async () => {
    let attempts = 0;
    let cleared = 0;
    let initialized = 0;
    const wakingStates = [];
    const delays = [];

    await initializeAuthWithRetry({
        refresh: async () => {
            attempts++;
            throw { response: { status: 503 } };
        },
        clearSession: () => cleared++,
        markInitialized: () => initialized++,
        onWakingUp: (waking) => wakingStates.push(waking),
        sleep: async (ms) => {
            delays.push(ms);
        },
    });

    assert.equal(attempts, 3);
    assert.equal(cleared, 0);
    assert.equal(initialized, 1);
    assert.deepEqual(wakingStates, [true, true, false]);
    assert.equal(delays.length, 2);
});

test('initializeAuthWithRetry stops immediately on 401 without refresh loop', async () => {
    let attempts = 0;
    let cleared = 0;
    let initialized = 0;

    await initializeAuthWithRetry({
        refresh: async () => {
            attempts++;
            throw { response: { status: 401 } };
        },
        clearSession: () => cleared++,
        markInitialized: () => initialized++,
        sleep: async () => {
            assert.fail('Should not sleep/retry on 401');
        },
    });

    assert.equal(attempts, 1);
    assert.equal(cleared, 1);
    assert.equal(initialized, 0);
});

test('initializeAuthWithRetry recovers when backend wakes on retry', async () => {
    let attempts = 0;
    let cleared = 0;
    let initialized = 0;
    const wakingStates = [];

    await initializeAuthWithRetry({
        refresh: async () => {
            attempts++;
            if (attempts === 1) throw { code: 'ECONNABORTED' };
            return { accessToken: 'fresh' };
        },
        clearSession: () => cleared++,
        markInitialized: () => initialized++,
        onWakingUp: (waking) => wakingStates.push(waking),
        sleep: async () => {},
    });

    assert.equal(attempts, 2);
    assert.equal(cleared, 0);
    assert.equal(initialized, 0);
    assert.deepEqual(wakingStates, [true, false]);
});
