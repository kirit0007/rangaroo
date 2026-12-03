'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BarChart3,
  Package,
  FolderKanban,
  Boxes,
  ShoppingCart,
  Users,
  Tag,
  Megaphone,
  Star,
  LayoutTemplate,
  Truck,
  ShieldCheck,
  History,
  Settings,
  Lock,
  ExternalLink,
  X,
} from 'lucide-react';
import { useAdminSession } from '@/lib/admin/useAdminSession';
import toast from 'react-hot-toast';

interface NavItem {
  name: string;
  href: string;
  icon: any;
  requiredPermission?: string;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

interface AdminSidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function AdminSidebar({ isMobileOpen = false, onMobileClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const { user, effectiveRole, hasPermission, signOut } = useAdminSession();
  const currentRole = effectiveRole();

  const navigationGroups: NavGroup[] = [
    {
      group: 'Overview',
      items: [
        { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
        { name: 'Analytics', href: '/admin/analytics', icon: BarChart3, requiredPermission: 'orders.read' },
      ],
    },
    {
      group: 'Catalog & inventory',
      items: [
        { name: 'Products', href: '/admin/products', icon: Package, requiredPermission: 'products.read' },
        { name: 'Collections', href: '/admin/collections', icon: FolderKanban, requiredPermission: 'collections.manage' },
        { name: 'Inventory', href: '/admin/inventory', icon: Boxes, requiredPermission: 'inventory.read' },
      ],
    },
    {
      group: 'Sales & customers',
      items: [
        { name: 'Orders', href: '/admin/orders', icon: ShoppingCart, requiredPermission: 'orders.read' },
        { name: 'Customers', href: '/admin/customers', icon: Users, requiredPermission: 'customers.read' },
      ],
    },
    {
      group: 'Marketing',
      items: [
        { name: 'Coupons', href: '/admin/coupons', icon: Tag, requiredPermission: 'coupons.manage' },
        { name: 'Campaigns', href: '/admin/campaigns', icon: Megaphone, requiredPermission: 'campaigns.manage' },
        { name: 'Reviews', href: '/admin/reviews', icon: Star, requiredPermission: 'reviews.read' },
      ],
    },
    {
      group: 'Operations & settings',
      items: [
        { name: 'Site CMS', href: '/admin/cms', icon: LayoutTemplate, requiredPermission: 'cms.manage' },
        { name: 'Shipping', href: '/admin/shipping', icon: Truck, requiredPermission: 'shipping.manage' },
        { name: 'Staff & RBAC', href: '/admin/staff', icon: ShieldCheck, requiredPermission: 'staff.manage' },
        { name: 'Audit logs', href: '/admin/audit-logs', icon: History, requiredPermission: 'audit.read' },
        { name: 'Settings', href: '/admin/settings', icon: Settings, requiredPermission: 'settings.manage' },
      ],
    },
  ];

  const handleLinkClick = () => {
    if (onMobileClose) {
      onMobileClose();
    }
  };

  const sidebarContent = (
    <aside
      suppressHydrationWarning
      className="w-64 bg-[#0F0F10] text-[#EDEDED] h-full flex flex-col shrink-0 select-none border-r border-white/[0.08]"
    >
      {/* Brand Row — 64px aligned with AdminHeader */}
      <div className="h-16 px-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <Link href="/admin" onClick={handleLinkClick} className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[#C85A32] flex items-center justify-center text-white font-heading font-semibold text-sm shrink-0">
            R
          </div>
          <div className="min-w-0">
            <div className="font-heading font-medium text-[#EDEDED] text-[15px] leading-none flex items-center gap-2">
              <span>Rangaroo</span>
              <span className="text-[11px] font-mono text-[#85858B] font-normal">Admin</span>
            </div>
          </div>
        </Link>
        {onMobileClose && (
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close navigation"
            className="md:hidden p-1.5 text-[#85858B] hover:text-[#EDEDED] rounded-md hover:bg-white/[0.06] transition-colors duration-150"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Navigation Groups — 24px above group label, 8px below, 36px rows with 2px gap */}
      <nav suppressHydrationWarning className="flex-1 overflow-y-auto px-3 py-4 text-sm font-body">
        {navigationGroups.map((group, groupIdx) => (
          <div key={group.group} className={groupIdx === 0 ? '' : 'mt-6'}>
            <div className="px-2.5 mb-2 text-xs font-normal text-[#85858B]">
              {group.group}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href);

                const isPermitted = !item.requiredPermission || hasPermission(item.requiredPermission as any);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={handleLinkClick}
                    suppressHydrationWarning
                    className={`relative h-9 flex items-center justify-between px-2.5 rounded-lg text-[13px] transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#232325] text-[#EDEDED] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : isPermitted
                        ? 'text-[#A1A1A6] hover:bg-white/[0.05] hover:text-[#EDEDED] font-normal'
                        : 'text-[#85858B]/60 hover:bg-white/[0.02] cursor-not-allowed'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-[#C85A32]"
                      />
                    )}
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="w-4 h-4 flex items-center justify-center shrink-0">
                        <Icon
                          className={`w-4 h-4 ${
                            isActive
                              ? 'text-[#EDEDED]'
                              : isPermitted
                              ? 'text-[#85858B]'
                              : 'text-[#85858B]/50'
                          }`}
                          strokeWidth={1.5}
                        />
                      </span>
                      <span className="truncate">{item.name}</span>
                    </div>
                    {!isPermitted && (
                      <Lock className="w-3.5 h-3.5 text-[#85858B]/70 shrink-0 ml-2" strokeWidth={1.5} />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Session Controls */}
      <div className="p-3 border-t border-white/[0.08] space-y-2 bg-[#0F0F10]">
        <Link
          href="/"
          target="_blank"
          className="h-9 flex items-center justify-between px-2.5 rounded-lg text-[13px] text-[#A1A1A6] hover:text-[#EDEDED] hover:bg-white/[0.05] transition-colors duration-150"
        >
          <span className="flex items-center gap-2.5">
            <ExternalLink className="w-4 h-4 text-[#85858B]" strokeWidth={1.5} />
            <span>View storefront</span>
          </span>
        </Link>

        <div className="p-2.5 rounded-lg bg-[#19191B] border border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#EDEDED] truncate">
              {user?.fullName || 'Super Admin'}
            </div>
            <div className="text-[11px] font-mono text-[#85858B] truncate mt-0.5">
              {currentRole}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut();
              toast.success('Admin session locked');
            }}
            title="Lock & Sign Out"
            className="p-1.5 text-[#85858B] hover:text-[#E5484D] hover:bg-white/[0.06] rounded-md transition-colors duration-150 cursor-pointer shrink-0"
          >
            <Lock className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:block h-screen sticky top-0 shrink-0 z-30">
        {sidebarContent}
      </div>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onMobileClose}
          />
          <div className="relative flex-1 max-w-xs w-full bg-[#0F0F10] h-full shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
