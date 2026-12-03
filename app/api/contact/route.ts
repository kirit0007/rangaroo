import { NextRequest, NextResponse } from 'next/server';
import { escapeHtml, sanitizeEmailHeader } from '@/lib/security/validators';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim();
    const subject = sanitizeEmailHeader(body?.subject || 'General Inquiry');
    const message = String(body?.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }
    if (message.length > 5000) {
      return NextResponse.json({ error: 'Message is too long (max 5000 characters).' }, { status: 400 });
    }

    const brevoKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL || 'hello@rangaroo.store';

    if (brevoKey) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': brevoKey,
        },
        body: JSON.stringify({
          sender: { name: 'Rangaroo Store Contact Form', email: senderEmail },
          to: [{ email: senderEmail, name: 'Rangaroo Support' }],
          replyTo: { email, name },
          subject: `[Contact] ${subject} — ${sanitizeEmailHeader(name)}`,
          htmlContent: `
            <h2>New Contact Inquiry</h2>
            <p><strong>Name:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <p><strong>Message:</strong></p>
            <p style="white-space:pre-wrap;">${escapeHtml(message)}</p>
          `,
        }),
      });
      if (!res.ok) {
        console.error('[Contact API] Brevo error:', await res.text());
        return NextResponse.json({ error: 'Failed to deliver message. Please try WhatsApp.' }, { status: 502 });
      }
    }

    return NextResponse.json({ success: true, message: 'Message received.' });
  } catch (err) {
    console.error('[Contact API Error]', err);
    return NextResponse.json({ error: 'Unable to submit inquiry right now.' }, { status: 500 });
  }
}
