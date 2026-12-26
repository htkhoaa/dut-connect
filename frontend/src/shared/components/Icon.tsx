import {
    AlertTriangle,
    ArrowRight,
    Award,
    Bell,
    BookOpen,
    Building2,
    Calendar,
    Camera,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Copy,
    Cpu,
    CreditCard,
    Download,
    ExternalLink,
    FileText,
    Flag,
    Folder,
    Heart,
    Home,
    Image,
    Info,
    LayoutGrid,
    Leaf,
    Link2,
    Lock,
    LogOut,
    Mail,
    MapPin,
    Megaphone,
    Menu,
    Pencil,
    Plus,
    QrCode,
    RefreshCw,
    Search,
    Share2,
    ShieldCheck,
    Sparkles,
    Trash2,
    Upload,
    Users,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useLanguage } from '../lib/i18n';

const icons = {
    book: BookOpen,
    cpu: Cpu,
    pin: MapPin,
    building: Building2,
    clock: Clock,
    home: Home,
    heart: Heart,
    users: Users,
    calendar: Calendar,
    check: Check,
    grid: LayoutGrid,
    file: FileText,
    arrow: ArrowRight,
    search: Search,
    menu: Menu,
    close: X,
    logout: LogOut,
    shield: ShieldCheck,
    leaf: Leaf,
    spark: Sparkles,
    share: Share2,
    bell: Bell,
    camera: Camera,
    chevronDown: ChevronDown,
    chevronLeft: ChevronLeft,
    chevronRight: ChevronRight,
    lock: Lock,
    flag: Flag,
    megaphone: Megaphone,
    mail: Mail,
    qrCode: QrCode,
    download: Download,
    upload: Upload,
    edit: Pencil,
    copy: Copy,
    award: Award,
    wallet: Wallet,
    alert: AlertTriangle,
    image: Image,
    link: Link2,
    externalLink: ExternalLink,
    creditCard: CreditCard,
    folder: Folder,
    checkCircle: CheckCircle2,
    info: Info,
    refresh: RefreshCw,
    plus: Plus,
    trash: Trash2,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({
    name,
    size = 20,
    className = '',
}: {
    name: IconName;
    size?: number;
    className?: string;
}) {
    useLanguage();
    const LucideComponent = icons[name];
    return (
        <LucideComponent
            size={size}
            strokeWidth={1.75}
            aria-hidden="true"
            className={`shrink-0 ${className}`.trim()}
        />
    );
}
