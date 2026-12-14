// Supabase Edge Function: razorpay-create-order
// Creates a Razorpay order server-side using the authoritative order total stored in Postgres.
// Required Supabase Edge Function Secrets:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: corsHeaders});
  }

  try {
    const rzpKeyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const rzpKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
    if (!rzpKeyId || !rzpKeySecret) {
      return json(503, {
        ok: false,
        needsCredentials: true,
        error:
          'Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on Edge Functions yet.',
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const admin = createClient(supabaseUrl, serviceKey);

    const {orderId} = await req.json();
    if (!orderId || typeof orderId !== 'string') {
      return json(400, {ok: false, error: 'Missing orderId.'});
    }

    // Fetch authoritative order amount directly from database (never trust browser amount)
    const {data: order, error: orderErr} = await admin
      .from('orders')
      .select('id, order_number, user_id, total_amount, payment_status')
      .eq('id', orderId)
      .single();

    if (orderErr || !order) {
      return json(404, {ok: false, error: 'Order not found.'});
    }

    // If order belongs to a logged-in user, verify caller JWT matches owner
    if (order.user_id) {
      const authHeader = req.headers.get('Authorization') ?? '';
      const anonClient = createClient(
        supabaseUrl,
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        {global: {headers: {Authorization: authHeader}}}
      );
      const {data: userData} = await anonClient.auth.getUser();
      if (!userData.user || userData.user.id !== order.user_id) {
        return json(403, {ok: false, error: 'Forbidden: order ownership mismatch.'});
      }
    }

    if (order.payment_status === 'Paid') {
      return json(400, {ok: false, error: 'This order has already been paid.'});
    }

    const amountPaise = Math.round(Number(order.total_amount) * 100);
    if (amountPaise < 100) {
      return json(400, {ok: false, error: 'Order total must be at least ₹1.'});
    }

    const basicAuth = btoa(`${rzpKeyId}:${rzpKeySecret}`);
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: order.order_number,
        notes: {
          order_id: order.id,
          order_number: order.order_number,
        },
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok || !rzpData.id) {
      return json(502, {
        ok: false,
        error: rzpData?.error?.description ?? 'Razorpay order creation failed.',
      });
    }

    await admin
      .from('payments')
      .update({
        gateway_order_id: rzpData.id,
        payment_gateway: 'razorpay',
      })
      .eq('order_id', order.id);

    return json(200, {
      ok: true,
      keyId: rzpKeyId,
      razorpayOrderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
      orderNumber: order.order_number,
    });
  } catch (err) {
    return json(500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected server error.',
    });
  }
});
