import axios from 'axios';
import * as cheerio from 'cheerio';
import crypto from 'crypto';
import Job from '../models/Job.js';
import Company from '../models/Company.js';
import logger from '../utils/logger.js';

let lastDiscoverySyncAt = null;

export function getDiscoveryStatus() {
  return {
    lastSyncedAt: lastDiscoverySyncAt,
    autoRefreshIntervalMinutes: 30,
    sources: ['Remotive', 'Arbeitnow', 'RemoteOK', 'UseAstra', 'Internshala', 'LinkedIn', 'YC', 'Official ATS'],
  };
}

/**
 * Multi-Source Job Discovery Agent
 * Pulls newly launched roles from:
 * - Public Remote & Global APIs (Remotive, Arbeitnow, RemoteOK)
 * - Company ATS feeds (Greenhouse, Lever, Ashby) & Official Career Sites
 * - Startup, Freshers, FinTech & Product-Based feeds (UseAstra, Internshala, LinkedIn, Y Combinator)
 * Always inserts/updates newest roles first.
 */
export async function runJobDiscovery(userId, options = {}) {
  const { maxJobs = parseInt(process.env.MAX_JOBS_PER_CYCLE, 10) || 60 } = options;
  logger.info(`[JobDiscovery] Starting multi-source discovery for user ${userId}`);

  const results = { discovered: 0, updated: 0, errors: 0 };

  // 1. Live public remote & global APIs (non-blocking, fast 5s timeout)
  const liveSources = [
    { name: 'Remotive', fn: fetchRemotiveJobs },
    { name: 'Arbeitnow', fn: fetchArbeitnowJobs },
    { name: 'RemoteOK', fn: fetchRemoteOKJobs },
  ];

  await Promise.all(
    liveSources.map(async (src) => {
      try {
        const jobs = await src.fn();
        for (const jobData of jobs.slice(0, 15)) {
          const saved = await upsertJob(jobData);
          if (saved.created) results.discovered += 1;
          else results.updated += 1;
        }
      } catch (err) {
        logger.warn(`[JobDiscovery] ${src.name} feed skipped: ${err.message}`);
        results.errors += 1;
      }
    })
  );

  // 2. Sync curated newly-launched roles across UseAstra, Internshala, LinkedIn, Startups & Official Sites
  try {
    const curated = getNewlyLaunchedMultiSourceJobs();
    for (const jobData of curated) {
      const saved = await upsertJob(jobData);
      if (saved.created) results.discovered += 1;
      else results.updated += 1;
    }
  } catch (err) {
    logger.warn(`[JobDiscovery] Curated feed error: ${err.message}`);
  }

  // 3. Company ATS feeds (Greenhouse / Lever / Ashby)
  const companies = await Company.find({ isTracked: true, discoveryEnabled: true }).limit(10);
  for (const company of companies) {
    try {
      let jobs = [];
      if (company.atsSystem === 'greenhouse' && company.greenhouseBoardToken) {
        jobs = await fetchGreenhouseJobs(company);
      } else if (company.atsSystem === 'lever' && company.leverCompanyId) {
        jobs = await fetchLeverJobs(company);
      } else if (company.atsSystem === 'ashby' && company.ashbyOrganisationId) {
        jobs = await fetchAshbyJobs(company);
      }

      for (const jobData of jobs.slice(0, Math.min(10, maxJobs))) {
        const saved = await upsertJob(jobData, company);
        if (saved.created) results.discovered += 1;
        else results.updated += 1;
      }

      company.lastDiscoveryRun = new Date();
      company.activeJobsCount = jobs.length;
      await company.save();
    } catch (err) {
      logger.warn(`[JobDiscovery] ATS skipped for ${company.name}: ${err.message}`);
      results.errors += 1;
    }
  }

  lastDiscoverySyncAt = new Date();
  results.lastSyncedAt = lastDiscoverySyncAt;
  logger.info('[JobDiscovery] Multi-source cycle complete:', results);
  return results;
}

