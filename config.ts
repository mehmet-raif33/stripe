import Stripe from 'stripe';

// Lazy initialization to avoid build-time errors
let stripeInstance: Stripe | null = null;

export const getStripe = () => {
  if (!stripeInstance) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY is not configured');
    }
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2025-02-24.acacia',
      typescript: true,
    });
  }
  return stripeInstance;
};

export const PLANS = {
  FREE: {
    name: 'Free',
    price: 0,
    priceId: process.env.STRIPE_PRICE_FREE || '',
    features: [
      '5 AI proposals per month',
      'Basic templates',
      'Email support',
    ],
    limits: {
      proposals: 5,
      templates: 10,
      storage: 100 * 1024 * 1024, // 100MB
    },
  },
  PRO: {
    name: 'Pro',
    price: 1,
    priceId: process.env.STRIPE_PRICE_PRO || '',
    features: [
      'Unlimited AI proposals',
      'Advanced templates',
      'Priority support',
      'PDF export',
      'Analytics dashboard',
    ],
    limits: {
      proposals: -1, // unlimited
      templates: -1,
      storage: 10 * 1024 * 1024 * 1024, // 10GB
    },
  },
  TEAM: {
    name: 'Team',
    price: 2,
    priceId: process.env.STRIPE_PRICE_TEAM || '',
    features: [
      'Everything in Pro',
      'Up to 10 team members',
      'Shared templates',
      'Team analytics',
      'White-label options',
    ],
    limits: {
      proposals: -1,
      templates: -1,
      storage: 100 * 1024 * 1024 * 1024, // 100GB
      teamMembers: 10,
    },
  },
} as const;

export type PlanType = keyof typeof PLANS;

