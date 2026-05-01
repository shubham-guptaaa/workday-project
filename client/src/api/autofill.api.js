import api from './axios.config.js';

// map fields
export const mapFormFields = (formFields, resumeId) =>
  api.post('/autofill/map', { formFields, resumeId });

// preview
export const getAutofillPreview = () => api.get('/autofill/preview');
