import { Link } from 'react-router-dom';
import { tr, useLanguage } from '../../shared/lib/i18n';
import { Brand } from './Brand';

export function AppFooter({ hasUser }: { hasUser: boolean }) {
    useLanguage();
    return (
        <footer className="border-t border-border bg-surface/95 py-12 text-sm text-text-secondary backdrop-blur-md">
            <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
                <div>
                    <Brand />
                    <p className="mt-4 max-w-sm text-sm leading-relaxed text-text-secondary">
                        {tr(
                            'Cùng sinh viên Bách khoa kết nối tri thức, sẻ chia thời gian và lan tỏa những điều tốt đẹp.',
                        )}
                    </p>
                </div>
                <div>
                    <p className="mb-3 text-sm font-semibold text-text-primary">
                        {tr('Cùng hành động')}
                    </p>
                    <ul className="space-y-1.5 text-sm">
                        <li>
                            <Link
                                to="/campaigns"
                                className="inline-block py-0.5 text-text-secondary transition-colors hover:text-primary"
                            >
                                {tr('Khám phá chiến dịch')}
                            </Link>
                        </li>
                        <li>
                            <Link
                                to="/guide"
                                className="inline-block py-0.5 text-text-secondary transition-colors hover:text-primary"
                            >
                                {tr('Hướng dẫn tham gia')}
                            </Link>
                        </li>
                        <li>
                            <Link
                                to="/organizations"
                                className="inline-block py-0.5 text-text-secondary transition-colors hover:text-primary"
                            >
                                {tr('Cộng đồng tổ chức')}
                            </Link>
                        </li>
                        <li>
                            <Link
                                to={hasUser ? '/proposals/new' : '/login'}
                                className="inline-block py-0.5 text-text-secondary transition-colors hover:text-primary"
                            >
                                {tr(hasUser ? 'Tạo đề xuất' : 'Đăng nhập để bắt đầu')}
                            </Link>
                        </li>
                    </ul>
                </div>
                <div>
                    <p className="mb-3 text-sm font-semibold text-text-primary">DUT Connect</p>
                    <p className="text-sm leading-relaxed text-text-secondary">
                        {tr('Đại học Bách khoa')}
                        <br />
                        {tr('Đại học Đà Nẵng')}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-primary">
                        {tr('Kết nối để cống hiến.')}
                    </p>
                </div>
            </div>
            <div className="mx-auto mt-8 flex max-w-7xl flex-wrap justify-between gap-3 border-t border-border px-4 pt-5 text-xs text-text-secondary sm:px-6">
                <small>© {new Date().getFullYear()} DUT Connect</small>
                <small>{tr('Thời gian · Kỹ năng · Giá trị cộng đồng')}</small>
            </div>
        </footer>
    );
}
