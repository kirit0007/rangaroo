'use client';

import React, { useEffect, useState } from 'react';
import { X, ChevronDown } from 'lucide-react';
import PolicyContent, { PolicyContactInfo, PolicyType } from './PolicyContent';
import type { ShippingPolicyConfig, WeightShippingSlab } from '@/lib/admin/adminTypes';

interface TermsPoliciesModalProps {
  isOpen: boolean;
  initialPolicy?: PolicyType;
  onClose: () => void;
  slabs?: WeightShippingSlab[];
  policy?: ShippingPolicyConfig;
  contact?: PolicyContactInfo;
}

const POLICY_OPTIONS: { value: PolicyType; label: string }[] = [
  { value: 'shipping', label: 'Shipping' },
  { value: 'refund', label: 'Refund & Returns' },
  { value: 'privacy', label: 'Privacy Policy' },
  { value: 'terms', label: 'Terms of Service' },
];

export default function TermsPoliciesModal({
  isOpen,
  initialPolicy = 'shipping',
  onClose,
  slabs,
  policy,
  contact,
}: TermsPoliciesModalProps) {
  const [activePolicy, setActivePolicy] = useState<PolicyType>(initialPolicy);

  useEffect(() => {
    if (isOpen) {
      setActivePolicy(initialPolicy);
    }
  }, [isOpen, initialPolicy]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-policies-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Bottom Sheet (mobile) / Centered Modal (desktop) */}
      <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#EFE8DE] max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in-0 slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        {/* Sticky Header */}
        <div className="px-6 pt-5 pb-4 border-b border-gray-100 bg-white shrink-0 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="terms-policies-modal-title"
              className="text-xl font-heading font-extrabold text-gray-900"
            >
              Terms and policies
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close terms and policies"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Policy Switcher Dropdown */}
          <div className="relative">
            <label
              htmlFor="policy-modal-select"
              className="absolute left-3.5 top-2 text-[11px] font-medium text-gray-500 pointer-events-none"
            >
              Policy
            </label>
            <select
              id="policy-modal-select"
              value={activePolicy}
              onChange={(e) => setActivePolicy(e.target.value as PolicyType)}
              className="w-full appearance-none rounded-xl border border-gray-300 bg-white pl-3.5 pr-10 pt-6 pb-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF5722] cursor-pointer"
            >
              {POLICY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Scrollable Policy Body */}
        <div className="px-6 py-5 overflow-y-auto flex-1">
          <PolicyContent
            policyType={activePolicy}
            slabs={slabs}
            policy={policy}
            contact={contact}
            inModal
          />
        </div>
      </div>
    </div>
  );
}
