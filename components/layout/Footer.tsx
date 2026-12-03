'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MapPin, Mail, Phone, ArrowUpRight } from 'lucide-react';
import { useAdminStore } from '@/store/adminStore';

function stripEmojiAndBangs(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/Made with\s+in India/gi, 'Hand-poured in India')
    .replace(/!+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function Footer() {
  const pathname = usePathname();
  const siteSettings = useAdminStore((state) => state.siteSettings);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const rawPhone = siteSettings.whatsappNumber || siteSettings.contactPhone || '+91 87936 87379';
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  const instaHandle = siteSettings.instagramHandle || 'ranga.roo';
  const instaUrl = siteSettings.instagramUrl || `https://www.instagram.com/${instaHandle.replace('@', '')}/`;
  const contactEmail = siteSettings.contactEmail || 'hello@rangaroo.store';
  const copyright = stripEmojiAndBangs(
    siteSettings.copyrightText || '© 2026 Rangaroo. Hand-poured in India.'
  );

  return (
    <footer className="bg-[#161513] text-[#EFE9DE] pt-16 pb-8 border-t border-[#EFE9DE]/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#EFE9DE]/8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <Image src="/logo.png" alt="Rangaroo" width={32} height={32} className="w-8 h-8 object-contain" />
              <span className="font-heading font-medium text-lg leading-none text-[#EFE9DE]">
                Rangaroo
              </span>
            </Link>
            <p className="text-sm text-[#AAA398] leading-relaxed max-w-xs">
              Hand-poured plaster figurine paint kits with washable non-toxic colors, packed in India for children ages 3 to 10.
            </p>
            <div className="flex items-center gap-4 pt-1 text-xs text-[#AAA398]">
              <a
                href={`https://wa.me/${cleanPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#EFE9DE] transition-colors duration-150"
              >
                <span>WhatsApp</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#8A847A]" strokeWidth={1.5} />
              </a>
              <a
                href={instaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#EFE9DE] transition-colors duration-150"
              >
                <span>Instagram</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#8A847A]" strokeWidth={1.5} />
              </a>
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-1 hover:text-[#EFE9DE] transition-colors duration-150"
              >
                <span>Email</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#8A847A]" strokeWidth={1.5} />
              </a>
            </div>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2">
            <h4 className="text-xs font-medium text-[#8A847A] mb-4">Storefront</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { name: 'Home', path: '/' },
                { name: 'Shop all kits', path: '/shop' },
                { name: 'Collections', path: '/collections' },
                { name: 'About', path: '/about' },
                { name: 'Contact', path: '/contact' },
                { name: 'FAQ', path: '/faq' },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.path}
                    className="text-[#AAA398] hover:text-[#EFE9DE] transition-colors duration-150"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-medium text-[#8A847A] mb-4">Customer care</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { name: 'Track order', path: '/track' },
                { name: 'Shipping policy', path: '/shipping-policy' },
                { name: 'Return policy', path: '/refund-policy' },
                { name: 'Privacy policy', path: '/privacy-policy' },
                { name: 'Terms of service', path: '/terms' },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.path}
                    className="text-[#AAA398] hover:text-[#EFE9DE] transition-colors duration-150"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Studio Contact */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-medium text-[#8A847A] mb-4">Studio & support</h4>
            <ul className="space-y-3 text-sm text-[#AAA398]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#8A847A] shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{siteSettings.contactLocation || 'India, shipping nationwide'}</span>
              </li>
              <li>
                <a
                  href={`https://wa.me/${cleanPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 hover:text-[#EFE9DE] transition-colors duration-150 font-mono tabular-nums text-xs"
                >
                  <Phone className="w-4 h-4 text-[#8A847A] shrink-0" strokeWidth={1.5} />
                  <span>{rawPhone}</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${contactEmail}`}
                  className="flex items-center gap-2.5 hover:text-[#EFE9DE] transition-colors duration-150 font-mono text-xs"
                >
                  <Mail className="w-4 h-4 text-[#8A847A] shrink-0" strokeWidth={1.5} />
                  <span>{contactEmail}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Meta Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8A847A]">
          <p>{copyright}</p>
          <div className="flex items-center gap-2 font-mono">
            {['UPI', 'Visa', 'RuPay', 'Razorpay'].map((method) => (
              <span
                key={method}
                className="px-2 py-1 rounded border border-[#EFE9DE]/10 text-[11px] text-[#AAA398]"
              >
                {method}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