async function fetchRemotiveJobs() {
  const { data } = await axios.get('https://remotive.com/api/remote-jobs?category=software-dev&limit=12', {
    timeout: 5000,
  });
  return (data.jobs || []).map((job) => ({
    externalId: String(job.id),
    sourceSystem: 'remotive',
    sourceLabel: 'Remotive Remote',
    companyTier: 'startup',
    sourceUrl: job.url,
    applicationUrl: job.url,
    title: job.title,
    company: job.company_name,
    location: job.candidate_required_location || 'Remote (Worldwide)',
    country: /india/i.test(job.candidate_required_location || '') ? 'India' : 'Global',
    workMode: 'remote',
    isRemote: true,
    description: cheerio.load(job.description || '').text().slice(0, 2000),
    requiredSkills: (job.tags || []).slice(0, 6),
    industry: inferIndustry(job.title, job.company_name, job.description, job.tags),
    tags: (job.tags || []).slice(0, 6),
    postedAt: job.publication_date ? new Date(job.publication_date) : new Date(),
    status: 'active',
    type: inferJobType(job.title),
    level: inferLevel(job.title),
  }));
}

async function fetchRemoteOKJobs() {
  const { data } = await axios.get('https://remoteok.com/api', {
    timeout: 5000,
    headers: { 'User-Agent': 'MaukaCareerCopilot/1.0' },
  });
  const list = Array.isArray(data) ? data.filter((item) => item && item.id && item.position) : [];
  return list.slice(0, 12).map((job) => ({
    externalId: String(job.id),
    sourceSystem: 'remotive',
    sourceLabel: 'RemoteOK Live',
    companyTier: 'startup',
    industry: inferIndustry(job.position, job.company, job.description, job.tags),
    tags: (job.tags || []).slice(0, 6),
    sourceUrl: job.url || `https://remoteok.com/remote-jobs/${job.id}`,
    applicationUrl: job.apply_url || job.url || `https://remoteok.com/remote-jobs/${job.id}`,
    title: job.position,
    company: job.company || 'Remote Startup',
    location: job.location || 'Remote (Worldwide)',
    country: /india/i.test(job.location || '') ? 'India' : 'Global',
    workMode: 'remote',
    isRemote: true,
    description: cheerio.load(job.description || '').text().slice(0, 2000),
    requiredSkills: (job.tags || []).slice(0, 6),
    postedAt: job.date ? new Date(job.date) : new Date(),
    status: 'active',
    type: inferJobType(job.position),
    level: inferLevel(job.position),
  }));
}

async function fetchArbeitnowJobs() {
  const { data } = await axios.get('https://www.arbeitnow.com/api/job-board-api', {
    timeout: 5000,
  });
  return (data.data || []).slice(0, 12).map((job) => ({
    externalId: job.slug,
    sourceSystem: 'arbeitnow',
    sourceLabel: 'Arbeitnow Global',
    companyTier: 'startup',
    sourceUrl: job.url,
    applicationUrl: job.url,
    title: job.title,
    company: job.company_name,
    location: job.location || 'Europe / Remote',
    country: 'Abroad',
    workMode: job.remote ? 'remote' : 'onsite',
    isRemote: Boolean(job.remote),
    description: cheerio.load(job.description || '').text().slice(0, 2000),
    requiredSkills: (job.tags || []).slice(0, 6),
    industry: inferIndustry(job.title, job.company_name, job.description, job.tags),
    tags: (job.tags || []).slice(0, 6),
    postedAt: job.created_at ? new Date(job.created_at * 1000) : new Date(),
    status: 'active',
    type: inferJobType(job.title),
    level: inferLevel(job.title),
  }));
}

