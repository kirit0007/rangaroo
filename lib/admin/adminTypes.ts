import type { AdminRole } from './adminAuth';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Campaign {
  id: string;
  name: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  startDate: string;
  endDate: string;
  bannerUrl: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
  isActive: boolean;
  productIds: string[];
  clicksCount: number;
  conversionsCount: number;
  totalRevenueGenerated: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  city?: string;
  state?: string;
  segment: 'VIP' | 'Regular' | 'New' | 'Guest';
  isPiiMasked?: boolean;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  previousReserved: number;
  newReserved: number;
  movementType: string;
  referenceId?: string;
  notes?: string;
  actorEmail?: string;
  createdAt: string;
}

export interface ShippingRule {
  id: string;
  name: string;
  minOrderAmount: number;
  maxOrderAmount?: number;
  rate: number;
  isFree: boolean;
  estimatedDays: string;
  isActive?: boolean;
}

export interface CourierConfig {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  trackingUrlTemplate: string;
  apiConnected: boolean;
  serviceablePincodesCount: number;
}
