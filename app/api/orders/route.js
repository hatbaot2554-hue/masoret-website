import { NextResponse } from 'next/server';
import { priceOrderItems, OrderValidationError } from '../../lib/orderPricing.mjs';
import { getShippingFromSource } from '../../lib/shippingQuote.mjs';
import { validateOrderShipping, ShippingValidationError } from '../../lib/orderShipping.mjs';
import { checkoutGuard } from '../../lib/checkoutGuard.mjs';
import { validateAttachment } from '../../lib/validateAttachment.mjs';
const DASHBOARD_URL = 'https://masoret-dashboard.vercel.app';
const DASHBOARD_ORDERS_API_SECRET = process.env.DASHBOARD_ORDERS_API_SECRET || '';

function generateOrderId(dbId) {
  if (dbId) {
    const numeric = String(dbId).replace(/\D/g, '')
    // ✅ מספר הזמנה ארוך: כל המזהה
    return numeric;
  }
  return String(Date.now());
}

export async function POST(request) {
  try {
    const requestKey = request.headers.get('idempotency-key');
    if (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey)) return NextResponse.json({ error: 'יש לרענן את הסל לפני שליחת הבקשה.' }, { status: 400 });
    const guard = await checkoutGuard(request, 'order');
    if (guard !== 200) return NextResponse.json({ error: guard === 429 ? 'נשלחו בקשות רבות. נסו שוב בעוד כמה דקות.' : 'לא ניתן לשלוח הזמנה כרגע. נסו שוב מאוחר יותר.' }, { status: guard });
    const body = await request.json();
    const { firstName, lastName, email, phone, address, city, items, note, source, utm_source, coupon } = body;

    if (!firstName || !lastName || !email || !phone || !address || !city || !items?.length) {
      return NextResponse.json({ error: 'יש למלא את כל שדות החובה' }, { status: 400 });
    }

    if (!Array.isArray(items) || items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1 || !Number.isFinite(Number(item.price)) || Number(item.price) < 0)) {
      return NextResponse.json({ error: 'מחיר או כמות לא תקינים' }, { status: 400 });
    }
    const shippingAddress = body.altAddress || { firstName, lastName, address, city, phone };
    if (!shippingAddress.address || !shippingAddress.city || !shippingAddress.phone) return NextResponse.json({ error: 'יש להשלים כתובת משלוח' }, { status: 400 });
    const productIds = [...new Set(items.map((item) => String(item?.sourceProductId || '')).filter(Boolean))]
    if (!productIds.length) throw new Error('Catalog unavailable')
    const catalogResponse = await fetch(
      `${DASHBOARD_URL}/api/products?ids=${encodeURIComponent(productIds.join(','))}`,
      { cache: 'no-store', signal: AbortSignal.timeout(15000) }
    )
    if (!catalogResponse.ok) throw new Error('Catalog unavailable')
    const catalogData = await catalogResponse.json()
    const catalog = Array.isArray(catalogData) ? catalogData : catalogData.products || []
    if (!catalog.length) throw new Error('Catalog unavailable')
    const priced = priceOrderItems(items, catalog);
    try {
      let attachmentBytes = 0;
      for (const item of priced.items) {
        item.sketchFile = await validateAttachment(item.sketchFile);
        attachmentBytes += item.sketchFile?.size || 0;
        if (item.engraving) delete item.engraving.sketchFile;
      }
      if (attachmentBytes > 2 * 1024 * 1024) throw new Error('Attachments exceed order limit');
    } catch {
      return NextResponse.json({ error: 'קובץ ההטבעה אינו תקין. יש להעלות תמונת PNG או JPEG, עד 2MB בסך הכול.' }, { status: 400 });
    }
    const shipping = await validateOrderShipping(body, priced.items, shippingAddress, getShippingFromSource);
    const shippingPrice = shipping.amount;
    const customerPrice = priced.subtotal;
    const costPrice = priced.cost;

    const orderData = {
      customer_name: `${firstName} ${lastName}`,
      customer_phone: phone,
      customer_email: email.toLowerCase(),
      customer_address: `${shippingAddress.address}, ${shippingAddress.city}`,
      shipping_price: shippingPrice,
      shipping_method: shipping.method,
      items: priced.items,
      total_price: customerPrice,
      cost_price: costPrice,
      profit: customerPrice - costPrice,
      payment_method: 'pending',
      notes: [note || '', `משלוח: ${{ home: 'משלוח עד הבית', pickup: 'איסוף מנקודת מסירה', self: 'איסוף מהחנות (ללא תשלום)' }[shipping.method]} (₪${shippingPrice})`].filter(Boolean).join(' | '),
      source: source || 'direct',
      utm_source: utm_source || '',
      coupon: coupon?.code ? coupon : null
    };

    const response = await fetch(`${DASHBOARD_URL}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'idempotency-key': requestKey,
        ...(DASHBOARD_ORDERS_API_SECRET ? { 'x-dashboard-orders-secret': DASHBOARD_ORDERS_API_SECRET } : {}),
      },
      body: JSON.stringify(orderData)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}))
      throw new Error(errData.error || `שגיאה מהשרת (${response.status})`)
    }

    const saved = await response.json();

    if (!saved?.id) {
      throw new Error('לא התקבל מזהה הזמנה מהשרת')
    }

    const orderId = saved.our_order_id || (saved.order_number ? String(saved.order_number) : generateOrderId(saved.id))

    return NextResponse.json({
      success: true,
      ourOrderId: orderId,
      fullId: saved.id,
      message: 'ההזמנה התקבלה בהצלחה!'
    });

  } catch (e) {
    if (e instanceof OrderValidationError || e instanceof ShippingValidationError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: 'לא ניתן ליצור הזמנה כרגע. נסה שוב מאוחר יותר.' }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const account = searchParams.get('account')?.trim();
    const orderNumber = searchParams.get('order')?.trim();
    const email = searchParams.get('email')?.trim().toLowerCase();
    const contact = searchParams.get('contact')?.trim();

    if (account) {
      const response = await fetch(
        `${DASHBOARD_URL}/api/orders?account=${encodeURIComponent(account)}`,
        {
          cache: 'no-store',
          headers: {
            'x-customer-token': request.headers.get('x-customer-token') || '',
            ...(process.env.DASHBOARD_ORDERS_API_SECRET ? { 'x-dashboard-orders-secret': process.env.DASHBOARD_ORDERS_API_SECRET } : {}),
          },
        }
      );
      const data = await response.json().catch(() => ({}));
      return NextResponse.json(data, { status: response.status });
    }

    const lookupValue = contact || email
    if (!orderNumber || !lookupValue) {
      return NextResponse.json({ error: 'חסרים פרטים' }, { status: 400 });
    }

    const isEmail = lookupValue.includes('@')

    if (!isEmail) {
      const response = await fetch(
        `${DASHBOARD_URL}/api/orders?order=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(lookupValue)}`,
        {
          cache: 'no-store',
          headers: {
            'x-customer-token': request.headers.get('x-customer-token') || '',
          },
        }
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return NextResponse.json({ error: data.error || 'הזמנה לא נמצאה' }, { status: response.status })
      }
      return NextResponse.json(data.order ? { order: data.order } : data)
    }

    const response = await fetch(
      `${DASHBOARD_URL}/api/orders?order=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(lookupValue)}`,
      {
        cache: 'no-store',
        headers: {
          'x-customer-token': request.headers.get('x-customer-token') || '',
        },
      }
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}))
      return NextResponse.json(
        { error: errData.error || 'הזמנה לא נמצאה' },
        { status: response.status }
      )
    }

    const data = await response.json();
    return NextResponse.json(data);

  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'לא ניתן לבדוק הזמנה כרגע.' }, { status: 500 });
  }
}