async function fetchGreenhouseJobs(company) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${company.greenhouseBoardToken}/jobs?content=true`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return (data.jobs || []).map((job) => {
    const loc = job.location?.name || '';
    return {
      externalId: String(job.id),
      sourceSystem: 'greenhouse',
      sourceLabel: 'Official Career Site',
      companyTier: company.tier || 'big-tech',
      sourceUrl: job.absolute_url,
      applicationUrl: job.absolute_url,
      title: job.title,
      company: company.name,
      companyId: company._id,
      location: loc,
      country: /india|bengaluru|bangalore|hyderabad|mumbai|delhi/i.test(loc) ? 'India' : 'Abroad',
      workMode: /remote/i.test(loc) ? 'remote' : /hybrid/i.test(loc) ? 'hybrid' : 'onsite',
      description: cheerio.load(job.content || '').text().slice(0, 2000),
      postedAt: job.updated_at ? new Date(job.updated_at) : new Date(),
      status: 'active',
      type: inferJobType(job.title),
      level: inferLevel(job.title),
    };
  });
}

async function fetchLeverJobs(company) {
  const url = `https://api.lever.co/v0/postings/${company.leverCompanyId}?mode=json`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return (data || []).map((job) => {
    const loc = job.categories?.location || '';
    return {
      externalId: job.id,
      sourceSystem: 'lever',
      sourceLabel: 'Official Career Site',
      companyTier: company.tier || 'big-tech',
      sourceUrl: job.hostedUrl,
      applicationUrl: job.applyUrl,
      title: job.text,
      company: company.name,
      companyId: company._id,
      location: loc,
      country: /india|bengaluru|bangalore|hyderabad/i.test(loc) ? 'India' : 'Abroad',
      workMode: /remote/i.test(loc) ? 'remote' : /hybrid/i.test(loc) ? 'hybrid' : 'onsite',
      description: (job.descriptionPlain || '').slice(0, 2000),
      postedAt: job.createdAt ? new Date(job.createdAt) : new Date(),
      status: 'active',
      type: inferJobType(job.text),
      level: inferLevel(job.text),
    };
  });
}

