import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../features/auth/store';
import { refreshSession } from '../api/client';

function getWsUrl(): string {
    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
        const url = new URL(apiBase);
        const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${protocol}//${url.host}/ws/notifications`;
    }
    // On Vercel or cloud domain, direct WebSocket connections directly to Render backend
    if (
        typeof window !== 'undefined' &&
        (window.location.hostname.includes('vercel.app') ||
            window.location.hostname.includes('dutconnect'))
    ) {
        return 'wss://dut-connect.onrender.com/ws/notifications';
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws/notifications`;
}

export function useGlobalRealtime() {
    const { user, accessToken } = useAuth();
    const qc = useQueryClient();
    const wsRef = useRef<WebSocket | null>(null);

    useEffect(() => {
        if (!user?.id || !accessToken) {
            if (wsRef.current) {
                wsRef.current.close();
                wsRef.current = null;
            }
            return;
        }
        let isUnmounted = false;
        let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
        let pingInterval: ReturnType<typeof setInterval> | undefined;
        let attempt = 0;

        function clearTimers() {
            if (reconnectTimer) {
                clearTimeout(reconnectTimer);
                reconnectTimer = undefined;
            }
            if (pingInterval) {
                clearInterval(pingInterval);
                pingInterval = undefined;
            }
        }

        function scheduleReconnect(refreshFirst = false) {
            if (isUnmounted) return;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
            const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5)) + Math.random() * 800;
            attempt += 1;
            reconnectTimer = setTimeout(() => {
                if (isUnmounted) return;
                if (refreshFirst && useAuth.getState().user) {
                    void refreshSession()
                        .catch(() => undefined)
                        .finally(() => {
                            if (!isUnmounted) connect();
                        });
                } else {
                    connect();
                }
            }, delay);
        }

        function connect() {
            if (isUnmounted) return;
            clearTimers();
            try {
                const token = useAuth.getState().accessToken;
                const wsBase = getWsUrl();
                const wsUrl = token ? `${wsBase}?token=${encodeURIComponent(token)}` : wsBase;
                const ws = new WebSocket(wsUrl);
                wsRef.current = ws;

                ws.onopen = () => {
                    attempt = 0;
                    clearInterval(pingInterval);
                    pingInterval = setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) {
                            try {
                                ws.send('ping');
                            } catch {
                                /* Connection closing. */
                            }
                        }
                    }, 25_000);
                };

                ws.onmessage = (event) => {
                    try {
                        if (event.data === 'pong') return;
                        const data = JSON.parse(event.data);

                        window.dispatchEvent(new CustomEvent('app:ws_message', { detail: data }));

                        if (data.action === 'DONATION_RECEIVED') {
                            window.dispatchEvent(
                                new CustomEvent('app:donation_received', { detail: data }),
                            );
                            if (data.campaignId) {
                                void qc.invalidateQueries({
                                    queryKey: ['campaign-activities', data.campaignId],
                                });
                            }
                            void qc.invalidateQueries({ queryKey: ['finance'] });
                            void qc.invalidateQueries({ queryKey: ['campaigns'] });
                            void qc.invalidateQueries({ queryKey: ['dashboard'] });
                        } else if (data.action === 'DONATION_SUCCESS') {
                            window.dispatchEvent(
                                new CustomEvent('app:donation_received', { detail: data }),
                            );
                            for (const key of [
                                'finance',
                                'campaigns',
                                'dashboard',
                                'notifications',
                                'donations',
                            ]) {
                                void qc.invalidateQueries({ queryKey: [key] });
                            }
                            if (data.campaignId) {
                                void qc.invalidateQueries({
                                    queryKey: ['campaign-activities', data.campaignId],
                                });
                            }
                        } else if (data.action === 'NEW_NOTIFICATION') {
                            window.dispatchEvent(
                                new CustomEvent('app:new_notification', { detail: data }),
                            );
                            void qc.invalidateQueries({ queryKey: ['notifications'] });
                            const notifType = String(data.notification?.type || '');
                            if (notifType.includes('PROPOSAL')) {
                                void qc.invalidateQueries({ queryKey: ['proposals'] });
                                void qc.invalidateQueries({ queryKey: ['campaigns'] });
                            } else if (notifType.includes('VOLUNTEER')) {
                                void qc.invalidateQueries({ queryKey: ['applications'] });
                                void qc.invalidateQueries({ queryKey: ['coordination'] });
                            } else if (notifType.includes('TASK')) {
                                void qc.invalidateQueries({ queryKey: ['tasks'] });
                                void qc.invalidateQueries({ queryKey: ['coordination'] });
                            } else if (
                                notifType.includes('MEETING') ||
                                notifType.includes('ATTENDANCE')
                            ) {
                                void qc.invalidateQueries({ queryKey: ['meetings'] });
                                void qc.invalidateQueries({ queryKey: ['attendance'] });
                                void qc.invalidateQueries({ queryKey: ['coordination'] });
                                void qc.invalidateQueries({ queryKey: ['history'] });
                            } else if (notifType.includes('COMPLETION')) {
                                void qc.invalidateQueries({ queryKey: ['completions'] });
                                void qc.invalidateQueries({ queryKey: ['history'] });
                                void qc.invalidateQueries({ queryKey: ['coordination'] });
                            } else if (
                                notifType.includes('EXPENSE') ||
                                notifType.includes('PAYOUT')
                            ) {
                                void qc.invalidateQueries({ queryKey: ['finance'] });
                                void qc.invalidateQueries({ queryKey: ['expenses'] });
                                void qc.invalidateQueries({ queryKey: ['payouts'] });
                                void qc.invalidateQueries({ queryKey: ['campaigns'] });
                            } else if (notifType.includes('ORGANIZATION')) {
                                void qc.invalidateQueries({ queryKey: ['organizations'] });
                            } else if (notifType.includes('CAMPAIGN')) {
                                void qc.invalidateQueries({ queryKey: ['campaigns'] });
                                void qc.invalidateQueries({ queryKey: ['dashboard'] });
                            }
                            if ('vibrate' in navigator) navigator.vibrate(100);
                        } else if (
                            data.action === 'CAMPAIGN_UPDATED' ||
                            data.action === 'CAMPAIGN_ACTIVITY'
                        ) {
                            if (data.campaignId) {
                                void qc.invalidateQueries({
                                    queryKey: ['campaign-activities', data.campaignId],
                                });
                            }
                            void qc.invalidateQueries({ queryKey: ['campaigns'] });
                        }
                    } catch {
                        /* Ignore malformed frames. */
                    }
                };

                ws.onclose = (closeEvent) => {
                    clearTimers();
                    if (!isUnmounted) {
                        scheduleReconnect(closeEvent.code === 1008);
                    }
                };

                ws.onerror = () => {
                    ws.close();
                };
            } catch {
                scheduleReconnect(false);
            }
        }

        const handleOnline = () => {
            if (!isUnmounted && (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED)) {
                attempt = 0;
                connect();
            }
        };

        window.addEventListener('online', handleOnline);
        connect();

        return () => {
            isUnmounted = true;
            window.removeEventListener('online', handleOnline);
            clearTimers();
            if (wsRef.current) {
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [user?.id, accessToken, qc]);
}
