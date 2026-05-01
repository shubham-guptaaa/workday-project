/**
 * Standardized API response helpers.
 */

export const sendSuccess = (res, data = {}, statusCode = 200) => {
  res.status(statusCode).json({ success: true, ...data });
};

export const sendError = (res, message, statusCode = 400) => {
  res.status(statusCode).json({ success: false, message });
};

export const sendNotFound = (res, entity = 'Resource') => {
  res.status(404).json({ success: false, message: `${entity} not found` });
};

export const sendUnauthorized = (res, message = 'Not authorized') => {
  res.status(401).json({ success: false, message });
};
