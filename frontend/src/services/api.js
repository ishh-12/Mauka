import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401 TOKEN_EXPIRED
let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach((prom) => error ? prom.reject(error) : prom.resolve(token));
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED' && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => failedQueue.push({ resolve, reject }))
          .then((token) => { original.headers.Authorization = `Bearer ${token}`; return api(original); })
          .catch((err) => Promise.reject(err));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        localStorage.setItem('accessToken', data.data.accessToken);
        localStorage.setItem('refreshToken', data.data.refreshToken);
        processQueue(null, data.data.accessToken);
        original.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/auth/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Show error toast for non-401 errors
    if (error.response?.status >= 500) {
      toast.error('Server error — please try again');
    }

    return Promise.reject(error);
  }
);

// ── API helpers ────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
  changePassword: (data) => api.patch('/auth/change-password', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

export const profileAPI = {
  get: () => api.get('/profile'),
  update: (data) => api.patch('/profile', data),
  updatePreferences: (data) => api.patch('/profile/preferences', data),
  completeOnboarding: () => api.post('/profile/complete-onboarding'),
  addEducation: (data) => api.post('/profile/education', data),
  updateEducation: (id, data) => api.put(`/profile/education/${id}`, data),
  deleteEducation: (id) => api.delete(`/profile/education/${id}`),
  addExperience: (data) => api.post('/profile/experience', data),
  updateExperience: (id, data) => api.put(`/profile/experience/${id}`, data),
  deleteExperience: (id) => api.delete(`/profile/experience/${id}`),
  addProject: (data) => api.post('/profile/projects', data),
  updateProject: (id, data) => api.put(`/profile/projects/${id}`, data),
  deleteProject: (id) => api.delete(`/profile/projects/${id}`),
  addSkill: (data) => api.post('/profile/skills', data),
  deleteSkill: (id) => api.delete(`/profile/skills/${id}`),
  uploadResume: (file) => {
    const form = new FormData();
    form.append('resume', file);
    return api.post('/profile/resume/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  getResumeUrl: () => api.get('/profile/resume/url'),
};

export const jobsAPI = {
  list: (params) => api.get('/jobs', { params }),
  recommended: (params) => api.get('/jobs/recommended', { params }),
  get: (id) => api.get(`/jobs/${id}`),
  analyse: (id) => api.post(`/jobs/${id}/analyse`),
  analyseAll: () => api.post('/jobs/analyse-all'),
  discoverLatest: () => api.post('/jobs/discover'),
};

export const resumeAPI = {
  list: (params) => api.get('/resumes', { params }),
  get: (id) => api.get(`/resumes/${id}`),
  generate: (jobId, autoApply = true) => api.post('/resumes/generate', { jobId, autoApply }),
  regenerate: (id) => api.post(`/resumes/${id}/regenerate`),
  downloadUrl: (id, version) => api.get(`/resumes/${id}/download/${version}`),
  listCoverLetters: (params) => api.get('/resumes/cover-letters', { params }),
  generateCoverLetter: (jobId, tone = 'professional') => api.post('/resumes/cover-letters/generate', { jobId, tone }),
  downloadCoverLetter: (id) => api.get(`/resumes/cover-letters/${id}/download`),
};

export const applicationsAPI = {
  list: (params) => api.get('/applications', { params }),
  quickApply: (data) => api.post('/applications/quick-apply', data),
  stats: () => api.get('/applications/stats'),
  get: (id) => api.get(`/applications/${id}`),
  updateStatus: (id, status, note) => api.patch(`/applications/${id}/status`, { status, note }),
  updateNotes: (id, notes) => api.patch(`/applications/${id}/notes`, { notes }),
  toggleStar: (id) => api.patch(`/applications/${id}/star`),
};

export const agentAPI = {
  start: () => api.post('/agent/start'),
  pause: () => api.post('/agent/pause'),
  stop: () => api.post('/agent/stop'),
  runNow: () => api.post('/agent/run-now'),
  status: () => api.get('/agent/status'),
  events: (params) => api.get('/agent/events', { params }),
  tasks: (params) => api.get('/agent/tasks', { params }),
  linkedinOptimise: () => api.post('/agent/linkedin/optimise'),
};

export const notificationsAPI = {
  list: (params) => api.get('/notifications', { params }),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (ids) => api.patch('/notifications/read', { ids }),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const permissionsAPI = {
  list: () => api.get('/permissions'),
  update: (type, state, options) => api.patch(`/permissions/${type}`, { state, ...options }),
  revoke: (type, reason) => api.post(`/permissions/${type}/revoke`, { reason }),
  resetAll: () => api.post('/permissions/reset-all'),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard'),
  timeline: (days) => api.get('/analytics/applications-timeline', { params: { days } }),
};

export const billingAPI = {
  plans: () => api.get('/billing/plans'),
  subscribe: (planId) => api.post('/billing/subscribe', { planId }),
};

export default api;
