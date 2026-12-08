import axios from 'axios';

export async function fetchGreenhouseBoard(boardToken) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return data.jobs || [];
}

export async function fetchLeverBoard(companyId) {
  const url = `https://api.lever.co/v0/postings/${companyId}?mode=json`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return Array.isArray(data) ? data : [];
}

export async function fetchAshbyBoard(orgId) {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${orgId}`;
  const { data } = await axios.get(url, { timeout: 6000 });
  return data.jobs || [];
}
