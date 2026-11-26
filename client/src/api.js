const TOKEN_KEY = 'aulahub_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(url, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Errore di rete (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  getDemoUsers: () => request('/api/auth/demo-users'),
  demoLogin: (userId) =>
    request('/api/auth/demo-login', { method: 'POST', body: JSON.stringify({ userId }) }),
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  // Dashboard
  getDashboard: () => request('/api/dashboard'),

  // Subjects
  getSubjects: () => request('/api/subjects'),
  createSubject: (payload) =>
    request('/api/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubject: (id, payload) =>
    request(`/api/subjects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSubject: (id) => request(`/api/subjects/${id}`, { method: 'DELETE' }),

  // Topics
  getSubjectTopics: (subjectId) => request(`/api/subjects/${subjectId}/topics`),
  createTopic: (subjectId, payload) =>
    request(`/api/subjects/${subjectId}/topics`, { method: 'POST', body: JSON.stringify(payload) }),
  getTopic: (id) => request(`/api/topics/${id}`),
  updateTopic: (id, payload) =>
    request(`/api/topics/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTopic: (id) => request(`/api/topics/${id}`, { method: 'DELETE' }),
  saveTopicMap: (id, payload) =>
    request(`/api/topics/${id}/map`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Assignments
  createAssignment: (topicId, payload) =>
    request(`/api/topics/${topicId}/assignments`, { method: 'POST', body: JSON.stringify(payload) }),
  updateAssignment: (id, payload) =>
    request(`/api/assignments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAssignment: (id) => request(`/api/assignments/${id}`, { method: 'DELETE' }),

  // Submissions
  getSubmissions: (assignmentId) => request(`/api/assignments/${assignmentId}/submissions`),
  submitAssignment: (assignmentId, formData) =>
    request(`/api/assignments/${assignmentId}/submit`, { method: 'POST', body: formData }),
  gradeSubmission: (submissionId, payload) =>
    request(`/api/submissions/${submissionId}/grade`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Comments
  addComment: (topicId, payload) =>
    request(`/api/topics/${topicId}/comments`, {
      method: 'POST',
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  toggleResolveComment: (commentId) =>
    request(`/api/comments/${commentId}/resolve`, { method: 'PATCH' }),
  deleteComment: (commentId) => request(`/api/comments/${commentId}`, { method: 'DELETE' }),
};
