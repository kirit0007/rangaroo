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
  '/admin': { title: 'Overview Dashboard', section: 'Overview' },
  '/admin/analytics': { title: 'Analytics & Reporting', section: 'Overview' },
  '/admin/products': { title: 'Products Catalog', section: 'Catalog & Inventory' },
  '/admin/collections': { title: 'Collections & Themes', section: 'Catalog & Inventory' },
  '/admin/inventory': { title: 'Inventory & Stock Holds', section: 'Catalog & Inventory' },
  '/admin/orders': { title: 'Orders & Fulfillment', section: 'Sales & Customers' },
  '/admin/customers': { title: 'Customers CRM', section: 'Sales & Customers' },
  '/admin/coupons': { title: 'Coupons & Discounts', section: 'Marketing' },
  '/admin/campaigns': { title: 'Promotional Campaigns', section: 'Marketing' },
  '/admin/reviews': { title: 'Customer Reviews', section: 'Marketing' },
  '/admin/cms': { title: 'Site CMS & Announcements', section: 'Operations & Settings' },
  '/admin/shipping': { title: 'Shipping & Delivery', section: 'Operations & Settings' },
  '/admin/staff': { title: 'Staff Directory & RBAC', section: 'Operations & Settings' },
  '/admin/audit-logs': { title: 'Security Audit Logs', section: 'Operations & Settings' },
  '/admin/settings': { title: 'Store Settings', section: 'Operations & Settings' },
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
        title: 'Low Stock Alert',
        description:
          otherCount === 0
            ? `${topLow.name} has only ${topQty} ${topQty === 1 ? 'unit' : 'units'} remaining.`
            : `${topLow.name} (${topQty} left) and ${otherCount} more ${otherCount === 1 ? 'item' : 'items'} below 10 units.`,
        href: '/admin/inventory',
        tone: 'danger',
      });
    }

    if (pendingOrders.length > 0) {
      list.push({
        id: 'pending-fulfillment',
        title: 'Pending Fulfillment',
        description: `${pendingOrders.length} ${pendingOrders.length === 1 ? 'order' : 'orders'} awaiting courier AWB assignment.`,
        href: '/admin/orders',
        tone: 'warning',
      });
    }

    list.push({
      id: 'rbac-active',
      title: 'Database RBAC Active',
      description: `Authoritative public.admin_users enforced (${currentRole}).`,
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

  // Current page breadcrumb mapping
  const currentInfo = MODULE_TITLES[pathname] || {
    title: pathname.split('/').pop()?.toUpperCase() || 'Admin',
    section: 'Admin Portal',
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
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 flex items-center justify-between font-body select-none">
      {/* Left: Mobile Menu Toggle & Dynamic Breadcrumb */}
      <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition-colors"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2 text-xs truncate">
          <Link href="/admin" className="text-stone-400 hover:text-[#C85A32] font-medium transition-colors hidden sm:inline">
            Admin
          </Link>
          <span className="text-stone-300 hidden sm:inline">/</span>
          <span className="text-stone-400 hidden md:inline truncate">{currentInfo.section}</span>
          <span className="text-stone-300 hidden md:inline">/</span>
          <span className="font-outfit font-bold text-stone-900 text-sm truncate">{currentInfo.title}</span>
        </div>
      </div>

      {/* Center/Right: Cmd+K Search Trigger, Role Badge, Notifications & Profile */}
      <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
        {/* Global Search / Command Menu Trigger */}
        <button
          type="button"
          onClick={onOpenCommandMenu}
          className="flex items-center space-x-2 px-3 py-1.5 bg-[#FAF5EE] hover:bg-[#F5EFE6] text-stone-600 hover:text-stone-900 rounded-xl text-xs font-medium border border-stone-200/70 transition-all cursor-pointer shadow-2xs"
          title="Open Command Palette (Cmd+K)"
        >
          <Search className="w-3.5 h-3.5 text-[#C85A32]" />
          <span className="hidden sm:inline">Search modules...</span>
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white border border-stone-300 rounded text-stone-500 shadow-2xs">
            ⌘K
          </kbd>
        </button>

        {/* Role Badge & Switcher Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleRoleDropdown}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FFF9F2] text-[#C85A32] border border-[#C85A32]/20 hover:bg-[#FAF5EE] transition-all cursor-pointer"
            title="Click to simulate role permissions"
            aria-expanded={isRoleDropdownOpen}
          >
            <Shield className="w-3.5 h-3.5 text-[#C85A32]" />
            <span className="font-mono text-[11px] sm:text-xs font-bold">{currentRole}</span>
            <ChevronDown className="w-3 h-3 text-[#C85A32]" />
          </button>

          {isRoleDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsRoleDropdownOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50 text-xs font-body animate-in fade-in-0 zoom-in-95 duration-100">
                <div className="px-3.5 py-2 border-b border-stone-100">
                  <div className="font-outfit font-bold text-stone-900 text-sm">RBAC Role Switcher</div>
                  <div className="text-stone-500 text-[11px]">Select a role to verify permission gates & PII masking.</div>
                </div>
                <div className="p-1 space-y-0.5">
                  {ALL_ROLES.map((r) => {
                    const isSelected = r.role === currentRole;
                    return (
                      <button
                        type="button"
                        key={r.role}
                        onClick={() => handleRoleChange(r.role)}
                        className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-start justify-between ${
                          isSelected
                            ? 'bg-[#FFF9F2] text-[#C85A32] font-semibold border border-[#C85A32]/20'
                            : 'text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                            {r.role}
                            {isSelected && <span className="text-[10px] text-[#C85A32] font-sans font-normal">(Active)</span>}
                          </div>
                          <div className="text-[10px] text-stone-500 font-normal">{r.desc}</div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Quick Notifications Center */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleNotifDropdown}
            className="relative p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Notifications"
            aria-expanded={isNotifOpen}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C85A32] ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </button>

          {isNotifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsNotifOpen(false)} />
              <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-stone-200 p-3 z-50 text-xs font-body animate-in fade-in-0 zoom-in-95 duration-100">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <span className="font-outfit font-bold text-stone-900 text-sm">System Alerts</span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full">
                        {unreadCount} New
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C85A32] hover:text-[#B84B24] transition-colors cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>

                {visibleAlerts.length === 0 ? (
                  <div className="py-6 px-3 text-center">
                    <div className="mx-auto w-9 h-9 rounded-full bg-green-50 text-green-600 flex items-center justify-center mb-2">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="font-semibold text-stone-800">All caught up!</div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      No active system alerts right now.
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 pt-1">
                    {visibleAlerts.map((alert) => {
                      const isRead = alertState.read.includes(alert.id);
                      const iconBoxClass =
                        alert.tone === 'danger'
                          ? 'bg-red-50 text-red-600'
                          : alert.tone === 'warning'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-green-50 text-green-600';

                      return (
                        <div
                          key={alert.id}
                          className={`group flex items-start gap-1.5 py-1.5 rounded-xl transition-colors ${
                            isRead ? 'opacity-70 hover:opacity-100' : 'bg-[#FFFDF9]'
                          }`}
                        >
                          <Link
                            href={alert.href}
                            onClick={() => {
                              markAlertRead(alert.id);
                              setIsNotifOpen(false);
                            }}
                            className="flex-1 min-w-0 flex items-start space-x-2.5 px-1.5 py-1 rounded-lg hover:bg-stone-50 transition-colors"
                          >
                            <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${iconBoxClass}`}>
                              {alert.tone === 'danger' ? (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              ) : alert.tone === 'warning' ? (
                                <ShoppingCart className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-stone-800 truncate">{alert.title}</span>
                                {!isRead && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#C85A32] shrink-0"
                                    aria-label="Unread alert"
                                  />
                                )}
                              </div>
                              <div className="text-[11px] text-stone-500 leading-snug">{alert.description}</div>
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
                            className="p-1 mt-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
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

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={toggleUserMenu}
            className="flex items-center space-x-2 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
            aria-label="User Menu"
            aria-expanded={isUserMenuOpen}
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#C85A32] to-[#E67E22] flex items-center justify-center text-white font-bold text-xs shadow-xs">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-stone-500 hidden sm:inline" />
          </button>

          {isUserMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-stone-200 py-1.5 z-50 text-xs font-body animate-in fade-in-0 zoom-in-95 duration-100">
                <div className="px-3.5 py-2 border-b border-stone-100">
                  <div className="font-semibold text-stone-900 truncate">{user?.fullName || 'Super Admin'}</div>
                  <div className="text-stone-400 text-[11px] truncate">{user?.email || 'admin@rangaroo.store'}</div>
                </div>
                <div className="p-1">
                  <Link
                    href="/admin/staff"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center space-x-2 px-3 py-2 rounded-xl text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-stone-500" />
                    <span>Staff & Role Access</span>
                  </Link>
                  <Link
                    href="/admin/audit-logs"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center space-x-2 px-3 py-2 rounded-xl text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    <Sliders className="w-3.5 h-3.5 text-stone-500" />
                    <span>My Audit Trail</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      signOut();
                      toast.success('Admin session locked');
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                  >
                    <Lock className="w-3.5 h-3.5" />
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
