'use client';

import { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  Shield,
  UserCheck,
  Lock,
  AlertTriangle,
  ShoppingCart,
  CheckCircle2,
  Sliders,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAdminSession } from '@/lib/admin/useAdminSession';
import { AdminRole } from '@/lib/admin/adminAuth';
import { useAdminStore } from '@/store/adminStore';
import toast from 'react-hot-toast';

interface AdminHeaderProps {
  onOpenCommandMenu: () => void;
  onOpenMobileMenu: () => void;
}

const MODULE_TITLES: Record<string, { title: string; section: string }> = {
  '/admin': { title: 'Overview', section: 'Workspace' },
  '/admin/analytics': { title: 'Analytics', section: 'Overview' },
  '/admin/products': { title: 'Products', section: 'Catalog & inventory' },
  '/admin/collections': { title: 'Collections', section: 'Catalog & inventory' },
  '/admin/inventory': { title: 'Inventory', section: 'Catalog & inventory' },
  '/admin/orders': { title: 'Orders', section: 'Sales & customers' },
  '/admin/customers': { title: 'Customers', section: 'Sales & customers' },
  '/admin/coupons': { title: 'Coupons', section: 'Marketing' },
  '/admin/campaigns': { title: 'Campaigns', section: 'Marketing' },
  '/admin/reviews': { title: 'Reviews', section: 'Marketing' },
  '/admin/cms': { title: 'Site CMS', section: 'Operations & settings' },
  '/admin/shipping': { title: 'Shipping', section: 'Operations & settings' },
  '/admin/staff': { title: 'Staff & RBAC', section: 'Operations & settings' },
  '/admin/audit-logs': { title: 'Audit logs', section: 'Operations & settings' },
  '/admin/settings': { title: 'Settings', section: 'Operations & settings' },
};

const ALL_ROLES: { role: AdminRole; label: string; desc: string }[] = [
  { role: 'SUPER_ADMIN', label: 'Super Admin', desc: 'Unrestricted full administrative access' },
  { role: 'STORE_ADMIN', label: 'Store Admin', desc: 'Store operations except staff & critical settings' },
  { role: 'ORDER_MANAGER', label: 'Order Manager', desc: 'Fulfillment, couriers, and refunds' },
  { role: 'PRODUCT_MANAGER', label: 'Product Manager', desc: 'Products, collections & inventory adjustment' },
  { role: 'CONTENT_MANAGER', label: 'Content Manager', desc: 'CMS, campaigns, and review moderation' },
  { role: 'SUPPORT_AGENT', label: 'Support Agent', desc: 'Read-only access with customer PII masking' },
];

const READ_ALERTS_STORAGE_KEY = 'rangaroo_admin_read_alerts';

interface AlertStateStorage {
  read: string[];
  dismissed: string[];
}

interface SystemAlert {
  id: string;
  title: string;
  description: string;
  href: string;
  tone: 'danger' | 'warning' | 'success';
}

const EMPTY_ALERT_STATE: AlertStateStorage = { read: [], dismissed: [] };
let cachedRawAlerts: string | null = null;
let cachedParsedAlerts: AlertStateStorage = EMPTY_ALERT_STATE;
const alertListeners = new Set<() => void>();

function getAlertSnapshot(): AlertStateStorage {
  if (typeof window === 'undefined') {
    return EMPTY_ALERT_STATE;
  }
  try {
    const raw = window.localStorage.getItem(READ_ALERTS_STORAGE_KEY);
    if (raw === cachedRawAlerts) {
      return cachedParsedAlerts;
    }
    cachedRawAlerts = raw;
    if (!raw) {
      cachedParsedAlerts = EMPTY_ALERT_STATE;
      return cachedParsedAlerts;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedParsedAlerts = {
        read: parsed.filter((id): id is string => typeof id === 'string'),
        dismissed: [],
      };
      return cachedParsedAlerts;
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Partial<AlertStateStorage>;
      cachedParsedAlerts = {
        read: Array.isArray(obj.read) ? obj.read.filter((id): id is string => typeof id === 'string') : [],
        dismissed: Array.isArray(obj.dismissed) ? obj.dismissed.filter((id): id is string => typeof id === 'string') : [],
      };
      return cachedParsedAlerts;
    }
  } catch {
    // Ignore malformed localStorage payload
  }
  cachedParsedAlerts = EMPTY_ALERT_STATE;
  return cachedParsedAlerts;
}

