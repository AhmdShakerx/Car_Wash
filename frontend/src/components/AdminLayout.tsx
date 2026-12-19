import { BarChart3, Bell, Car, LogOut, Settings, ShieldCheck } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex shrink-0 items-center gap-2 rounded-control border px-3 py-2 text-xs font-semibold transition-all duration-150 ease-snappy ${
      isActive
        ? 'border-champagne/35 bg-gradient-to-b from-graphite to-carbon text-champagne-light shadow-specular'
        : 'border-transparent text-silver hover:border-hairline hover:bg-graphite/50 hover:text-ivory'
    }`;

  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <header className="sticky top-0 z-30 border-b border-hairline bg-obsidian/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {/* Top Brand + User Row */}
          <div className="flex items-center justify-between gap-3 py-3">
            <Link to="/admin" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-champagne/30 bg-gradient-to-br from-petrol to-obsidian text-champagne-light shadow-specular">
                <Car className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight text-ivory">
                  نظام ولاء المغسلة
                </div>
                <div className="text-[11px] text-pewter">منصة الإدارة والكاشير</div>
              </div>
            </Link>

            {/* Desktop Inline Navigation */}
            <nav className="hidden items-center gap-1.5 lg:flex">
              <NavLink to="/admin" end className={navLinkClass}>
                <Car className="h-3.5 w-3.5" />
                <span>السيارات والكاشير</span>
              </NavLink>
              <NavLink to="/admin/analytics" className={navLinkClass}>
                <BarChart3 className="h-3.5 w-3.5" />
                <span>التحليلات</span>
              </NavLink>
              <NavLink to="/admin/notifications" className={navLinkClass}>
                <Bell className="h-3.5 w-3.5" />
                <span>سجل الإشعارات</span>
              </NavLink>
              <NavLink to="/admin/settings" className={navLinkClass}>
                <Settings className="h-3.5 w-3.5" />
                <span>القواعد والموقع والعروض</span>
              </NavLink>
            </nav>

            <div className="flex items-center gap-2.5">
              {user && (
                <div className="hidden items-center gap-1.5 rounded-full border border-hairline bg-carbon px-3 py-1 text-xs font-medium text-silver sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
                  <span>{user.name}</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="btn-secondary min-h-[36px] px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5 text-silver" />
                <span>خروج</span>
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Scrollable Navigation Strip (Zero Page Overflow) */}
          <nav className="-mx-4 flex items-center gap-1.5 overflow-x-auto border-t border-hairline px-4 py-2 lg:hidden">
            <NavLink to="/admin" end className={navLinkClass}>
              <Car className="h-3.5 w-3.5" />
              <span>السيارات والكاشير</span>
            </NavLink>
            <NavLink to="/admin/analytics" className={navLinkClass}>
              <BarChart3 className="h-3.5 w-3.5" />
              <span>التحليلات</span>
            </NavLink>
            <NavLink to="/admin/notifications" className={navLinkClass}>
              <Bell className="h-3.5 w-3.5" />
              <span>سجل الإشعارات</span>
            </NavLink>
            <NavLink to="/admin/settings" className={navLinkClass}>
              <Settings className="h-3.5 w-3.5" />
              <span>القواعد والعروض</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
