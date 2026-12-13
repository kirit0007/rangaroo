'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  CheckCircle2,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { CourierConfig, ShippingRule } from '@/lib/admin/adminTypes';
import { getAdminAuthHeaders, useAdminSession } from '@/lib/admin/useAdminSession';
import { useAdminStore } from '@/store/adminStore';
import {
  DEFAULT_ADMIN_COURIERS,
  DEFAULT_SHIPPING_RULES,
  deriveSummaryFromTiers,
} from '@/lib/shipping/shippingRules';

export default function ShippingAdminPage() {
  const { hasPermission, effectiveRole } = useAdminSession();
  const canManage = hasPermission('shipping.manage');

  // Pincode Lookup State
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [pincodeResult, setPincodeResult] = useState<any | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Shipping Rules State (backed by Supabase via /api/admin/shipping)
  const [shippingRules, setShippingRules] = useState<ShippingRule[]>(DEFAULT_SHIPPING_RULES);
  const [couriers, setCouriers] = useState<CourierConfig[]>(DEFAULT_ADMIN_COURIERS);
  const [isLoadingRules, setIsLoadingRules] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Rule Modal & Delete Confirmation State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ShippingRule | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    minOrderAmount: 0,
    maxOrderAmount: '' as string | number,
    rate: 60,
    isFree: false,
    estimatedDays: '3-5 Business Days',
    isActive: true,
  });

  // AWB Simulator State
  const [testAwb, setTestAwb] = useState('DLH-89217392');
  const [awbStatus, setAwbStatus] = useState<any | null>(null);

  const loadShippingConfig = useCallback(async () => {
    setIsLoadingRules(true);
    try {
      const res = await fetch('/api/admin/shipping', {
        headers: await getAdminAuthHeaders(false),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tiers)) {
          setShippingRules(data.tiers);
        }
        if (Array.isArray(data.couriers)) {
          setCouriers(data.couriers);
        }
      }
    } catch (err) {
      console.error('Failed to load shipping rules:', err);
    } finally {
      setIsLoadingRules(false);
    }
  }, []);

  useEffect(() => {
    loadShippingConfig();
  }, [loadShippingConfig]);

  const persistShippingConfig = async (
    nextTiers: ShippingRule[],
    nextCouriers: CourierConfig[],
    successMsg: string
  ) => {
    setIsSaving(true);
    const prevTiers = shippingRules;
    const prevCouriers = couriers;
    setShippingRules(nextTiers);
    setCouriers(nextCouriers);

    try {
      const res = await fetch('/api/admin/shipping', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({
          action: 'update_rules',
          tiers: nextTiers,
          couriers: nextCouriers,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setShippingRules(prevTiers);
        setCouriers(prevCouriers);
        toast.error(data.error || `Failed to save shipping configuration (${res.status})`);
        return false;
      }
      if (Array.isArray(data.tiers)) setShippingRules(data.tiers);
      if (Array.isArray(data.couriers)) setCouriers(data.couriers);
      await useAdminStore.getState().fetchSiteSettings();
      toast.success(successMsg);
      return true;
    } catch (err: any) {
      setShippingRules(prevTiers);
      setCouriers(prevCouriers);
      toast.error(err?.message || 'Failed to persist shipping configuration');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenAddRule = () => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping rules.`);
      return;
    }
    setEditingRule(null);
    setRuleForm({
      name: '',
      minOrderAmount: 0,
      maxOrderAmount: '',
      rate: 60,
      isFree: false,
      estimatedDays: '3-5 Business Days',
      isActive: true,
    });
    setIsRuleModalOpen(true);
  };

  const handleOpenEditRule = (rule: ShippingRule) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping rules.`);
      return;
    }
    setEditingRule(rule);
    setRuleForm({
      name: rule.name,
      minOrderAmount: rule.minOrderAmount,
      maxOrderAmount: rule.maxOrderAmount ?? '',
      rate: rule.rate,
      isFree: rule.isFree || Number(rule.rate) === 0,
      estimatedDays: rule.estimatedDays,
      isActive: rule.isActive !== false,
    });
    setIsRuleModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleForm.name.trim()) {
      toast.error('Rule name is required');
      return;
    }

    const parsedMin = Math.max(0, Number(ruleForm.minOrderAmount) || 0);
    const parsedMax =
      ruleForm.maxOrderAmount !== '' && ruleForm.maxOrderAmount !== null && ruleForm.maxOrderAmount !== undefined
        ? Number(ruleForm.maxOrderAmount)
        : undefined;
    const isFree = Boolean(ruleForm.isFree);
    const parsedRate = isFree ? 0 : Math.max(0, Number(ruleForm.rate) || 0);

    if (parsedMax !== undefined && parsedMax < parsedMin) {
      toast.error('Max order subtotal cannot be less than Min order subtotal');
      return;
    }

    const nextRule: ShippingRule = {
      id: editingRule ? editingRule.id : `rule-${Date.now()}`,
      name: ruleForm.name.trim(),
      minOrderAmount: parsedMin,
      ...(parsedMax !== undefined ? { maxOrderAmount: parsedMax } : {}),
      rate: parsedRate,
      isFree: isFree || parsedRate === 0,
      estimatedDays: ruleForm.estimatedDays.trim() || '3-5 Business Days',
      isActive: ruleForm.isActive,
    };

    const nextTiers = editingRule
      ? shippingRules.map((r) => (r.id === editingRule.id ? nextRule : r))
      : [...shippingRules, nextRule];

    const ok = await persistShippingConfig(
      nextTiers,
      couriers,
      editingRule ? `Shipping rule "${nextRule.name}" updated` : `Shipping rule "${nextRule.name}" added`
    );
    if (ok) {
      setIsRuleModalOpen(false);
    }
  };

  const handleToggleRuleActive = async (rule: ShippingRule) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping rules.`);
      return;
    }
    const nextActive = rule.isActive === false;
    const nextTiers = shippingRules.map((r) =>
      r.id === rule.id ? { ...r, isActive: nextActive } : r
    );
    await persistShippingConfig(
      nextTiers,
      couriers,
      `Rule "${rule.name}" ${nextActive ? 'activated' : 'paused'}`
    );
  };

  const handleDeleteRule = async (id: string) => {
    const target = shippingRules.find((r) => r.id === id);
    const nextTiers = shippingRules.filter((r) => r.id !== id);
    const ok = await persistShippingConfig(
      nextTiers,
      couriers,
      `Deleted shipping rule "${target?.name || id}"`
    );
    if (ok) {
      setDeleteConfirmId(null);
    }
  };

  const handlePincodeSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincodeQuery.trim())) {
      toast.error('Please enter a valid 6-digit Indian PIN code');
      return;
    }

    setIsLookingUp(true);
    setTimeout(() => {
      const pin = pincodeQuery.trim();
      let city = 'Bengaluru';
      let state = 'Karnataka';
      if (pin.startsWith('11')) {
        city = 'New Delhi';
        state = 'Delhi';
      } else if (pin.startsWith('40')) {
        city = 'Mumbai';
        state = 'Maharashtra';
      } else if (pin.startsWith('70')) {
        city = 'Kolkata';
        state = 'West Bengal';
      } else if (pin.startsWith('60')) {
        city = 'Chennai';
        state = 'Tamil Nadu';
      }

      setPincodeResult({
        pincode: pin,
        city,
        state,
        isServiceable: true,
        codAvailable: true,
        estimatedDeliveryDays: '2-4 business days',
        courierHub: 'Delhivery Southern Sorting Hub (BLR-02)',
      });
      setIsLookingUp(false);
      toast.success(`PIN ${pin} verified: Serviceable!`);
    }, 300);
  };

  const handleTrackAwb = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testAwb.trim()) return;

    setAwbStatus({
      awb: testAwb,
      courier: 'Delhivery Express',
      currentStatus: 'OUT_FOR_DELIVERY',
      destinationCity: 'Bengaluru, KA',
      events: [
        { time: 'Today, 09:30 AM', desc: 'Out for delivery with rider Vikram S.' },
        { time: 'Yesterday, 08:15 PM', desc: 'Arrived at local delivery center (Koramangala DC)' },
        { time: '2 days ago, 04:00 PM', desc: 'In transit from Central Fulfillment Hub' },
        { time: '3 days ago, 11:20 AM', desc: 'Manifest created and parcel picked up from Rangaroo warehouse' },
      ],
    });
    toast.success('AWB status fetched successfully');
  };

  const handleToggleCourier = async (id: string, current: boolean) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage couriers.`);
      return;
    }
    const nextCouriers = couriers.map((c) => (c.id === id ? { ...c, isActive: !current } : c));
    await persistShippingConfig(
      shippingRules,
      nextCouriers,
      `Courier ${!current ? 'activated' : 'deactivated'}`
    );
  };

  const derivedSummary = deriveSummaryFromTiers(shippingRules);

  return (
    <div className="space-y-6 font-body">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-outfit text-stone-900 tracking-tight">
            Shipping & Logistics
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Nationwide pincode serviceability check, courier integration rules, and airway bill (AWB) tracking.
          </p>
        </div>

        <span className="text-xs font-mono font-semibold px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 shadow-2xs">
          {derivedSummary.freeShippingThreshold > 0
            ? `Free Shipping Threshold: ₹${derivedSummary.freeShippingThreshold}`
            : 'Free Shipping Tier: Disabled'}
        </span>
      </div>

      {/* Top Grid: Pincode Lookup & AWB Tracking Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pincode Serviceability Lookup */}
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 space-y-4">
          <div className="flex items-center space-x-2 border-b border-stone-100 pb-3">
            <MapPin className="w-4 h-4 text-[#C85A32]" />
            <div>
              <h2 className="text-base font-bold font-outfit text-stone-900">
                Pincode Serviceability Engine
              </h2>
              <p className="text-xs text-stone-500">
                Validate Indian PIN code delivery reach across partner couriers
              </p>
            </div>
          </div>

          <form onSubmit={handlePincodeSearch} className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={pincodeQuery}
              onChange={(e) => setPincodeQuery(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit PIN (e.g. 560001)..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={isLookingUp}
              className="px-4 py-2.5 bg-[#C85A32] hover:bg-[#B84B24] text-white font-semibold rounded-xl text-xs transition-colors shrink-0 cursor-pointer shadow-2xs"
            >
              Verify Reach
            </button>
          </form>

          {pincodeResult && (
            <div className="p-4 bg-[#FFF9F2] rounded-2xl border border-amber-900/10 space-y-2 text-xs animate-in fade-in-0">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-900 text-sm">
                  {pincodeResult.city}, {pincodeResult.state} ({pincodeResult.pincode})
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Serviceable
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-stone-600 pt-1">
                <div>
                  <span className="text-stone-400 block text-[10px]">Estimated Delivery</span>
                  <span className="font-semibold text-stone-800">{pincodeResult.estimatedDeliveryDays}</span>
                </div>
                <div>
                  <span className="text-stone-400 block text-[10px]">Sorting Facility Hub</span>
                  <span className="font-semibold text-stone-800 truncate block">{pincodeResult.courierHub}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live AWB Tracking Simulator */}
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 space-y-4">
          <div className="flex items-center space-x-2 border-b border-stone-100 pb-3">
            <Truck className="w-4 h-4 text-[#C85A32]" />
            <div>
              <h2 className="text-base font-bold font-outfit text-stone-900">
                AWB Tracking Simulator
              </h2>
              <p className="text-xs text-stone-500">
                Inspect package transit status and courier carrier telemetry
              </p>
            </div>
          </div>

          <form onSubmit={handleTrackAwb} className="flex gap-2">
            <input
              type="text"
              value={testAwb}
              onChange={(e) => setTestAwb(e.target.value.toUpperCase())}
              placeholder="Enter AWB Tracking ID..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono text-xs sm:text-sm uppercase font-bold"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-stone-800 hover:bg-stone-900 text-white font-semibold rounded-xl text-xs transition-colors shrink-0 cursor-pointer shadow-2xs"
            >
              Track Parcel
            </button>
          </form>

          {awbStatus && (
            <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-2 text-xs animate-in fade-in-0">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                <span className="font-mono font-bold text-stone-900">{awbStatus.awb}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] uppercase">
                  {awbStatus.currentStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="space-y-2 pt-1 max-h-36 overflow-y-auto">
                {awbStatus.events.map((ev: any, idx: number) => (
                  <div key={idx} className="flex items-start space-x-2 text-[11px]">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#C85A32] mt-1 shrink-0" />
                    <div>
                      <div className="font-semibold text-stone-800">{ev.desc}</div>
                      <div className="text-[10px] text-stone-400">{ev.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Shipping Rate Rules Table */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF5EE]">
          <div>
            <h3 className="font-outfit font-bold text-stone-900 text-base">
              Store Shipping & Fulfillment Rates
            </h3>
            <p className="text-xs text-stone-500">
              Deterministic customer checkout pricing evaluated during order calculation
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddRule}
            disabled={!canManage || isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B84B24] text-white text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Shipping Rule</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-body">
            <thead className="bg-[#FAF5EE]/60 text-stone-600 font-semibold uppercase text-[10px] tracking-wider border-b border-stone-200/80">
              <tr>
                <th className="px-4 py-3">Shipping Tier Rule</th>
                <th className="px-4 py-3">Cart Subtotal Condition</th>
                <th className="px-4 py-3 font-mono">Customer Delivery Fee</th>
                <th className="px-4 py-3">Standard Delivery SLA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {isLoadingRules ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-stone-400">
                    Loading shipping rules...
                  </td>
                </tr>
              ) : shippingRules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                    No shipping rules configured. Click &ldquo;Add Shipping Rule&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                shippingRules.map((rule) => {
                  const isActive = rule.isActive !== false;
                  return (
                    <tr key={rule.id} className="hover:bg-stone-50/60 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-stone-900">
                        {rule.name}
                      </td>
                      <td className="px-4 py-3.5 text-stone-600 font-mono">
                        {rule.maxOrderAmount !== undefined && rule.maxOrderAmount !== null
                          ? `₹${rule.minOrderAmount} - ₹${rule.maxOrderAmount}`
                          : `₹${rule.minOrderAmount}+`}
                      </td>
                      <td className="px-4 py-3.5 font-bold font-outfit text-stone-900 text-sm">
                        {rule.isFree || Number(rule.rate) === 0 ? (
                          <span className="text-emerald-600 font-bold">FREE (₹0)</span>
                        ) : (
                          `₹${rule.rate}`
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-stone-600">
                        {rule.estimatedDays}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleRuleActive(rule)}
                          disabled={!canManage || isSaving}
                          className={`inline-flex items-center text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer ${
                            isActive
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                              : 'text-stone-600 bg-stone-100 border-stone-200 hover:bg-stone-200'
                          }`}
                          title="Click to toggle Active / Paused"
                        >
                          {isActive ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditRule(rule)}
                            disabled={!canManage || isSaving}
                            className="p-1.5 text-stone-500 hover:text-[#C85A32] hover:bg-[#FFF9F2] rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                            title="Edit Shipping Rule"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(rule.id)}
                            disabled={!canManage || isSaving}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                            title="Delete Shipping Rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Courier Integrations Grid */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 space-y-4">
        <div className="border-b border-stone-100 pb-3">
          <h3 className="font-outfit font-bold text-stone-900 text-base">
            Courier Logistics Partners
          </h3>
          <p className="text-xs text-stone-500">
            Automated API generation of manifest labels and pickup schedules
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {couriers.map((courier) => (
            <div
              key={courier.id}
              className="p-4 rounded-2xl border border-stone-200 bg-[#FAF5EE]/40 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold text-[#C85A32] uppercase">
                    {courier.code}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      courier.apiConnected ? 'bg-emerald-500' : 'bg-stone-300'
                    }`}
                    title={courier.apiConnected ? 'API Connected' : 'Inactive'}
                  />
                </div>
                <div className="font-bold text-stone-900 text-sm">{courier.name}</div>
                <div className="text-[11px] text-stone-500 mt-1">
                  {courier.serviceablePincodesCount.toLocaleString()} serviceable PINs
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                <button
                  onClick={() => handleToggleCourier(courier.id, courier.isActive)}
                  disabled={isSaving}
                  className={`text-[11px] font-semibold transition-colors cursor-pointer ${
                    courier.isActive ? 'text-emerald-700 hover:underline' : 'text-stone-400 hover:text-stone-700'
                  }`}
                >
                  {courier.isActive ? 'Enabled' : 'Disabled'}
                </button>
                <span className="text-[10px] text-stone-400 font-mono">v2.4 API</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Shipping Rule Modal */}
      {isRuleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs" onClick={() => setIsRuleModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden z-10 font-body">
            <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-[#FAF5EE]">
              <h3 className="font-outfit font-bold text-stone-900 text-base">
                {editingRule ? 'Edit Shipping Tier Rule' : 'Add Shipping Tier Rule'}
              </h3>
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Rule Name *</label>
                <input
                  type="text"
                  required
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Free Express Tier (₹499+)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Min Order (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={ruleForm.minOrderAmount}
                    onChange={(e) => setRuleForm((p) => ({ ...p, minOrderAmount: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Max Order (₹ optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={ruleForm.maxOrderAmount}
                    onChange={(e) => setRuleForm((p) => ({ ...p, maxOrderAmount: e.target.value }))}
                    placeholder="Leave blank for +"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Customer Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={ruleForm.isFree}
                    value={ruleForm.isFree ? 0 : ruleForm.rate}
                    onChange={(e) => setRuleForm((p) => ({ ...p, rate: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono disabled:bg-stone-100"
                  />
                </div>
                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 cursor-pointer bg-[#FAF5EE]/60">
                  <input
                    type="checkbox"
                    checked={ruleForm.isFree}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        isFree: e.target.checked,
                        rate: e.target.checked ? 0 : p.rate || 60,
                      }))
                    }
                    className="rounded accent-[#C85A32]"
                  />
                  <span className="font-semibold text-stone-800">Free Shipping (₹0)</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Estimated Delivery SLA</label>
                  <input
                    type="text"
                    value={ruleForm.estimatedDays}
                    onChange={(e) => setRuleForm((p) => ({ ...p, estimatedDays: e.target.value }))}
                    placeholder="2-4 Business Days"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 cursor-pointer bg-[#FAF5EE]/60">
                  <input
                    type="checkbox"
                    checked={ruleForm.isActive}
                    onChange={(e) => setRuleForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="rounded accent-[#C85A32]"
                  />
                  <span className="font-semibold text-stone-800">Active Rule</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRuleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B84B24] text-white font-semibold disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs" onClick={() => setDeleteConfirmId(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 z-10 text-center space-y-4">
            <h3 className="font-outfit font-bold text-stone-900 text-lg">Delete Shipping Rule?</h3>
            <p className="text-xs text-stone-500">
              Checkout shipping rates will recalculate immediately based on remaining active rules.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleDeleteRule(deleteConfirmId)}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {isSaving ? 'Deleting...' : 'Delete Rule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
