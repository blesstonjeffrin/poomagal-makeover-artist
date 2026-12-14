// Supabase Edge Function: razorpay-webhook
// Verifies x-razorpay-signature header and handles payment.captured / payment.failed / refund.processed idempotently.
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

async function hmacSha256Hex(secret: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', {status: 405});
  }

  try {
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';
    if (!webhookSecret) {
      return new Response(
        JSON.stringify({ok: false, error: 'RAZORPAY_WEBHOOK_SECRET missing'}),
        {status: 503, headers: {'Content-Type': 'application/json'}}
      );
    }

    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') ?? '';
    const expected = await hmacSha256Hex(webhookSecret, rawBody);

    if (!signature || expected !== signature.toLowerCase()) {
      return new Response(JSON.stringify({ok: false, error: 'Invalid webhook signature'}), {
        status: 401,
        headers: {'Content-Type': 'application/json'},
      });
    }

    const payload = JSON.parse(rawBody);
    const event = String(payload?.event ?? '');
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const admin = createClient(supabaseUrl, serviceKey);

    if (event === 'payment.captured' && paymentEntity?.order_id) {
      const {data: payRow} = await admin
        .from('payments')
        .select('id, order_id, payment_status')
        .eq('gateway_order_id', paymentEntity.order_id)
        .maybeSingle();

      if (payRow && payRow.payment_status !== 'Paid') {
        const nowIso = new Date().toISOString();
        const {data: order} = await admin
          .from('orders')
          .select('id, order_number, order_status, receipt_number')
          .eq('id', payRow.order_id)
          .single();

        await admin
          .from('payments')
          .update({
            gateway_payment_id: paymentEntity.id,
            payment_status: 'Paid',
            verified_at: nowIso,
          })
          .eq('id', payRow.id);

        if (order) {
          const isInitial =
            order.order_status === 'Pending' || order.order_status === 'New Order';
          await admin
            .from('orders')
            .update({
              payment_status: 'Paid',
              order_status: isInitial ? 'Confirmed' : order.order_status,
              payment_received_at: nowIso,
              receipt_number: order.receipt_number ?? `RCPT-${order.order_number}`,
              receipt_generated_at: nowIso,
            })
            .eq('id', order.id);
        }
      }
    } else if (event === 'payment.failed' && paymentEntity?.order_id) {
      const {data: payRow} = await admin
        .from('payments')
        .select('id, order_id, payment_status')
        .eq('gateway_order_id', paymentEntity.order_id)
        .maybeSingle();

      if (payRow && payRow.payment_status === 'Pending') {
        await admin
          .from('payments')
          .update({payment_status: 'Failed', gateway_payment_id: paymentEntity.id})
          .eq('id', payRow.id);
        await admin
          .from('orders')
          .update({payment_status: 'Failed'})
          .eq('id', payRow.order_id);
      }
    } else if (event === 'refund.processed' && refundEntity?.payment_id) {
      const {data: payRow} = await admin
        .from('payments')
        .select('id, order_id, amount, refund_amount')
        .eq('gateway_payment_id', refundEntity.payment_id)
        .maybeSingle();

      if (payRow) {
        const refundedRupees = Math.round(Number(refundEntity.amount ?? 0) / 100);
        const totalRefunded = Math.min(Number(payRow.amount), refundedRupees);
        const nextStatus =
          totalRefunded >= Number(payRow.amount) ? 'Refunded' : 'Partially Refunded';

        await admin
          .from('payments')
          .update({payment_status: nextStatus, refund_amount: totalRefunded})
          .eq('id', payRow.id);
        await admin
          .from('orders')
          .update({payment_status: nextStatus})
          .eq('id', payRow.order_id);
      }
    }

    return new Response(JSON.stringify({ok: true}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Webhook processing failed',
      }),
      {status: 500, headers: {'Content-Type': 'application/json'}}
    );
  }
});
