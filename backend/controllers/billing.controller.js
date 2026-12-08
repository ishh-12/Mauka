import User from '../models/User.js';
import { sendSuccess } from '../utils/response.js';
import { createError } from '../utils/errors.js';

export const PLANS = [
  {
    id: 'free',
    name: 'Starter',
    priceInr: 0,
    priceUsd: 0,
    period: 'forever',
    credits: 10,
    badge: 'Try Free',
    description: 'Explore newly launched roles and test tailored resumes.',
    features: [
      '10 auto-apply credits / month',
      'India, Bengaluru & Remote job feeds',
      'AI match scoring & eligibility checks',
      'Tailored DOCX resume & cover letter preview',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Copilot',
    priceInr: 799,
    priceUsd: 12,
    period: 'month',
    credits: 150,
    badge: 'Most Popular',
    description: 'Built for active job seekers targeting startups, MNCs & abroad roles.',
    features: [
      '150 auto-apply credits / month',
      'Priority sync from Official Sites, UseAstra, LinkedIn & Internshala',
      'Unlimited tailored resumes & cover letters',
      '24/7 autonomous discovery & auto-apply agent',
      'LinkedIn headline & About optimiser',
    ],
  },
  {
    id: 'turbo',
    name: 'Turbo Unlimited',
    priceInr: 1999,
    priceUsd: 29,
    period: 'month',
    credits: 1000,
    badge: 'Maximum Speed',
    description: 'High-volume autonomous applying with instant priority tailoring.',
    features: [
      '1,000 auto-apply credits / month',
      'Instant alerts for newly launched startup & abroad roles',
      'Dedicated multi-tone cover letters & ATS keyword tuning',
      'Priority background agent execution',
    ],
  },
];

export async function getPlans(req, res) {
  let current = null;
  if (req.userId) {
    const user = await User.findById(req.userId).select('plan applicationCredits planUpdatedAt');
    if (user) {
      current = {
        plan: user.plan || 'free',
        applicationCredits: user.applicationCredits ?? 10,
        planUpdatedAt: user.planUpdatedAt,
      };
    }
  }
  sendSuccess(res, { plans: PLANS, current });
}

export async function subscribePlan(req, res, next) {
  const { planId } = req.body;
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) return next(createError(400, 'Invalid plan selected'));

  const user = await User.findByIdAndUpdate(
    req.userId,
    {
      plan: plan.id,
      applicationCredits: plan.credits,
      planUpdatedAt: new Date(),
    },
    { new: true }
  ).select('plan applicationCredits planUpdatedAt');

  if (!user) return next(createError(404, 'User not found'));

  sendSuccess(
    res,
    {
      plan: user.plan,
      applicationCredits: user.applicationCredits,
      planUpdatedAt: user.planUpdatedAt,
    },
    `Switched to ${plan.name} (${plan.credits} auto-apply credits active)`
  );
}
