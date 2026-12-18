'use client';

import React from 'react';
import Link from 'next/link';
import type { ShippingPolicyConfig, WeightShippingSlab } from '@/lib/admin/adminTypes';
import {
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_WEIGHT_SLABS,
} from '@/lib/shipping/shippingRules';

export type PolicyType = 'shipping' | 'refund' | 'privacy' | 'terms';

export interface PolicyContactInfo {
  phone?: string;
  whatsappNumber?: string;
  email?: string;
  storeName?: string;
}

interface PolicyContentProps {
  policyType: PolicyType;
  slabs?: WeightShippingSlab[];
  policy?: ShippingPolicyConfig;
  contact?: PolicyContactInfo;
  inModal?: boolean;
}

export default function PolicyContent({
  policyType,
  slabs = DEFAULT_WEIGHT_SLABS,
  policy = DEFAULT_SHIPPING_POLICY,
  contact,
  inModal = false,
}: PolicyContentProps) {
  const email = contact?.email || 'hello@rangaroo.store';
  const phone = contact?.phone || '+91 87936 87379';
  const whatsappRaw = (contact?.whatsappNumber || phone).replace(/[^\d]/g, '');
  const storeName = contact?.storeName || 'Rangaroo';

  if (policyType === 'shipping') {
    const surfaceSlabs = slabs
      .filter((s) => s.method === 'surface' && s.isActive !== false)
      .sort((a, b) => Number(a.minWeightGrams) - Number(b.minWeightGrams));

    const airSlabs = slabs
      .filter((s) => s.method === 'express_air' && s.isActive !== false)
      .sort((a, b) => Number(a.minWeightGrams) - Number(b.minWeightGrams));

    return (
      <div className="space-y-5 text-sm leading-relaxed text-gray-800">
        <p className="text-sm font-bold tracking-wide text-gray-900">
          SHIPPING POLICY{' '}
          <span className="font-normal italic text-gray-600">
            Last updated: {policy.lastUpdatedLabel}
          </span>
        </p>

        <p>
          <strong className="text-gray-900">Coverage Area</strong>{' '}
          {policy.coverageArea}
        </p>

        <p>
          <strong className="text-gray-900">Order Processing Time</strong>{' '}
          Orders are processed within {policy.processingTime}. You will receive a
          confirmation email once your order has been dispatched.
        </p>

        <div className="space-y-4">
          <h3 className="text-base font-bold text-gray-900">
            Shipping Options &amp; Rates
          </h3>

          {policy.enableFreeSurfaceShipping && policy.freeSurfaceThreshold > 0 && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              Free Surface Shipping is automatically applied on orders of ₹
              {policy.freeSurfaceThreshold.toLocaleString('en-IN')} and above.
            </div>
          )}

          {/* Surface Shipping Table */}
          {surfaceSlabs.length > 0 && (
            <div className="space-y-3">
              <p className="italic font-medium text-gray-900">
                Surface Shipping (Standard Delivery)
              </p>
              <div className="overflow-hidden rounded-lg border border-gray-200 max-w-xs">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/70">
                      <th className="px-4 py-2.5 font-semibold text-gray-900 border-r border-gray-200">
                        Weight
                      </th>
                      <th className="px-4 py-2.5 font-semibold text-gray-900">
                        Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {surfaceSlabs.map((slab) => (
                      <tr key={slab.id}>
                        <td className="px-4 py-2.5 text-gray-800 border-r border-gray-200">
                          {slab.label}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-gray-900 font-mono">
                          ₹{Number(slab.rate).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p>
                Estimated Delivery:{' '}
                <strong className="text-gray-900">{policy.surfaceEstimate}</strong>,
                depending on the delivery location and distance from{' '}
                {policy.originCity}.
              </p>
              {policy.surfaceExample && <p>{policy.surfaceExample}</p>}
              <p className="text-gray-600">
                Actual delivery times may vary depending on the courier service,
                destination, local conditions, and unforeseen transit delays.
              </p>
            </div>
          )}

          {/* Fast Air Delivery Table */}
          {airSlabs.length > 0 && (
            <div className="space-y-3 pt-2">
              <p className="italic font-medium text-gray-900">
                Fast Air Delivery (Express)
              </p>
              <div className="overflow-hidden rounded-lg border border-gray-200 max-w-xs">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/70">
                      <th className="px-4 py-2.5 font-semibold text-gray-900 border-r border-gray-200">
                        Weight
                      </th>
                      <th className="px-4 py-2.5 font-semibold text-gray-900">
                        Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {airSlabs.map((slab) => (
                      <tr key={slab.id}>
                        <td className="px-4 py-2.5 text-gray-800 border-r border-gray-200">
                          {slab.label}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-gray-900 font-mono">
                          ₹{Number(slab.rate).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p>
                Estimated Delivery:{' '}
                <strong className="text-gray-900">{policy.airEstimate}</strong>.
              </p>
            </div>
          )}
        </div>

        <p>
          <strong className="text-gray-900">Order Tracking:</strong> Once your
          order is dispatched, you can track your shipment using the{' '}
          <strong className="text-gray-900">
            tracking link provided to you via email
          </strong>{' '}
          or anytime on our{' '}
          {inModal ? (
            <span className="font-semibold text-[#FF5722]">Track Order</span>
          ) : (
            <Link href="/track" className="font-semibold text-[#FF5722] hover:underline">
              Track Order
            </Link>
          )}{' '}
          page.
        </p>

        <div className="space-y-2.5">
          <h3 className="text-base font-bold text-gray-900">Special Handling</h3>
          <ul className="list-disc pl-5 space-y-2.5 text-gray-700">
            <li>
              <strong className="text-gray-900">Fragile Items:</strong> Delicate
              products, including{' '}
              <strong className="text-gray-900">plaster figurines</strong> and
              other breakable craft pieces, are packed with additional protective
              cushioning to help minimize the risk of damage during transit.
            </li>
            <li>
              <strong className="text-gray-900">Paint &amp; Color Products:</strong>{' '}
              Non-toxic tempera/acrylic paint pots and spill-prone accessories
              are securely sealed and carefully packed to reduce the chance of
              leakage or spillage.
            </li>
            <li>
              <strong className="text-gray-900">Damaged Shipment:</strong> In the
              unlikely event that your order arrives damaged, please contact us
              within{' '}
              <strong className="text-gray-900">
                {policy.damageClaimHours} hours of delivery
              </strong>
              . Share clear photos/videos of the damaged product and outer
              packaging, and connect with us via{' '}
              <a
                href={`https://wa.me/${whatsappRaw}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-gray-900 underline decoration-[#FF5722] underline-offset-2"
              >
                WhatsApp or call at {phone}
              </a>{' '}
              for assistance.
            </li>
          </ul>
        </div>

        <p>
          <strong className="text-gray-900">Delays &amp; Exceptions</strong>{' '}
          Delivery timelines may be affected by public holidays, natural events,
          or high-demand periods.
        </p>

        <p className="pt-2 border-t border-gray-100">
          <strong className="text-gray-900">Contact Us</strong> For any
          shipping-related queries, please reach out to {storeName} at{' '}
          <a
            href={`tel:${phone.replace(/\s+/g, '')}`}
            className="font-semibold text-gray-900 hover:text-[#FF5722]"
          >
            {phone}
          </a>{' '}
          or{' '}
          <a
            href={`mailto:${email}`}
            className="font-semibold text-[#FF5722] hover:underline"
          >
            {email}
          </a>
          .
        </p>
      </div>
    );
  }

  if (policyType === 'refund') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-gray-700">
        <p className="font-bold text-gray-900">REFUND &amp; RETURNS POLICY</p>
        <p>
          At {storeName}, our returns policy lasts 7 days from delivery. If 7 days
          have passed since your delivery, unfortunately we cannot offer a refund
          or exchange.
        </p>
        <div>
          <h4 className="font-bold text-gray-900 mb-1">1. Eligibility for Returns</h4>
          <p>
            To be eligible for a return, your DIY paint kit must be unused,
            unpainted, and in original packaging with all included paints and
            brushes unopened. Custom bulk orders, personalized gifts, and limited
            festival kits are exempt from return.
          </p>
        </div>
        <div>
          <h4 className="font-bold text-gray-900 mb-1">2. Damaged or Defective Items</h4>
          <p>
            If you receive a damaged or broken plaster figurine, contact us within{' '}
            <strong>{policy.damageClaimHours} hours of delivery</strong> at{' '}
            <a href={`mailto:${email}`} className="text-[#FF5722] font-semibold hover:underline">
              {email}
            </a>{' '}
            or WhatsApp{' '}
            <a href={`https://wa.me/${whatsappRaw}`} target="_blank" rel="noopener noreferrer" className="text-[#FF5722] font-semibold hover:underline">
              {phone}
            </a>{' '}
            with photos/videos of the outer packaging and damaged item for a free
            replacement.
          </p>
        </div>
        <div>
          <h4 className="font-bold text-gray-900 mb-1">3. Refunds Process</h4>
          <p>
            Once approved, refunds are processed automatically to your original
            payment method via Razorpay within 5–7 working days. Shipping fees are
            non-refundable unless the return is due to our error or transit damage.
          </p>
        </div>
      </div>
    );
  }

  if (policyType === 'privacy') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-gray-700">
        <p className="font-bold text-gray-900">PRIVACY POLICY</p>
        <p>
          {storeName} operates https://www.rangaroo.store. We collect only the
          information needed to fulfill your order—such as your name, email,
          shipping address, phone number, and order preferences.
        </p>
        <div>
          <h4 className="font-bold text-gray-900 mb-1">Payment Security</h4>
          <p>
            All payments are processed securely through Razorpay using PCI-DSS
            encrypted channels. We never store your card or UPI credentials on our
            servers.
          </p>
        </div>
        <div>
          <h4 className="font-bold text-gray-900 mb-1">Data Sharing &amp; Rights</h4>
          <p>
            We never sell or rent your personal data. Information is shared only
            with trusted courier partners and Razorpay strictly to fulfill and
            deliver your order. To update or delete your data, email{' '}
            <a href={`mailto:${email}`} className="text-[#FF5722] font-semibold hover:underline">
              {email}
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm leading-relaxed text-gray-700">
      <p className="font-bold text-gray-900">TERMS OF SERVICE</p>
      <p>
        By accessing or placing an order on {storeName} (https://www.rangaroo.store),
        you agree to these Terms of Service.
      </p>
      <div>
        <h4 className="font-bold text-gray-900 mb-1">1. Products &amp; Pricing</h4>
        <p>
          All DIY craft kits are handcrafted in small batches and subject to stock
          availability. Prices and weight-based shipping rates are displayed in
          Indian Rupees (INR) and calculated authoritatively at checkout.
        </p>
      </div>
      <div>
        <h4 className="font-bold text-gray-900 mb-1">2. Order Accuracy &amp; Cancellations</h4>
        <p>
          Please verify your shipping address, phone number, and selected delivery
          method before completing payment. We reserve the right to cancel or
          limit suspicious or bulk quantities.
        </p>
      </div>
      <div>
        <h4 className="font-bold text-gray-900 mb-1">3. Governing Law</h4>
        <p>
          These Terms are governed by the laws of India. Questions may be directed
          to{' '}
          <a href={`mailto:${email}`} className="text-[#FF5722] font-semibold hover:underline">
            {email}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
