// Supabase Edge Function: razorpay-verify-payment
// Verifies HMAC-SHA256 Razorpay signature server-side & marks order/payment Paid idempotently.
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...corsHeaders, 'Content-Type': 'application/json'},
  });
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: corsHeaders});
  }

  try {
    const rzpSecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
    if (!rzpSecret) {
      return json(503, {
        ok: false,
        error: 'RAZORPAY_KEY_SECRET is not configured.',
      });
    }

    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = await req.json();

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return json(400, {ok: false, error: 'Missing required Razorpay payment parameters.'});
    }

    const expectedSig = await hmacSha256Hex(
      rzpSecret,
      `${razorpayOrderId}|${razorpayPaymentId}`
    );

    if (expectedSig !== String(razorpaySignature).toLowerCase()) {
      return json(400, {ok: false, error: 'Invalid payment signature.'});
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const admin = createClient(supabaseUrl, serviceKey);

    const {data: order} = await admin
      .from('orders')
      .select('id, order_number, payment_status, order_status, receipt_number')
      .eq('id', orderId)
      .single();

    if (!order) {
      return json(404, {ok: false, error: 'Order not found.'});
    }

    // Idempotent check: avoid duplicate marking if webhook already verified this payment
    if (order.payment_status === 'Paid') {
      return json(200, {
        ok: true,
        alreadyVerified: true,
        orderNumber: order.order_number,
        receiptNumber: order.receipt_number ?? `RCPT-${order.order_number}`,
      });
    }

    const nowIso = new Date().toISOString();
    const receiptNumber = order.receipt_number ?? `RCPT-${order.order_number}`;

    await admin
      .from('payments')
      .update({
        gateway_order_id: razorpayOrderId,
        gateway_payment_id: razorpayPaymentId,
        gateway_signature: razorpaySignature,
        payment_status: 'Paid',
        verified_at: nowIso,
      })
      .eq('order_id', order.id);

    const isInitialStatus =
      order.order_status === 'Pending' || order.order_status === 'New Order';
    const nextOrderStatus = isInitialStatus ? 'Confirmed' : order.order_status;

    await admin
      .from('orders')
      .update({
        payment_status: 'Paid',
        order_status: nextOrderStatus,
        payment_received_at: nowIso,
        receipt_number: receiptNumber,
        receipt_generated_at: nowIso,
      })
      .eq('id', order.id);

    await admin.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: nextOrderStatus,
      note: `Razorpay payment verified (${razorpayPaymentId}).`,
    });

    return json(200, {
      ok: true,
      orderNumber: order.order_number,
      receiptNumber,
    });
  } catch (err) {
    return json(500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Payment verification failed.',
    });
  }
});
