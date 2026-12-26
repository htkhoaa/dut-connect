import { useLanguage, tr, renderText } from '../lib/i18n';
import { Button } from './Button';
import { Icon } from './Icon';

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
    useLanguage();
    return (
        <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-2xl border border-danger-border bg-danger-light/60 p-6 text-danger"
        >
            <div className="flex items-start gap-2.5">
                <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
                <p className="text-sm font-medium leading-relaxed">{renderText(message)}</p>
            </div>
            {renderText(
                onRetry && (
                    <Button variant="secondary" onClick={onRetry}>
                        <Icon name="refresh" size={15} />
                        {tr('Thử lại')}
                    </Button>
                ),
            )}
        </div>
    );
}
