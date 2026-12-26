import { useEffect, useState, type VideoHTMLAttributes } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../../features/auth/store';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

export function isVideoContentType(contentType?: string | null): boolean {
    return Boolean(contentType && contentType.toLowerCase().startsWith('video/'));
}

function resolveDirectMediaUrl(src: string): string {
    if (!src.startsWith('/api/v1/')) return src;
    return `${API_BASE}${src.slice('/api/v1'.length)}`;
}

/**
 * Streams public API videos directly via HTTP Range requests (206 Partial Content).
 * For authenticated-only endpoints (such as draft proposals) or when a direct request
 * fails while signed in, falls back to fetching the media blob with Authorization headers.
 */
export function ApiVideo({
    src = '',
    authenticated = false,
    onError,
    ...props
}: VideoHTMLAttributes<HTMLVideoElement> & { authenticated?: boolean }) {
    const userId = useAuth((s) => s.user?.id);
    const isApi = src.startsWith('/api/v1/');
    const [fallbackToAuth, setFallbackToAuth] = useState(false);
    const [loaded, setLoaded] = useState<{ src: string; userId?: string; url: string } | null>(
        null,
    );

    const needsAuthFetch = isApi && (authenticated || (fallbackToAuth && Boolean(userId)));

    useEffect(() => {
        setFallbackToAuth(false);
    }, [src, userId]);

    useEffect(() => {
        if (!needsAuthFetch) return;
        const controller = new AbortController();
        let objectUrl: string | undefined;
        void apiClient
            .get<Blob>(src.slice('/api/v1'.length), {
                responseType: 'blob',
                timeout: 120_000,
                signal: controller.signal,
            })
            .then((response) => {
                if (controller.signal.aborted) return;
                objectUrl = URL.createObjectURL(response.data);
                setLoaded({ src, userId, url: objectUrl });
            })
            .catch(() => {
                /* Keep poster/empty state if media fails to load. */
            });
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [src, userId, needsAuthFetch]);

    const videoSrc = needsAuthFetch
        ? loaded?.src === src && loaded.userId === userId
            ? loaded.url
            : undefined
        : resolveDirectMediaUrl(src);

    return (
        <video
            {...props}
            src={videoSrc}
            onError={(e) => {
                if (isApi && !needsAuthFetch && userId) {
                    setFallbackToAuth(true);
                }
                onError?.(e);
            }}
        />
    );
}
