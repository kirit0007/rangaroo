import { NextRequest, NextResponse } from 'next/server';
import { runPaymentReconciliation } from '@/lib/services/reconciliationWorker';
import { timingSafeEqualString } from '@/lib/security/validators';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      console.error('[Payment Reconciliation Cron] CRON_SECRET is not configured');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const authHeader = request.headers.get('authorization') || '';
    if (!timingSafeEqualString(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: 'Unauthorized cron trigger' }, { status: 401 });
    }

    const result = await runPaymentReconciliation();
    return NextResponse.json({ success: true, reconciliation: result });
  } catch (error: unknown) {
    console.error('[Payment Reconciliation Cron Error]', error);
    return NextResponse.json({ error: 'Reconciliation failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
