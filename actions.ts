'use server';

import { createClient } from '@/lib/supabase/server';
import { getStripe, PLANS } from './config';
import { redirect } from 'next/navigation';

export async function createCheckoutSession(planType: 'PRO' | 'TEAM') {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Unauthorized');
  }

  const plan = PLANS[planType];

  // Check if Stripe is properly configured
  if (!plan.priceId || plan.priceId.startsWith('price_your-')) {
    throw new Error(
      'Stripe is not configured yet. Please set up your Stripe Price IDs in the environment variables.'
    );
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      customer_email: user.email,
      line_items: [
        {
          price: plan.priceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing?canceled=true`,
      metadata: {
        userId: user.id,
        planType,
      },
    });

    if (!session.url) {
      throw new Error('Failed to create checkout session');
    }

    // Redirect is outside try-catch because Next.js redirect throws a special error
    redirect(session.url);
  } catch (error: any) {
    // Check if it's a Next.js redirect (which is normal behavior)
    if (error?.message === 'NEXT_REDIRECT') {
      throw error; // Re-throw to let Next.js handle the redirect
    }
    
    console.error('Stripe checkout error:', error);
    throw new Error(
      error?.message?.includes('No such price')
        ? 'Invalid Stripe configuration. Please contact support.'
        : 'Failed to create checkout session. Please try again.'
    );
  }
}

export async function createPortalSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Unauthorized');
  }

  // Get user's subscription
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .single();

  if (!subscription?.stripe_customer_id) {
    throw new Error('No subscription found');
  }

  const stripe = getStripe();
  const portalSession = await stripe.billingPortal.sessions.create({
    customer: subscription.stripe_customer_id,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
  });

  redirect(portalSession.url);
}

