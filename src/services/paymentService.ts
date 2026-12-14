import {normalizeSupabaseError, requireSupabaseClient} from '../lib/supabase';

export interface RazorpayOrderResponse {
  ok: boolean;
  needsCredentials?: boolean;
  keyId?: string;
  razorpayOrderId?: string;
  amount?: number;
  currency?: string;
  orderNumber?: string;
  error?: string;
}

export async function createRazorpayGatewayOrder(
  orderId: string
): Promise<RazorpayOrderResponse> {
  const client = requireSupabaseClient();
  const {data, error} = await client.functions.invoke('razorpay-create-order', {
    body: {orderId},
  });
  if (error) {
    throw new Error(
      normalizeSupabaseError(
        error,
        'Payment gateway service unavailable. Verify Razorpay credentials.'
      )
    );
  }
  return (data as RazorpayOrderResponse) ?? {ok: false, error: 'Empty response'};
}

export async function verifyRazorpayGatewayPayment(input: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ok: boolean; orderNumber?: string; receiptNumber?: string; error?: string}> {
  const client = requireSupabaseClient();
  const {data, error} = await client.functions.invoke('razorpay-verify-payment', {
    body: input,
  });
  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Payment signature verification failed.')
    );
  }
  return (data as {ok: boolean; orderNumber?: string; receiptNumber?: string; error?: string}) ?? {
    ok: false,
  };
}
