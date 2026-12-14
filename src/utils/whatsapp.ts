import type {FulfillmentStageKey, OrderRecord} from '../types';

export interface NormalizedPhoneResult {
  valid: boolean;
  e164Digits: string;
  displayPhone: string;
  error?: string;
}

/**
 * Normalizes a customer phone number into international E.164 digits
 * without a leading "+" (as required by https://wa.me/COUNTRYCODEPHONENUMBER).
 * - Preserves existing international country code when "+" or "00" or "91..." is present.
 * - Defaults 10-digit Indian local numbers (or 0-prefixed 11-digit numbers) to country code 91.
 */
export function normalizePhoneForWhatsApp(
  rawPhone: string | undefined | null,
  defaultCountryCode = '91'
): NormalizedPhoneResult {
  if (!rawPhone || typeof rawPhone !== 'string' || !rawPhone.trim()) {
    return {
      valid: false,
      e164Digits: '',
      displayPhone: '',
      error: 'Customer phone number is missing.',
    };
  }

  const stripped = rawPhone.trim().replace(/[\s().-]+/g, '');
  let digits = '';

  if (stripped.startsWith('+')) {
    digits = stripped.slice(1).replace(/\D/g, '');
  } else if (stripped.startsWith('00')) {
    digits = stripped.slice(2).replace(/\D/g, '');
  } else {
    const rawDigits = stripped.replace(/\D/g, '');
    if (rawDigits.length === 12 && rawDigits.startsWith('91')) {
      digits = rawDigits;
    } else if (rawDigits.length === 11 && rawDigits.startsWith('0')) {
      digits = `${defaultCountryCode}${rawDigits.slice(1)}`;
    } else if (rawDigits.length === 10) {
      digits = `${defaultCountryCode}${rawDigits}`;
    } else if (rawDigits.length >= 11 && rawDigits.length <= 15) {
      digits = rawDigits;
    } else {
      digits = rawDigits;
    }
  }

  if (!/^\d{10,15}$/.test(digits)) {
    return {
      valid: false,
      e164Digits: '',
      displayPhone: rawPhone.trim(),
      error: 'Invalid customer phone number format. Expected 10 to 15 digits.',
    };
  }

  const displayPhone =
    digits.length === 12 && digits.startsWith('91')
      ? `+91 ${digits.slice(2)}`
      : `+${digits}`;

  return {
    valid: true,
    e164Digits: digits,
    displayPhone,
  };
}

function formatINRPlain(amount: number): string {
  return Math.round(amount).toLocaleString('en-IN');
}

function resolveTrackingLine(order: OrderRecord): string {
  const tn = order.fulfillment?.trackingNumber?.trim();
  const courier = order.fulfillment?.courierName?.trim();
  if (tn && courier) {
    return `Tracking Information: ${tn} via ${courier}`;
  }
  if (tn) {
    return `Tracking Number: ${tn}`;
  }
  if (courier) {
    return `Dispatched via ${courier}`;
  }
  return '';
}

export function buildOrderStageWhatsAppMessage(
  order: OrderRecord,
  stage: FulfillmentStageKey
): string {
  const customerName = order.customer.fullName?.trim() || 'Valued Customer';
  const orderId = order.id;
  const orderAmount = formatINRPlain(order.summary.finalOrderAmount);

  switch (stage) {
    case 'payment_received':
      return [
        `Hello ${customerName}! ❤️`,
        '',
        'Thank you for shopping with VILVAH BRIDAL JEWELLERY.',
        '',
        `We are happy to inform you that your payment of ₹${orderAmount} has been successfully received.`,
        '',
        `Your order #${orderId} has been confirmed successfully.`,
        '',
        'We have also prepared your payment receipt for your reference.',
        '',
        'Thank you for trusting VILVAH BRIDAL JEWELLERY. ✨',
        '',
        'We look forward to serving you!',
      ].join('\n');

    case 'order_packed':
      return [
        `Hello ${customerName}! ❤️`,
        '',
        'Good news from VILVAH BRIDAL JEWELLERY!',
        '',
        `Your order #${orderId} has been successfully packed and is ready for dispatch.`,
        '',
        'We are carefully preparing your jewellery to ensure it reaches you safely.',
        '',
        'Thank you for choosing us! ✨',
      ].join('\n');

    case 'order_dispatched': {
      const trackingLine = resolveTrackingLine(order);
      const lines = [
        `Hello ${customerName}! ❤️`,
        '',
        `Your order #${orderId} from VILVAH BRIDAL JEWELLERY has been successfully dispatched! 📦`,
        '',
        'Your jewellery is now on its way to you.',
      ];
      if (trackingLine) {
        lines.push('', trackingLine);
      }
      lines.push(
        '',
        'Thank you for shopping with us. We hope you love your purchase! ❤️'
      );
      return lines.join('\n');
    }

    case 'order_delivered':
      return [
        `Hello ${customerName}! ❤️`,
        '',
        `Your order #${orderId} from VILVAH BRIDAL JEWELLERY has been successfully delivered! 🎉`,
        '',
        'We hope you love your jewellery and enjoy wearing it.',
        '',
        'Thank you for choosing VILVAH BRIDAL JEWELLERY.',
        '',
        'Your trust means everything to us. We look forward to welcoming you again! ❤️',
      ].join('\n');
  }
}

export function buildOrderStageWhatsAppUrl(
  order: OrderRecord,
  stage: FulfillmentStageKey
): {
  ok: boolean;
  url?: string;
  message: string;
  phone: NormalizedPhoneResult;
  error?: string;
} {
  const phone = normalizePhoneForWhatsApp(order.customer.phone);
  const message = buildOrderStageWhatsAppMessage(order, stage);

  if (!phone.valid) {
    return {
      ok: false,
      message,
      phone,
      error: phone.error ?? 'Customer phone number is unavailable or invalid.',
    };
  }

  return {
    ok: true,
    url: `https://wa.me/${phone.e164Digits}?text=${encodeURIComponent(message)}`,
    message,
    phone,
  };
}
