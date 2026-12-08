/**
 * Email Service — nodemailer (Gmail SMTP) + Twilio SMS
 *
 * Email: nodemailer via Gmail SMTP — full HTML, no restrictions.
 *   Setup: generate a Gmail App Password at
 *   myaccount.google.com → Security → 2-Step Verification → App passwords
 *   Set SMTP_USER and SMTP_PASS in .env
 *
 * SMS: Twilio Messaging API (optional — set TWILIO_PHONE_FROM in .env)
 */
import nodemailer from 'nodemailer';
import axios from 'axios';
import logger from '../../utils/logger.js';

// ── Nodemailer transporter (lazy — created on first use) ─────────────────
let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;

  _transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: false },
  });

  return _transporter;
}

// ── Branded HTML templates ───────────────────────────────────────────────
function baseLayout(headerColor, headerTitle, bodyHtml) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0A0A1A;font-family:Inter,Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:40px 20px">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#13132A;border-radius:16px;overflow:hidden;border:1px solid rgba(108,99,255,0.2)">
        <!-- Header -->
        <tr><td style="background:${headerColor};padding:28px 40px">
          <span style="color:#fff;font-size:22px;font-weight:800">⚡ Career Copilot</span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:36px 40px;color:#E0E0FF">
          ${bodyHtml}
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);font-size:12px;color:#6B6B8A;text-align:center">
          Career Copilot · Autonomous AI Career Agent · <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}" style="color:#6C63FF">Open Dashboard</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const templates = {
  'email-verification': (d) => ({
    subject: '✉️ Verify your Career Copilot account',
    html: baseLayout(
      'linear-gradient(135deg,#6C63FF,#00D4AA)',
      'Email Verification',
      `<h2 style="color:#fff;margin-top:0">Welcome, ${d.firstName}! 👋</h2>
       <p style="color:#9B9BBC;line-height:1.7">Your autonomous career agent is ready. Click below to verify your email and activate it.</p>
       <a href="${d.verificationUrl}" style="display:inline-block;margin:24px 0;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">Verify Email →</a>
       <p style="color:#6B6B8A;font-size:12px;margin-top:16px">Link expires in 24 hours.</p>`
    ),
  }),

  'password-reset': (d) => ({
    subject: '🔑 Reset your Career Copilot password',
    html: baseLayout(
      'linear-gradient(135deg,#FF6B6B,#cc4444)',
      'Password Reset',
      `<h2 style="color:#fff;margin-top:0">Password Reset Request</h2>
       <p style="color:#9B9BBC;line-height:1.7">Hi ${d.firstName}, click below to reset your password.</p>
       <a href="${d.resetUrl}" style="display:inline-block;margin:24px 0;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">Reset Password →</a>
       <p style="color:#6B6B8A;font-size:12px;margin-top:16px">Expires in 1 hour. If you didn't request this, ignore this email.</p>`
    ),
  }),

  'application-submitted': (d) => ({
    subject: `✅ Application submitted — ${d.jobTitle} at ${d.company}`,
    html: baseLayout(
      'linear-gradient(135deg,#00D4AA,#00A882)',
      'Application Submitted',
      `<h2 style="color:#fff;margin-top:0">Application Submitted ✓</h2>
       <p style="color:#9B9BBC">Your Career Copilot submitted your application for:</p>
       <div style="background:rgba(0,212,170,0.08);border:1px solid rgba(0,212,170,0.2);border-radius:12px;padding:20px;margin:20px 0">
         <div style="font-size:18px;font-weight:700;color:#fff">${d.jobTitle}</div>
         <div style="color:#00D4AA;font-weight:600;margin-top:4px">${d.company}</div>
       </div>
       <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/applications" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700">View Application →</a>`
    ),
  }),

  'new-job-match': (d) => ({
    subject: `🎯 ${d.matchScore}% match — ${d.jobTitle} at ${d.company}`,
    html: baseLayout(
      'linear-gradient(135deg,#6C63FF,#00D4AA)',
      'New Job Match',
      `<h2 style="color:#fff;margin-top:0">New Job Match Found ✨</h2>
       <div style="display:flex;gap:16px;align-items:center;background:rgba(108,99,255,0.1);border:1px solid rgba(108,99,255,0.3);border-radius:12px;padding:20px;margin-bottom:20px">
         <div style="font-size:48px;font-weight:900;color:#6C63FF;line-height:1">${d.matchScore}%</div>
         <div>
           <div style="font-size:17px;font-weight:700;color:#fff">${d.jobTitle}</div>
           <div style="color:#00D4AA;font-weight:600">${d.company}</div>
           <div style="color:#9B9BBC;font-size:13px;margin-top:4px">match score</div>
         </div>
       </div>
       <p style="color:#9B9BBC;line-height:1.7">Your tailored resume and cover letter are ready. Review before the agent applies automatically.</p>
       <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/jobs" style="display:inline-block;margin-top:16px;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700">View Job →</a>`
    ),
  }),

  'agent-started': (d) => ({
    subject: `🚀 Your Career Copilot agent is now running, ${d.firstName}!`,
    html: baseLayout(
      'linear-gradient(135deg,#6C63FF,#00D4AA)',
      'Agent Started',
      `<h2 style="color:#fff;margin-top:0">Agent activated, ${d.firstName}! 🤖</h2>
       <p style="color:#9B9BBC;line-height:1.7">Your autonomous career agent is now running 24/7. Here's what it's doing for you right now:</p>
       <div style="display:flex;flex-direction:column;gap:12px;margin:20px 0">
         ${['🔍 Searching 20+ company career pages every 3 hours','📊 Evaluating your eligibility for every job found','📄 Generating tailored ATS-optimised resumes','✉️ Writing personalised cover letters','🚀 Preparing and tracking applications'].map(item =>
           `<div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:12px 16px;color:#E0E0FF;font-size:14px">${item}</div>`
         ).join('')}
       </div>
       <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/dashboard" style="display:inline-block;margin-top:8px;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Open Dashboard →</a>`
    ),
  }),

  'generic': (d) => ({
    subject: d.subject || 'Career Copilot Update',
    html: baseLayout(
      'linear-gradient(135deg,#6C63FF,#00D4AA)',
      'Update',
      `<p style="color:#9B9BBC;line-height:1.7">${d.message || d.subject || 'You have a new update from Career Copilot.'}</p>
       <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/dashboard" style="display:inline-block;margin-top:16px;padding:14px 32px;background:linear-gradient(135deg,#6C63FF,#4D45CC);color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Open Dashboard →</a>`
    ),
  }),
};