function getServerAlertSnapshot(): AlertStateStorage {
  return EMPTY_ALERT_STATE;
}

function subscribeAlertState(listener: () => void): () => void {
  alertListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      alertListeners.delete(listener);
    };
  }
  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === READ_ALERTS_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    alertListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function saveAlertState(state: AlertStateStorage): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.stringify(state);
    window.localStorage.setItem(READ_ALERTS_STORAGE_KEY, raw);
    cachedRawAlerts = raw;
    cachedParsedAlerts = state;
  } catch {
    cachedParsedAlerts = state;
  }
  alertListeners.forEach((listener) => listener());
}

export default function AdminHeader({ onOpenCommandMenu, onOpenMobileMenu }: AdminHeaderProps) {
  const pathname = usePathname();
  const { user, effectiveRole, setRoleOverride, signOut } = useAdminSession();
  const currentRole = effectiveRole();
  const products = useAdminStore((state) => state.products);
  const orders = useAdminStore((state) => state.orders);

  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const alertState = useSyncExternalStore(
    subscribeAlertState,
    getAlertSnapshot,
    getServerAlertSnapshot
  );

  const closeAllMenus = useCallback(() => {
    setIsRoleDropdownOpen(false);
    setIsNotifOpen(false);
    setIsUserMenuOpen(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAllMenus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeAllMenus]);

  const systemAlerts = useMemo<SystemAlert[]>(() => {
    const safeProducts = Array.isArray(products) ? products : [];
    const safeOrders = Array.isArray(orders) ? orders : [];

    const lowStockProducts = safeProducts
      .filter((p) => (p.stockQuantity ?? 0) < 10)
      .sort((a, b) => (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0));

    const pendingOrders = safeOrders.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed'
    );

    const list: SystemAlert[] = [];

    if (lowStockProducts.length > 0) {
      const topLow = lowStockProducts[0];
      const topQty = topLow.stockQuantity ?? 0;
      const otherCount = lowStockProducts.length - 1;
      list.push({
        id: 'low-stock',
        title: 'Low stock alert',
        description:
          otherCount === 0
            ? `${topLow.name} has ${topQty} ${topQty === 1 ? 'unit' : 'units'} remaining`
            : `${topLow.name} (${topQty} left) and ${otherCount} more below 10 units`,
        href: '/admin/inventory',
        tone: 'danger',
      });
    }

    if (pendingOrders.length > 0) {
      list.push({
        id: 'pending-fulfillment',
        title: 'Pending fulfillment',
        description: `${pendingOrders.length} ${pendingOrders.length === 1 ? 'order' : 'orders'} awaiting courier AWB assignment`,
        href: '/admin/orders',
        tone: 'warning',
      });
    }

    list.push({
      id: 'rbac-active',
      title: 'Database RBAC active',
      description: `Authoritative public.admin_users enforced (${currentRole})`,
      href: '/admin/staff',
      tone: 'success',
    });

    return list;
  }, [products, orders, currentRole]);

  const visibleAlerts = useMemo(
    () => systemAlerts.filter((alert) => !alertState.dismissed.includes(alert.id)),
    [systemAlerts, alertState.dismissed]
  );

  const unreadCount = useMemo(
    () => visibleAlerts.filter((alert) => !alertState.read.includes(alert.id)).length,
    [visibleAlerts, alertState.read]
  );

  const updateAlertState = useCallback((updater: (prev: AlertStateStorage) => AlertStateStorage) => {
    const next = updater(getAlertSnapshot());
    saveAlertState(next);
  }, []);

  const markAlertRead = useCallback(
    (alertId: string) => {
      updateAlertState((prev) => {
        if (prev.read.includes(alertId)) return prev;
        return { ...prev, read: [...prev.read, alertId] };
      });
    },
    [updateAlertState]
  );

  const dismissAlert = useCallback(
    (alertId: string) => {
      updateAlertState((prev) => ({
        read: prev.read.includes(alertId) ? prev.read : [...prev.read, alertId],
        dismissed: prev.dismissed.includes(alertId) ? prev.dismissed : [...prev.dismissed, alertId],
      }));
    },
    [updateAlertState]
  );

  const markAllRead = useCallback(() => {
    const visibleIds = visibleAlerts.map((a) => a.id);
    updateAlertState((prev) => ({
      ...prev,
      read: Array.from(new Set([...prev.read, ...visibleIds])),
    }));
  }, [visibleAlerts, updateAlertState]);

  const currentInfo = MODULE_TITLES[pathname] || {
    title: pathname.split('/').pop() || 'Admin',
    section: 'Workspace',
  };

  const handleRoleChange = (newRole: AdminRole) => {
    setRoleOverride(newRole);
    setIsRoleDropdownOpen(false);
    toast.success(`Active role switched to ${newRole}`);
  };

  const toggleRoleDropdown = () => {
    setIsRoleDropdownOpen((prev) => !prev);
    setIsNotifOpen(false);
    setIsUserMenuOpen(false);
  };

  const toggleNotifDropdown = () => {
    setIsNotifOpen((prev) => !prev);
    setIsRoleDropdownOpen(false);
    setIsUserMenuOpen(false);
  };

  const toggleUserMenu = () => {
    setIsUserMenuOpen((prev) => !prev);
    setIsRoleDropdownOpen(false);
    setIsNotifOpen(false);
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#171717]/8 px-4 sm:px-6 flex items-center justify-between font-body select-none">
      {/* Left: Mobile Toggle & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 text-[#525252] hover:text-[#171717] hover:bg-[#F4F4F5] rounded-lg transition-colors duration-150"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-[18px] h-[18px]" strokeWidth={1.5} />
        </button>

        <div className="flex items-center gap-2 text-xs truncate">
          <Link href="/admin" className="text-[#737373] hover:text-[#171717] font-normal transition-colors duration-150 hidden sm:inline">
            Admin
          </Link>
          <span className="text-[#737373]/50 hidden sm:inline">/</span>
          <span className="text-[#737373] hidden md:inline truncate">{currentInfo.section}</span>
          <span className="text-[#737373]/50 hidden md:inline">/</span>
          <span className="font-heading font-medium text-[#171717] text-sm truncate">{currentInfo.title}</span>
        </div>
      </div>

      {/* Right: Search, Role Switcher, Alerts, Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandMenu}
          className="h-9 flex items-center gap-2 px-3 bg-[#F4F4F5] hover:bg-[#E4E4E7]/70 text-[#525252] hover:text-[#171717] rounded-lg text-xs font-normal border border-[#171717]/8 transition-colors duration-150 cursor-pointer"
          title="Open Command Palette (Cmd+K)"
        >
          <Search className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
          <span className="hidden sm:inline">Search modules...</span>
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white border border-[#171717]/12 rounded text-[#737373]">
            ⌘K
          </kbd>
        </button>

        {/* Role Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleRoleDropdown}
            className="h-9 flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium bg-[#FAFAFA] text-[#171717] border border-[#171717]/10 hover:bg-[#F4F4F5] transition-colors duration-150 cursor-pointer"
            title="Click to simulate role permissions"
            aria-expanded={isRoleDropdownOpen}
          >
            <Shield className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
            <span className="font-mono text-[11px] font-medium">{currentRole}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
          </button>

          {isRoleDropdownOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsRoleDropdownOpen(false)} />
              <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#171717]/10 py-1.5 z-50 text-xs">
                <div className="px-3.5 py-2 border-b border-[#171717]/8">
                  <div className="font-heading font-medium text-[#171717] text-sm">RBAC role switcher</div>
                  <div className="text-[#737373] text-[11px] mt-0.5">Preview permission gates & PII masking</div>
                </div>
                <div className="p-1 space-y-0.5">
                  {ALL_ROLES.map((r) => {
                    const isSelected = r.role === currentRole;
                    return (
                      <button
                        type="button"
                        key={r.role}
                        onClick={() => handleRoleChange(r.role)}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors duration-150 cursor-pointer flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#F4F4F5] text-[#171717] font-medium'
                            : 'text-[#525252] hover:bg-[#FAFAFA]'
                        }`}
                      >
                        <div>
                          <div className="font-mono text-[11px] font-medium text-[#171717]">
                            {r.role}
                          </div>
                          <div className="text-[11px] text-[#737373] font-normal mt-0.5">{r.desc}</div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" strokeWidth={1.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* System Alerts */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleNotifDropdown}
            className="relative w-9 h-9 flex items-center justify-center text-[#525252] hover:text-[#171717] hover:bg-[#F4F4F5] rounded-lg transition-colors duration-150 cursor-pointer"
            aria-label="Notifications"
            aria-expanded={isNotifOpen}
          >
            <Bell className="w-4 h-4" strokeWidth={1.5} />
            {unreadCount > 0 && (
              <span
                className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#C85A32]"
                aria-hidden="true"
              />
            )}
          </button>

          {isNotifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsNotifOpen(false)} />
              <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#171717]/10 p-3 z-50 text-xs">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#171717]/8">
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-medium text-[#171717] text-sm">System alerts</span>
                    {unreadCount > 0 && (
                      <span className="text-[11px] font-mono tabular-nums text-[#737373]">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C85A32] hover:text-[#9A3412] transition-colors duration-150 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>

                {visibleAlerts.length === 0 ? (
                  <div className="py-6 px-3 text-center">
                    <CheckCircle2 className="w-5 h-5 text-[#16A34A] mx-auto mb-2" strokeWidth={1.5} />
                    <div className="font-medium text-[#171717]">All caught up</div>
                    <div className="text-[11px] text-[#737373] mt-0.5">
                      No active system alerts right now
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-[#171717]/6 pt-1">
                    {visibleAlerts.map((alert) => {
                      const isRead = alertState.read.includes(alert.id);
                      const iconColor =
                        alert.tone === 'danger'
                          ? 'text-[#DC2626]'
                          : alert.tone === 'warning'
                          ? 'text-[#B45309]'
                          : 'text-[#16A34A]';

                      return (
                        <div
                          key={alert.id}
                          className={`group flex items-start gap-1.5 py-1.5 transition-opacity duration-150 ${
                            isRead ? 'opacity-65 hover:opacity-100' : ''
                          }`}
                        >
                          <Link
                            href={alert.href}
                            onClick={() => {
                              markAlertRead(alert.id);
                              setIsNotifOpen(false);
                            }}
                            className="flex-1 min-w-0 flex items-start gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#F4F4F5] transition-colors duration-150"
                          >
                            <span className={`mt-0.5 shrink-0 ${iconColor}`}>
                              {alert.tone === 'danger' ? (
                                <AlertTriangle className="w-4 h-4" strokeWidth={1.5} />
                              ) : alert.tone === 'warning' ? (
                                <ShoppingCart className="w-4 h-4" strokeWidth={1.5} />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-[#171717] truncate">{alert.title}</span>
                                {!isRead && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#C85A32] shrink-0"
                                    aria-label="Unread alert"
                                  />
                                )}
                              </div>
                              <div className="text-[11px] text-[#525252] leading-snug mt-0.5">
                                {alert.description}
                              </div>
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              dismissAlert(alert.id);
                            }}
                            aria-label={`Dismiss ${alert.title}`}
                            title="Dismiss alert"
                            className="p-1.5 mt-1 text-[#737373] hover:text-[#171717] hover:bg-[#F4F4F5] rounded-md transition-colors duration-150 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleUserMenu}
            className="h-9 flex items-center gap-1.5 px-1.5 rounded-lg hover:bg-[#F4F4F5] transition-colors duration-150 cursor-pointer"
            aria-label="User Menu"
            aria-expanded={isUserMenuOpen}
          >
            <div className="w-7 h-7 rounded-md bg-[#171717] flex items-center justify-center text-white font-medium text-xs">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#737373] hidden sm:inline" strokeWidth={1.5} />
          </button>

          {isUserMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-white rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#171717]/10 py-1.5 z-50 text-xs">
                <div className="px-3.5 py-2 border-b border-[#171717]/8">
                  <div className="font-medium text-[#171717] truncate">{user?.fullName || 'Super Admin'}</div>
                  <div className="text-[#737373] text-[11px] truncate font-mono">{user?.email || 'admin@rangaroo.store'}</div>
                </div>
                <div className="p-1">
                  <Link
                    href="/admin/staff"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F4F4F5] transition-colors duration-150"
                  >
                    <UserCheck className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                    <span>Staff & role access</span>
                  </Link>
                  <Link
                    href="/admin/audit-logs"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F4F4F5] transition-colors duration-150"
                  >
                    <Sliders className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                    <span>Audit trail</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      signOut();
                      toast.success('Admin session locked');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] transition-colors duration-150 cursor-pointer text-left"
                  >
                    <Lock className="w-4 h-4" strokeWidth={1.5} />
                    <span>Lock & Sign Out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
