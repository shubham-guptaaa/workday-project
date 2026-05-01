import api from './axios.config.js';

// upload
export const uploadResume = (file) => {
  const formData = new FormData();
  formData.append('resume', file);
  return api.post('/resume/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// get active
export const getResume = () => api.get('/resume');

// poll status
export const getResumeStatus = (resumeId) => api.get(`/resume/${resumeId}/status`);

// update
export const updateResumeData = (resumeId, parsedData) =>
  api.patch(`/resume/${resumeId}`, { parsedData });
