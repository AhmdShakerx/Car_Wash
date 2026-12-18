import { BarChart3, Bell, Car, LogOut, Settings } from 'lucide-react';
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
    `inline-flex items-center gap-2 rounded-control px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-asphalt text-alabaster'
        : 'text-slateMuted hover:bg-stoneBg hover:text-charcoal'
    }`;

  return (
    <div className="min-h-screen bg-stoneBg text-charcoal">
      <header className="sticky top-0 z-30 border-b border-hairline bg-alabaster">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link to="/admin" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-control bg-asphalt text-alabaster">
                <Car className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight text-charcoal">
                  نظام ولاء المغسلة
                </div>
                <div className="text-[11px] text-slateMuted">لوحة تحكم الإدارة والكاشير</div>
              </div>
            </Link>

            <nav className="flex flex-wrap items-center gap-1.5">
              <NavLink to="/admin" end className={navLinkClass}>
                <Car className="h-4 w-4" />
                <span>السيارات والكاشير</span>
              </NavLink>
              <NavLink to="/admin/analytics" className={navLinkClass}>
                <BarChart3 className="h-4 w-4" />
                <span>التحليلات</span>
              </NavLink>
              <NavLink to="/admin/notifications" className={navLinkClass}>
                <Bell className="h-4 w-4" />
                <span>سجل الإشعارات</span>
              </NavLink>
              <NavLink to="/admin/settings" className={navLinkClass}>
                <Settings className="h-4 w-4" />
                <span>القواعد والموقع والعروض</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <span className="hidden text-xs font-medium text-slateMuted sm:inline">
                {user.name}
              </span>
            )}
            <button onClick={handleLogout} className="btn-secondary py-1.5 text-xs">
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
