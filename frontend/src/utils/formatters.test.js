import test from 'node:test';
import assert from 'node:assert';
import { formatSalaryRange } from './formatters.js';

test('formats INR salary ranges in lakhs', () => {
  assert.strictEqual(formatSalaryRange(1800000, 2800000), '₹18.0L – ₹28.0L');
});

test('formats monthly salary ranges', () => {
  assert.strictEqual(formatSalaryRange(60000, 85000, 'INR', 'monthly'), '₹60k – ₹85k/mo');
});

test('shows a fallback for undisclosed salary', () => {
  assert.strictEqual(formatSalaryRange(null, null), 'Competitive');
});
