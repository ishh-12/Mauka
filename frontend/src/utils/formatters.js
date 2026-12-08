export function formatSalaryRange(min, max, currency = 'INR', period = 'annual') {
  if (!min && !max) return 'Competitive';
  const symbol = currency === 'INR' ? '₹' : '$';
  const fmt = (n) => {
    if (currency === 'INR' && n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${Math.round(n / 1000)}k`;
    return String(n);
  };
  const suffix = period === 'monthly' ? '/mo' : '';
  if (min && max) return `${symbol}${fmt(min)} – ${symbol}${fmt(max)}${suffix}`;
  return `${symbol}${fmt(min || max)}${suffix}`;
}
