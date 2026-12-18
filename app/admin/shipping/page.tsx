'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  Plane,
  CheckCircle2,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  X,
  Save,
  Scale,
  FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  CourierConfig,
  ShippingMethodId,
  ShippingPolicyConfig,
  WeightShippingSlab,
} from '@/lib/admin/adminTypes';
import { getAdminAuthHeaders, useAdminSession } from '@/lib/admin/useAdminSession';
import { useAdminStore } from '@/store/adminStore';
import {
  DEFAULT_ADMIN_COURIERS,
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_WEIGHT_SLABS,
  formatWeightLabel,
} from '@/lib/shipping/shippingRules';

export default function ShippingAdminPage() {
  const { hasPermission, effectiveRole } = useAdminSession();
  const canManage = hasPermission('shipping.manage');

  // Pincode Lookup State
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [pincodeResult, setPincodeResult] = useState<any | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Weight-based Shipping Slabs, Policy & Couriers (backed by Supabase via /api/admin/shipping)
  const [slabs, setSlabs] = useState<WeightShippingSlab[]>(DEFAULT_WEIGHT_SLABS);
  const [policy, setPolicy] = useState<ShippingPolicyConfig>(DEFAULT_SHIPPING_POLICY);
  const [couriers, setCouriers] = useState<CourierConfig[]>(DEFAULT_ADMIN_COURIERS);
  const [isLoadingRules, setIsLoadingRules] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeMethodTab, setActiveMethodTab] = useState<ShippingMethodId>('surface');

  // Slab Modal & Delete Confirmation State
  const [isSlabModalOpen, setIsSlabModalOpen] = useState(false);
  const [editingSlab, setEditingSlab] = useState<WeightShippingSlab | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [slabForm, setSlabForm] = useState({
    method: 'surface' as ShippingMethodId,
    label: '',
    minWeightGrams: 0,
    maxWeightGrams: 1000,
    rate: 70,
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
        if (Array.isArray(data.slabs) && data.slabs.length > 0) {
          setSlabs(data.slabs);
        }
        if (data.policy) {
          setPolicy({ ...DEFAULT_SHIPPING_POLICY, ...data.policy });
        }
        if (Array.isArray(data.couriers)) {
          setCouriers(data.couriers);
        }
      }
    } catch (err) {
      console.error('Failed to load shipping config:', err);
    } finally {
      setIsLoadingRules(false);
    }
  }, []);

  useEffect(() => {
    loadShippingConfig();
  }, [loadShippingConfig]);

  const persistShippingConfig = async (
    nextSlabs: WeightShippingSlab[],
    nextPolicy: ShippingPolicyConfig,
    nextCouriers: CourierConfig[],
    successMsg: string
  ) => {
    setIsSaving(true);
    const prevSlabs = slabs;
    const prevPolicy = policy;
    const prevCouriers = couriers;
    setSlabs(nextSlabs);
    setPolicy(nextPolicy);
    setCouriers(nextCouriers);

    try {
      const res = await fetch('/api/admin/shipping', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({
          action: 'update_rules',
          slabs: nextSlabs,
          policy: nextPolicy,
          couriers: nextCouriers,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSlabs(prevSlabs);
        setPolicy(prevPolicy);
        setCouriers(prevCouriers);
        toast.error(data.error || `Failed to save shipping configuration (${res.status})`);
        return false;
      }
      if (Array.isArray(data.slabs)) setSlabs(data.slabs);
      if (data.policy) setPolicy({ ...DEFAULT_SHIPPING_POLICY, ...data.policy });
      if (Array.isArray(data.couriers)) setCouriers(data.couriers);
      await useAdminStore.getState().fetchSiteSettings();
      toast.success(successMsg);
      return true;
    } catch (err: any) {
      setSlabs(prevSlabs);
      setPolicy(prevPolicy);
      setCouriers(prevCouriers);
      toast.error(err?.message || 'Failed to persist shipping configuration');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenAddSlab = (method: ShippingMethodId) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping slabs.`);
      return;
    }
    const existingForMethod = slabs
      .filter((s) => s.method === method)
      .sort((a, b) => Number(a.maxWeightGrams) - Number(b.maxWeightGrams));
    const lastMax =
      existingForMethod.length > 0 ? Number(existingForMethod[existingForMethod.length - 1].maxWeightGrams) : 0;

    setEditingSlab(null);
    setSlabForm({
      method,
      label: lastMax === 0 ? 'Up to 1,000 g' : `${lastMax / 1000}–${lastMax / 1000 + 1} kg`,
      minWeightGrams: lastMax === 0 ? 0 : lastMax + 1,
      maxWeightGrams: lastMax + 1000,
      rate: method === 'express_air' ? 200 : 70,
      isActive: true,
    });
    setIsSlabModalOpen(true);
  };

  const handleOpenEditSlab = (slab: WeightShippingSlab) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping slabs.`);
      return;
    }
    setEditingSlab(slab);
    setSlabForm({
      method: slab.method,
      label: slab.label,
      minWeightGrams: slab.minWeightGrams,
      maxWeightGrams: slab.maxWeightGrams,
      rate: slab.rate,
      isActive: slab.isActive !== false,
    });
    setIsSlabModalOpen(true);
  };

  const handleSaveSlab = async (e: React.FormEvent) => {
    e.preventDefault();
    const minG = Math.max(0, Math.round(Number(slabForm.minWeightGrams) || 0));
    const maxG = Math.max(1, Math.round(Number(slabForm.maxWeightGrams) || 1000));
    const rate = Math.max(0, Number(slabForm.rate) || 0);

    if (maxG < minG) {
      toast.error('Max weight cannot be less than Min weight');
      return;
    }

    const label =
      slabForm.label.trim() ||
      (minG === 0
        ? `Up to ${formatWeightLabel(maxG)}`
        : `${formatWeightLabel(minG - 1)} – ${formatWeightLabel(maxG)}`);

    const nextSlab: WeightShippingSlab = {
      id: editingSlab ? editingSlab.id : `${slabForm.method}-${Date.now()}`,
      method: slabForm.method,
      label,
      minWeightGrams: minG,
      maxWeightGrams: maxG,
      rate,
      isActive: slabForm.isActive,
    };

    const nextSlabs = editingSlab
      ? slabs.map((s) => (s.id === editingSlab.id ? nextSlab : s))
      : [...slabs, nextSlab];

    const ok = await persistShippingConfig(
      nextSlabs,
      policy,
      couriers,
      editingSlab ? `Updated slab "${nextSlab.label}"` : `Added slab "${nextSlab.label}"`
    );
    if (ok) setIsSlabModalOpen(false);
  };

  const handleToggleSlabActive = async (slab: WeightShippingSlab) => {
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot manage shipping slabs.`);
      return;
    }
    const nextActive = slab.isActive === false;
    const nextSlabs = slabs.map((s) => (s.id === slab.id ? { ...s, isActive: nextActive } : s));
    await persistShippingConfig(
      nextSlabs,
      policy,
      couriers,
      `Slab "${slab.label}" ${nextActive ? 'activated' : 'paused'}`
    );
  };

  const handleDeleteSlab = async (id: string) => {
    const target = slabs.find((s) => s.id === id);
    const nextSlabs = slabs.filter((s) => s.id !== id);
    const ok = await persistShippingConfig(
      nextSlabs,
      policy,
      couriers,
      `Deleted slab "${target?.label || id}"`
    );
    if (ok) setDeleteConfirmId(null);
  };

  const handleSavePolicySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) {
      toast.error(`Permission Denied: ${effectiveRole()} cannot update shipping policy.`);
      return;
    }
    await persistShippingConfig(
      slabs,
      policy,
      couriers,
      'Shipping policy & delivery timelines synced live!'
    );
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
      let city = 'Pune';
      let state = 'Maharashtra';
      if (pin.startsWith('11')) {
        city = 'New Delhi';
        state = 'Delhi';
      } else if (pin.startsWith('40')) {
        city = 'Mumbai';
        state = 'Maharashtra';
      } else if (pin.startsWith('56')) {
        city = 'Bengaluru';
        state = 'Karnataka';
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
        estimatedDeliveryDays: policy.surfaceEstimate,
        courierHub: `Delhivery ${policy.originCity} Hub`,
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
      destinationCity: 'Mumbai, MH',
      events: [
        { time: 'Today, 09:30 AM', desc: 'Out for delivery with local courier partner' },
        { time: 'Yesterday, 08:15 PM', desc: 'Arrived at destination delivery center' },
        { time: '2 days ago, 04:00 PM', desc: `In transit from ${policy.originCity} Sorting Hub` },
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
      slabs,
      policy,
      nextCouriers,
      `Courier ${!current ? 'activated' : 'deactivated'}`
    );
  };

  const visibleSlabs = slabs
    .filter((s) => s.method === activeMethodTab)
    .sort((a, b) => Number(a.minWeightGrams) - Number(b.minWeightGrams));

  const surfaceCount = slabs.filter((s) => s.method === 'surface').length;
  const airCount = slabs.filter((s) => s.method === 'express_air').length;

  return (
    <div className="space-y-6 font-body">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-outfit text-stone-900 tracking-tight">
            Shipping &amp; Logistics
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Configure weight-based Surface &amp; Fast Air Express slabs, shipping policy copy, and courier partners.
          </p>
        </div>

        <span className="text-xs font-mono font-semibold px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 shadow-2xs">
          {policy.enableFreeSurfaceShipping && policy.freeSurfaceThreshold > 0
            ? `Free Surface Shipping: ₹${policy.freeSurfaceThreshold}+`
            : 'Pricing Mode: Weight Slabs Only'}
        </span>
      </div>

      {/* Weight-Based Shipping Rate Slabs Table */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF5EE]">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#C85A32]" />
            <div>
              <h3 className="font-outfit font-bold text-stone-900 text-base">
                Weight-Based Shipping Rates
              </h3>
              <p className="text-xs text-stone-500">
                Synced live to Checkout, Razorpay order pricing, and /shipping-policy
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleOpenAddSlab(activeMethodTab)}
            disabled={!canManage || isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B84B24] text-white text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              Add {activeMethodTab === 'express_air' ? 'Fast Air' : 'Surface'} Slab
            </span>
          </button>
        </div>

        {/* Method Tabs */}
        <div className="px-5 pt-4 flex flex-wrap gap-2 border-b border-stone-100 pb-3">
          <button
            type="button"
            onClick={() => setActiveMethodTab('surface')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeMethodTab === 'surface'
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Surface Shipping (Standard)
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
              {surfaceCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMethodTab('express_air')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeMethodTab === 'express_air'
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            Fast Air Delivery (Express)
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
              {airCount}
            </span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-body">
            <thead className="bg-[#FAF5EE]/60 text-stone-600 font-semibold uppercase text-[10px] tracking-wider border-b border-stone-200/80">
              <tr>
                <th className="px-4 py-3">Weight Label</th>
                <th className="px-4 py-3 font-mono">Weight Range (Grams)</th>
                <th className="px-4 py-3 font-mono">Shipping Fee (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {isLoadingRules ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    Loading shipping slabs...
                  </td>
                </tr>
              ) : visibleSlabs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone-400">
                    No weight slabs configured for this method.
                  </td>
                </tr>
              ) : (
                visibleSlabs.map((slab) => {
                  const isActive = slab.isActive !== false;
                  return (
                    <tr key={slab.id} className="hover:bg-stone-50/60 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-stone-900">{slab.label}</td>
                      <td className="px-4 py-3.5 text-stone-600 font-mono">
                        {slab.minWeightGrams.toLocaleString('en-IN')} g –{' '}
                        {slab.maxWeightGrams.toLocaleString('en-IN')} g
                      </td>
                      <td className="px-4 py-3.5 font-bold font-outfit text-stone-900 text-sm">
                        {Number(slab.rate) === 0 ? (
                          <span className="text-emerald-600 font-bold">FREE (₹0)</span>
                        ) : (
                          `₹${Number(slab.rate).toLocaleString('en-IN')}`
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleSlabActive(slab)}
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
                            onClick={() => handleOpenEditSlab(slab)}
                            disabled={!canManage || isSaving}
                            className="p-1.5 text-stone-500 hover:text-[#C85A32] hover:bg-[#FFF9F2] rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                            title="Edit Weight Slab"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(slab.id)}
                            disabled={!canManage || isSaving}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                            title="Delete Weight Slab"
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

      {/* Shipping Policy & Optional Free Surface Shipping Settings */}
      <form
        onSubmit={handleSavePolicySettings}
        className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#C85A32]" />
            <div>
              <h3 className="font-outfit font-bold text-stone-900 text-base">
                Shipping Policy &amp; Delivery Timelines
              </h3>
              <p className="text-xs text-stone-500">
                Displayed in the Checkout Terms &amp; Policies modal and /shipping-policy
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canManage || isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B84B24] text-white text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Policy Settings'}</span>
          </button>
        </div>

        {/* Optional Free Surface Shipping Toggle */}
        <div className="p-4 rounded-2xl bg-[#FAF5EE]/70 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.enableFreeSurfaceShipping}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, enableFreeSurfaceShipping: e.target.checked }))
              }
              className="mt-1 rounded accent-[#C85A32]"
            />
            <div>
              <div className="text-xs sm:text-sm font-bold text-stone-900">
                Enable Free Surface Shipping Above Threshold (Optional)
              </div>
              <div className="text-[11px] text-stone-500">
                When off, weight slabs always apply. When on, Surface Shipping becomes ₹0 above the threshold while Fast Air stays paid.
              </div>
            </div>
          </label>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-stone-600">Threshold (₹):</span>
            <input
              type="number"
              min={0}
              disabled={!policy.enableFreeSurfaceShipping}
              value={policy.freeSurfaceThreshold}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, freeSurfaceThreshold: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-24 px-3 py-1.5 rounded-xl border border-stone-200 font-mono text-xs bg-white disabled:bg-stone-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-stone-700 mb-1">Dispatch Origin City</label>
            <input
              type="text"
              value={policy.originCity}
              onChange={(e) => setPolicy((p) => ({ ...p, originCity: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-stone-700 mb-1">Surface Delivery Estimate</label>
            <input
              type="text"
              value={policy.surfaceEstimate}
              onChange={(e) => setPolicy((p) => ({ ...p, surfaceEstimate: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-stone-700 mb-1">Fast Air Estimate</label>
            <input
              type="text"
              value={policy.airEstimate}
              onChange={(e) => setPolicy((p) => ({ ...p, airEstimate: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-stone-700 mb-1">Order Processing Time</label>
            <input
              type="text"
              value={policy.processingTime}
              onChange={(e) => setPolicy((p) => ({ ...p, processingTime: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Damage Claim Window (hrs)</label>
              <input
                type="number"
                min={1}
                value={policy.damageClaimHours}
                onChange={(e) =>
                  setPolicy((p) => ({ ...p, damageClaimHours: Math.max(1, Number(e.target.value) || 48) }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-mono focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Last Updated Label</label>
              <input
                type="text"
                value={policy.lastUpdatedLabel}
                onChange={(e) => setPolicy((p) => ({ ...p, lastUpdatedLabel: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-stone-700 mb-1">Distance Delivery Example</label>
          <textarea
            rows={2}
            value={policy.surfaceExample}
            onChange={(e) => setPolicy((p) => ({ ...p, surfaceExample: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none resize-none"
          />
        </div>
      </form>

      {/* Pincode Lookup & AWB Tracking Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
              placeholder="Enter 6-digit PIN (e.g. 411001)..."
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

      {/* Add / Edit Weight Slab Modal */}
      {isSlabModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs" onClick={() => setIsSlabModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden z-10 font-body">
            <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-[#FAF5EE]">
              <h3 className="font-outfit font-bold text-stone-900 text-base">
                {editingSlab ? 'Edit Weight Shipping Slab' : 'Add Weight Shipping Slab'}
              </h3>
              <button
                type="button"
                onClick={() => setIsSlabModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSlab} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Shipping Method</label>
                <select
                  value={slabForm.method}
                  onChange={(e) => setSlabForm((p) => ({ ...p, method: e.target.value as ShippingMethodId }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none bg-white"
                >
                  <option value="surface">Surface Shipping (Standard Delivery)</option>
                  <option value="express_air">Fast Air Delivery (Express)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Display Label *</label>
                <input
                  type="text"
                  required
                  value={slabForm.label}
                  onChange={(e) => setSlabForm((p) => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Up to 1,000 g or 1–2 kg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Min Weight (g) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={slabForm.minWeightGrams}
                    onChange={(e) => setSlabForm((p) => ({ ...p, minWeightGrams: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Max Weight (g) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={slabForm.maxWeightGrams}
                    onChange={(e) => setSlabForm((p) => ({ ...p, maxWeightGrams: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Shipping Fee (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={slabForm.rate}
                    onChange={(e) => setSlabForm((p) => ({ ...p, rate: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#C85A32] focus:outline-none font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 cursor-pointer bg-[#FAF5EE]/60">
                  <input
                    type="checkbox"
                    checked={slabForm.isActive}
                    onChange={(e) => setSlabForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="rounded accent-[#C85A32]"
                  />
                  <span className="font-semibold text-stone-800">Active Slab</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSlabModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B84B24] text-white font-semibold disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Slab'}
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
            <h3 className="font-outfit font-bold text-stone-900 text-lg">Delete Weight Slab?</h3>
            <p className="text-xs text-stone-500">
              Checkout shipping rates and the Shipping Policy table will update immediately.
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
                onClick={() => handleDeleteSlab(deleteConfirmId)}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {isSaving ? 'Deleting...' : 'Delete Slab'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
