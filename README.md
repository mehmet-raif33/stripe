# 💳 Stripe Integration - Next.js & Supabase

This project provides a ready-to-use Stripe payment integration for your Next.js and Supabase applications. It includes essential features like subscription management, checkout sessions, and customer portal integration.

## 📋 Table of Contents

- [Features](#features)
- [Installation](#installation)
- [Stripe Integration](#stripe-integration)
- [Usage](#usage)
- [Database Schema](#database-schema)
- [Webhook Setup](#webhook-setup)
- [Advanced Features](#advanced-features)
- [Troubleshooting](#troubleshooting)

## ✨ Features

- ✅ **Checkout Session Creation**: Redirect users to Stripe Checkout page
- ✅ **Billing Portal**: Portal integration for customers to manage their subscriptions
- ✅ **Multiple Plan Support**: FREE, PRO, and TEAM plans
- ✅ **Supabase Integration**: User authentication and subscription management
- ✅ **TypeScript Support**: Full type safety
- ✅ **Server Actions**: Compatible with Next.js 13+ App Router

## 🚀 Installation

### 1. Install Dependencies

```bash
npm install stripe
# or
yarn add stripe
# or
pnpm add stripe
```

### 2. Set Up Environment Variables

Add the following variables to your `.env.local` file:

```env
# Stripe API Keys
STRIPE_SECRET_KEY=sk_test_... # or sk_live_... (for production)
STRIPE_PUBLISHABLE_KEY=pk_test_... # or pk_live_... (for production)

# Stripe Price IDs (obtained from Stripe Dashboard)
STRIPE_PRICE_FREE=price_... # For Free plan (optional)
STRIPE_PRICE_PRO=price_... # For Pro plan
STRIPE_PRICE_TEAM=price_... # For Team plan

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000 # For development
# NEXT_PUBLIC_APP_URL=https://yourdomain.com # For production

# Supabase (if you already have it)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Add Files to Your Project

Copy the `actions.ts` and `config.ts` files from this folder to an appropriate folder in your project (e.g., `lib/stripe/` or `app/actions/stripe/`).

## 🔧 Stripe Integration

### Step 1: Create a Stripe Account

1. Go to [Stripe Dashboard](https://dashboard.stripe.com/register) and create an account
2. Get your test API keys to work in test mode

### Step 2: Create Products and Pricing

In Stripe Dashboard:

1. Go to the **Products** tab
2. Create a product for each plan:
   - **Free Plan** (optional)
   - **Pro Plan**
   - **Team Plan**
3. Create a **Price** for each product:
   - **Billing period**: Monthly or Yearly
   - **Price**: Your plan price
   - **Currency**: TRY, USD, EUR, etc.
4. Copy the ID of each Price you created (example: `price_1ABC123...`)

### Step 3: Add Price IDs to Environment Variables

```env
STRIPE_PRICE_PRO=price_1ABC123def456GHI789jkl
STRIPE_PRICE_TEAM=price_1XYZ789abc123DEF456ghi
```

### Step 4: Enable Billing Portal

1. In Stripe Dashboard, go to **Settings** > **Billing** > **Customer portal**
2. Enable the Customer portal
3. Configure your desired settings:
   - Allow customers to cancel subscriptions
   - Plan change permissions
   - Invoice history viewing

## 💻 Usage

### Creating a Checkout Session

Use it in a button or form:

```tsx
'use client';

import { createCheckoutSession } from '@/lib/stripe/actions';

export default function PricingButton({ planType }: { planType: 'PRO' | 'TEAM' }) {
  const handleSubscribe = async () => {
    try {
      await createCheckoutSession(planType);
    } catch (error) {
      console.error('Checkout error:', error);
      // Show error message to user
    }
  };

  return (
    <button onClick={handleSubscribe}>
      Subscribe to {planType} Plan
    </button>
  );
}
```

### Redirecting to Billing Portal

For users to manage their subscriptions:

```tsx
'use client';

import { createPortalSession } from '@/lib/stripe/actions';

export default function ManageSubscriptionButton() {
  const handleManage = async () => {
    try {
      await createPortalSession();
    } catch (error) {
      console.error('Portal error:', error);
    }
  };

  return (
    <button onClick={handleManage}>
      Manage Subscription
    </button>
  );
}
```

### Using Plan Information

```tsx
import { PLANS } from '@/lib/stripe/config';

export default function PricingPage() {
  return (
    <div>
      {Object.entries(PLANS).map(([key, plan]) => (
        <div key={key}>
          <h2>{plan.name}</h2>
          <p>${plan.price}/month</p>
          <ul>
            {plan.features.map((feature, i) => (
              <li key={i}>{feature}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
```

## 🗄️ Database Schema

You need to create the `subscriptions` table in Supabase:

```sql
-- subscriptions table
CREATE TABLE subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id TEXT,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('FREE', 'PRO', 'TEAM')),
  status TEXT NOT NULL CHECK (status IN ('active', 'canceled', 'past_due', 'trialing')),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_stripe_customer_id ON subscriptions(stripe_customer_id);
CREATE INDEX idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

## 🔔 Webhook Setup

Create an API route to handle Stripe webhooks:

`app/api/webhooks/stripe/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = await createClient();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const planType = session.metadata?.planType;

      if (userId && session.customer) {
        // Create or update subscription
        await supabase.from('subscriptions').upsert({
          user_id: userId,
          stripe_customer_id: session.customer as string,
          stripe_subscription_id: session.subscription as string,
          plan_type: planType,
          status: 'active',
        });
      }
      break;
    }

    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      
      await supabase
        .from('subscriptions')
        .update({
          status: subscription.status,
          stripe_price_id: subscription.items.data[0]?.price.id,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          cancel_at_period_end: subscription.cancel_at_period_end,
        })
        .eq('stripe_subscription_id', subscription.id);
      break;
    }

    case 'invoice.payment_succeeded': {
      const invoice = event.data.object as Stripe.Invoice;
      // Actions to take when payment succeeds
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      // Actions to take when payment fails
      break;
    }
  }

  return NextResponse.json({ received: true });
}
```

### Add Webhook Endpoint to Stripe

1. In Stripe Dashboard, go to **Developers** > **Webhooks**
2. Click **Add endpoint**
3. Enter your endpoint URL: `https://yourdomain.com/api/webhooks/stripe`
4. Select events to listen for:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the webhook secret and add it to your `.env.local` file:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

## 🎯 Advanced Features

### 1. Check User Subscription Status

```typescript
import { createClient } from '@/lib/supabase/server';

export async function getUserSubscription(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  return data;
}

export async function checkPlanLimit(userId: string, feature: 'proposals' | 'templates' | 'storage') {
  const subscription = await getUserSubscription(userId);
  const plan = PLANS[subscription?.plan_type || 'FREE'];
  const limit = plan.limits[feature];
  
  return limit === -1 ? true : /* check usage limit */;
}
```

### 2. Promotion Code Support

Update the `createCheckoutSession` function:

```typescript
export async function createCheckoutSession(
  planType: 'PRO' | 'TEAM',
  promotionCode?: string
) {
  // ... existing code ...
  
  const session = await stripe.checkout.sessions.create({
    // ... existing parameters ...
    discounts: promotionCode ? [{ promotion_code: promotionCode }] : undefined,
  });
  
  // ...
}
```

### 3. Trial Period

Add trial period when creating Price in Stripe Dashboard or in code:

```typescript
const session = await stripe.checkout.sessions.create({
  // ...
  subscription_data: {
    trial_period_days: 14, // 14-day trial
  },
});
```

### 4. Metrics and Analytics

Fetch subscription metrics using Stripe API:

```typescript
import { getStripe } from './config';

export async function getSubscriptionMetrics() {
  const stripe = getStripe();
  
  // Calculate MRR (Monthly Recurring Revenue)
  const subscriptions = await stripe.subscriptions.list({
    status: 'active',
  });
  
  let mrr = 0;
  for (const sub of subscriptions.data) {
    mrr += (sub.items.data[0]?.price.unit_amount || 0) / 100;
  }
  
  return { mrr, activeSubscriptions: subscriptions.data.length };
}
```

### 5. Email Notifications

Send emails in Stripe webhooks:

```typescript
case 'checkout.session.completed': {
  // ... existing code ...
  
  // Send email (Resend, SendGrid, etc.)
  await sendWelcomeEmail(user.email, planType);
  
  break;
}
```

### 6. Multi-Currency Support

Extend plan configuration:

```typescript
export const PLANS = {
  PRO: {
    // ...
    prices: {
      USD: { priceId: process.env.STRIPE_PRICE_PRO_USD },
      EUR: { priceId: process.env.STRIPE_PRICE_PRO_EUR },
      TRY: { priceId: process.env.STRIPE_PRICE_PRO_TRY },
    },
  },
};
```

### 7. Annual Subscription Option

```typescript
export async function createCheckoutSession(
  planType: 'PRO' | 'TEAM',
  billingPeriod: 'monthly' | 'yearly' = 'monthly'
) {
  const priceId = billingPeriod === 'yearly' 
    ? PLANS[planType].yearlyPriceId 
    : PLANS[planType].priceId;
  
  // ...
}
```

## 🐛 Troubleshooting

### "Stripe is not configured yet" Error

- Make sure `STRIPE_PRICE_PRO` and `STRIPE_PRICE_TEAM` variables are correctly set in `.env.local` file
- Ensure Price IDs start with `price_`

### "No subscription found" Error

- Make sure the user has a record in the `subscriptions` table
- Ensure webhooks are working properly

### Webhook Not Working

- Check that the webhook secret is correctly configured
- Check in Stripe Dashboard that webhook events are being sent
- Make sure your endpoint URL is correct

### Redirect Not Working

- Make sure `NEXT_PUBLIC_APP_URL` variable is correctly configured
- Ensure you're using HTTPS in production

## 📚 Resources

- [Stripe Documentation](https://stripe.com/docs)
- [Stripe Checkout](https://stripe.com/docs/payments/checkout)
- [Stripe Billing Portal](https://stripe.com/docs/billing/subscriptions/integrating-customer-portal)
- [Stripe Webhooks](https://stripe.com/docs/webhooks)
- [Next.js Server Actions](https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations)
- [Supabase Documentation](https://supabase.com/docs)

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

---

**Note**: Make sure to test all flows in test mode before going to production!
