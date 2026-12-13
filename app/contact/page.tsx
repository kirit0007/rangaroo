import type { Metadata } from 'next';
import ContactClient from './ContactClient';

export const metadata: Metadata = {
  title: 'Contact Us | Rangaroo DIY Paint Kits',
  description:
    'Have a question about our non-toxic DIY paint kits, shipping, or bulk return gifts? Contact Rangaroo via WhatsApp, email, or our quick support form.',
  alternates: {
    canonical: '/contact',
  },
  openGraph: {
    title: 'Contact Us | Rangaroo DIY Paint Kits',
    description:
      'Have a question about our non-toxic DIY paint kits, shipping, or bulk return gifts? Reach out to the Rangaroo team.',
    url: '/contact',
  },
};

export default function ContactPage() {
  return <ContactClient />;
}
