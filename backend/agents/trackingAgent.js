import Application from '../models/Application.js';

export async function getApplicationPipelineSummary(userId) {
  const apps = await Application.find({ userId }).select('status createdAt').lean();
  const counts = apps.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  return { total: apps.length, byStatus: counts };
}