/**
 * Send email via nodemailer (Gmail SMTP).
 */
export async function sendEmail({ to, subject, template = 'generic', data = {}, html }) {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass || smtpPass === 'your_gmail_app_password_here') {
    logger.warn(`[Email] SMTP not configured — skipping email to ${to}`);
    return;
  }

  const tplFn = templates[template];
  const content = tplFn
    ? tplFn(data)
    : { subject: subject || 'Career Copilot', html: html || `<p>${data.message || ''}</p>` };

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"${process.env.EMAIL_FROM_NAME || 'Career Copilot'}" <${process.env.EMAIL_FROM || smtpUser}>`,
      to,
      subject: content.subject,
      html: content.html,
    });
    logger.info(`[Email] ✓ Sent to ${to} | messageId: ${info.messageId}`);
    return info;
  } catch (err) {
    logger.error(`[Email] Failed for ${to}: ${err.message}`);
    // Don't throw — email failures must not break core flows
  }
}

/**
 * Send SMS via Twilio Messaging API.
 * Requires TWILIO_PHONE_FROM in .env
 */
export async function sendSMS({ to, message }) {
  const sid   = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from  = process.env.TWILIO_PHONE_FROM;

  if (!sid || !token || !from) {
    logger.warn('[SMS] Twilio phone not configured — skipping SMS');
    return;
  }

  try {
    const response = await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      new URLSearchParams({ From: from, To: to, Body: message }),
      {
        auth: { username: sid, password: token },
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      }
    );
    logger.info(`[SMS] ✓ Sent to ${to}: ${response.data?.sid}`);
    return response.data;
  } catch (err) {
    logger.error(`[SMS] Failed to ${to}:`, err.response?.data?.message || err.message);
  }
}