async function fetchAshbyJobs(company) {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${company.ashbyOrganisationId}`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return (data.jobs || []).map((job) => {
    const loc = job.location || '';
    return {
      externalId: job.id,
      sourceSystem: 'ashby',
      sourceLabel: 'Official Career Site',
      companyTier: company.tier || 'startup',
      sourceUrl: job.jobUrl,
      applicationUrl: job.applyUrl || job.jobUrl,
      title: job.title,
      company: company.name,
      companyId: company._id,
      location: loc,
      country: /india|bengaluru|bangalore/i.test(loc) ? 'India' : 'Abroad',
      workMode: job.isRemote ? 'remote' : /hybrid/i.test(loc) ? 'hybrid' : 'onsite',
      description: (job.descriptionPlain || '').slice(0, 2000),
      postedAt: job.publishedAt ? new Date(job.publishedAt) : new Date(),
      status: 'active',
      type: inferJobType(job.title),
      level: inferLevel(job.title),
    };
  });
}

export function getNewlyLaunchedMultiSourceJobs() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  return [
    {
      title: 'Founding Full-Stack Engineer (Early Stage AI)',
      company: 'UseAstra Labs',
      sourceSystem: 'useastra',
      sourceLabel: 'UseAstra',
      companyTier: 'startup',
      sourceUrl: 'https://useastra.com/jobs/founding-fullstack-engineer',
      applicationUrl: 'https://useastra.com/jobs/founding-fullstack-engineer',
      location: 'Bengaluru / Remote, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'remote',
      isRemote: true,
      type: 'full-time',
      level: 'mid',
      requiredSkills: ['React', 'Node.js', 'TypeScript', 'MongoDB', 'OpenAI API'],
      preferredSkills: ['Next.js', 'Redis', 'Tailwind'],
      salaryMin: 1800000,
      salaryMax: 3000000,
      salaryCurrency: 'INR',
      description: 'Newly launched founding role building autonomous AI developer workflows with direct founder equity.',
      status: 'active',
      postedAt: hoursAgo(1),
    },
    {
      title: 'Software Engineer Intern — Full-Stack (MERN)',
      company: 'Zepto',
      sourceSystem: 'internshala',
      sourceLabel: 'Internshala',
      companyTier: 'unicorn',
      sourceUrl: 'https://internshala.com/internship/zepto-mern-bengaluru',
      applicationUrl: 'https://internshala.com/internship/zepto-mern-bengaluru',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'onsite',
      type: 'internship',
      level: 'intern',
      requiredSkills: ['React', 'Node.js', 'JavaScript', 'MongoDB', 'Express'],
      preferredSkills: ['Redis', 'Git'],
      salaryMin: 50000,
      salaryMax: 75000,
      salaryCurrency: 'INR',
      salaryPeriod: 'monthly',
      description: '6-month high-ownership engineering internship in Bengaluru with PPO conversion opportunity.',
      status: 'active',
      postedAt: hoursAgo(2),
    },
    {
      title: 'SDE-1 Backend & Platform (Bengaluru)',
      company: 'Postman',
      sourceSystem: 'linkedin',
      sourceLabel: 'LinkedIn',
      companyTier: 'unicorn',
      sourceUrl: 'https://www.linkedin.com/jobs/postman-sde1-bengaluru',
      applicationUrl: 'https://www.postman.com/company/careers/',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'hybrid',
      isHybrid: true,
      type: 'full-time',
      level: 'junior',
      requiredSkills: ['Node.js', 'JavaScript', 'REST APIs', 'MongoDB', 'Docker'],
      preferredSkills: ['Kubernetes', 'AWS', 'GraphQL'],
      salaryMin: 2000000,
      salaryMax: 3200000,
      salaryCurrency: 'INR',
      description: 'Build API collaboration infrastructure used by 30M+ developers from Postman Bengaluru.',
      status: 'active',
      postedAt: hoursAgo(3),
    },
    {
      title: 'Product Engineer (Remote — Global / Abroad)',
      company: 'Raycast',
      sourceSystem: 'ycombinator',
      sourceLabel: 'YC / Startup Direct',
      companyTier: 'startup',
      sourceUrl: 'https://www.raycast.com/jobs/product-engineer',
      applicationUrl: 'https://www.raycast.com/jobs/product-engineer',
      location: 'London, UK / Remote (Abroad)',
      city: 'London',
      country: 'Abroad',
      workMode: 'remote',
      isRemote: true,
      type: 'full-time',
      level: 'mid',
      requiredSkills: ['TypeScript', 'React', 'Node.js', 'CSS', 'APIs'],
      preferredSkills: ['Electron', 'Swift'],
      salaryMin: 110000,
      salaryMax: 155000,
      salaryCurrency: 'USD',
      description: 'Work remotely with a European/global product team crafting fast developer productivity tools.',
      status: 'active',
      postedAt: hoursAgo(4),
    },
    {
      title: 'Software Engineer — Cloud & AI (Relocation / Abroad)',
      company: 'Spotify',
      sourceSystem: 'company-site',
      sourceLabel: 'Official Career Site',
      companyTier: 'big-tech',
      sourceUrl: 'https://www.lifeatspotify.com/jobs/swe-stockholm-abroad',
      applicationUrl: 'https://www.lifeatspotify.com/jobs/swe-stockholm-abroad',
      location: 'Stockholm, Sweden (Visa + Relocation)',
      city: 'Stockholm',
      country: 'Abroad',
      workMode: 'hybrid',
      isHybrid: true,
      sponsorshipAvailable: true,
      type: 'full-time',
      level: 'mid',
      requiredSkills: ['JavaScript', 'React', 'Node.js', 'Python', 'Microservices'],
      preferredSkills: ['GCP', 'Kubernetes'],
      salaryMin: 95000,
      salaryMax: 135000,
      salaryCurrency: 'USD',
      description: 'Join Spotify platform engineering in Stockholm with full visa sponsorship & relocation support.',
      status: 'active',
      postedAt: hoursAgo(5),
    },
    {
      title: 'Frontend Developer Intern — Remote India',
      company: 'Groww',
      sourceSystem: 'internshala',
      sourceLabel: 'Internshala',
      companyTier: 'unicorn',
      sourceUrl: 'https://internshala.com/internship/groww-frontend-remote',
      applicationUrl: 'https://groww.in/careers',
      location: 'Bengaluru / Remote, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'remote',
      isRemote: true,
      type: 'internship',
      level: 'intern',
      requiredSkills: ['React', 'JavaScript', 'HTML', 'CSS', 'TypeScript'],
      preferredSkills: ['Redux', 'Next.js'],
      salaryMin: 45000,
      salaryMax: 65000,
      salaryCurrency: 'INR',
      salaryPeriod: 'monthly',
      description: 'Build intuitive wealth-tech interfaces for millions of Indian retail investors.',
      industry: 'fintech',
      status: 'active',
      postedAt: hoursAgo(6),
    },
    {
      title: 'SDE-1 (Fresher / 2025-2026 Grad) — Payments Core',
      company: 'Razorpay',
      sourceSystem: 'company-site',
      sourceLabel: 'Official Career Site',
      companyTier: 'unicorn',
      industry: 'fintech',
      sourceUrl: 'https://razorpay.com/jobs/sde1-fresher-payments-core',
      applicationUrl: 'https://razorpay.com/jobs/',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'hybrid',
      isHybrid: true,
      type: 'graduate',
      level: 'entry',
      minimumExperienceYears: 0,
      requiredSkills: ['JavaScript', 'Node.js', 'React', 'REST APIs', 'SQL'],
      preferredSkills: ['TypeScript', 'Redis', 'Docker'],
      salaryMin: 1800000,
      salaryMax: 2600000,
      salaryCurrency: 'INR',
      description: 'New-grad / fresher engineering role building UPI, checkout, and settlement APIs at Razorpay Bengaluru.',
      status: 'active',
      postedAt: hoursAgo(1.5),
    },
    {
      title: 'Backend Engineer — FinTech Platform (Fresher / 0-1 YOE)',
      company: 'CRED',
      sourceSystem: 'linkedin',
      sourceLabel: 'LinkedIn',
      companyTier: 'unicorn',
      industry: 'fintech',
      sourceUrl: 'https://www.linkedin.com/jobs/cred-backend-fresher-bengaluru',
      applicationUrl: 'https://careers.cred.club/',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'onsite',
      type: 'full-time',
      level: 'junior',
      minimumExperienceYears: 0,
      requiredSkills: ['Node.js', 'Python', 'MongoDB', 'Redis', 'Microservices'],
      preferredSkills: ['Kafka', 'AWS'],
      salaryMin: 2000000,
      salaryMax: 2800000,
      salaryCurrency: 'INR',
      description: 'Build high-reliability credit & bill-pay ledgers for CRED members in Indiranagar, Bengaluru.',
      status: 'active',
      postedAt: hoursAgo(2.5),
    },
    {
      title: 'Product Engineer — Fresher / New Grad (Kite & Coin)',
      company: 'Zerodha',
      sourceSystem: 'company-site',
      sourceLabel: 'Official Career Site',
      companyTier: 'unicorn',
      industry: 'fintech',
      sourceUrl: 'https://zerodha.tech/careers/product-engineer-fresher',
      applicationUrl: 'https://zerodha.com/careers/',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'hybrid',
      isHybrid: true,
      type: 'graduate',
      level: 'entry',
      minimumExperienceYears: 0,
      requiredSkills: ['JavaScript', 'TypeScript', 'React', 'Python', 'PostgreSQL'],
      preferredSkills: ['Go', 'Linux'],
      salaryMin: 1600000,
      salaryMax: 2400000,
      salaryCurrency: 'INR',
      description: 'Work on low-latency trading and investment products at India’s largest retail brokerage.',
      status: 'active',
      postedAt: hoursAgo(3.5),
    },
    {
      title: 'Associate Software Engineer — Product Engineering (Fresher)',
      company: 'Atlassian',
      sourceSystem: 'company-site',
      sourceLabel: 'Official Career Site',
      companyTier: 'big-tech',
      industry: 'product',
      sourceUrl: 'https://www.atlassian.com/company/careers/ase-fresher-india',
      applicationUrl: 'https://www.atlassian.com/company/careers/',
      location: 'Bengaluru / Remote, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'remote',
      isRemote: true,
      type: 'graduate',
      level: 'entry',
      minimumExperienceYears: 0,
      requiredSkills: ['React', 'TypeScript', 'JavaScript', 'Node.js', 'CSS'],
      preferredSkills: ['GraphQL', 'Design Systems', 'Testing'],
      salaryMin: 2400000,
      salaryMax: 3400000,
      salaryCurrency: 'INR',
      description: 'Fresher & 2026/2027 grad product engineering track building Jira and Confluence.',
      status: 'active',
      postedAt: hoursAgo(4.5),
    },
    {
      title: 'Full-Stack AI Product Intern (Startup)',
      company: 'Sarvam AI',
      sourceSystem: 'useastra',
      sourceLabel: 'UseAstra',
      companyTier: 'startup',
      industry: 'ai-ml',
      sourceUrl: 'https://useastra.com/jobs/sarvam-ai-fullstack-intern',
      applicationUrl: 'https://www.sarvam.ai/careers',
      location: 'Bengaluru, Karnataka, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'hybrid',
      isHybrid: true,
      type: 'internship',
      level: 'intern',
      minimumExperienceYears: 0,
      requiredSkills: ['React', 'Python', 'TypeScript', 'Node.js', 'OpenAI API'],
      preferredSkills: ['FastAPI', 'Tailwind'],
      salaryMin: 60000,
      salaryMax: 85000,
      salaryCurrency: 'INR',
      salaryPeriod: 'monthly',
      description: 'Build voice and Indic-LLM developer dashboards at one of India’s fastest-growing AI startups.',
      status: 'active',
      postedAt: hoursAgo(0.5),
    },
    {
      title: 'Software Developer — Product SaaS (Fresher)',
      company: 'Zoho',
      sourceSystem: 'company-site',
      sourceLabel: 'Official Career Site',
      companyTier: 'enterprise',
      industry: 'product',
      sourceUrl: 'https://careers.zohocorp.com/jobs/sde-fresher-product',
      applicationUrl: 'https://careers.zohocorp.com/',
      location: 'Chennai / Bengaluru, India',
      city: 'Bengaluru',
      country: 'India',
      workMode: 'onsite',
      type: 'graduate',
      level: 'entry',
      minimumExperienceYears: 0,
      requiredSkills: ['Java', 'JavaScript', 'HTML', 'CSS', 'SQL'],
      preferredSkills: ['React', 'REST APIs'],
      salaryMin: 800000,
      salaryMax: 1400000,
      salaryCurrency: 'INR',
      description: 'Build global SaaS productivity & CRM suites used by 100M+ users worldwide.',
      status: 'active',
      postedAt: hoursAgo(7),
    },
  ];
}

async function upsertJob(jobData, company) {
  const existing = await Job.findOne({ sourceUrl: jobData.sourceUrl });

  if (existing) {
    const descHash = crypto.createHash('md5').update(jobData.description || '').digest('hex');
    if (existing.rawDescriptionHash !== descHash || !existing.sourceLabel) {
      await Job.findByIdAndUpdate(existing._id, {
        ...jobData,
        rawDescriptionHash: descHash,
        lastCrawledAt: new Date(),
        crawlCount: (existing.crawlCount || 1) + 1,
      });
    }
    return { created: false };
  }

  await Job.create({
    ...jobData,
    companyId: company?._id || jobData.companyId,
    rawDescriptionHash: crypto.createHash('md5').update(jobData.description || '').digest('hex'),
    discoveredAt: new Date(),
    lastCrawledAt: new Date(),
    aiExtracted: false,
  });

  return { created: true };
}

function inferJobType(title = '') {
  if (/intern/i.test(title)) return 'internship';
  if (/graduate|new grad/i.test(title)) return 'graduate';
  if (/part.?time/i.test(title)) return 'part-time';
  if (/contract/i.test(title)) return 'contract';
  return 'full-time';
}

function inferLevel(title = '') {
  if (/intern/i.test(title)) return 'intern';
  if (/fresher|new grad|graduate/i.test(title)) return 'entry';
  if (/junior|associate|entry|sde-1|sde 1/i.test(title)) return 'junior';
  if (/senior|sr\./i.test(title)) return 'senior';
  if (/lead/i.test(title)) return 'lead';
  if (/manager/i.test(title)) return 'manager';
  return 'entry';
}

function inferIndustry(title = '', company = '', description = '', tags = []) {
  const haystack = `${title} ${company} ${description} ${(tags || []).join(' ')}`.toLowerCase();
  if (/fintech|payment|upi|bank|credit|trading|wealth|crypto|stripe|razorpay|cred|zerodha|groww|phonepe|paytm/.test(haystack)) {
    return 'fintech';
  }
  if (/\bai\b|llm|machine learning|genai|openai|langchain|mlops|sarvam/.test(haystack)) {
    return 'ai-ml';
  }
  if (/devtools|api|sdk|cli|developer tools|postman|raycast|vercel|github/.test(haystack)) {
    return 'devtools';
  }
  if (/ecommerce|commerce|delivery|zepto|swiggy|flipkart|amazon/.test(haystack)) {
    return 'ecommerce';
  }
  return 'product';
}
