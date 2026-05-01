import Joi from 'joi';

export const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    const messages = error.details.map((d) => d.message.replace(/['"]/g, '')).join(', ');
    return res.status(400).json({ success: false, message: messages });
  }
  next();
};

export const schemas = {
  register: Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().trim().email({ tlds: { allow: false } }).required(),
    password: Joi.string().min(6).max(128).required(),
  }),

  login: Joi.object({
    email: Joi.string().trim().email({ tlds: { allow: false } }).required(),
    password: Joi.string().required(),
  }),

  mapFields: Joi.object({
    formFields: Joi.array()
      .items(
        Joi.object({
          id: Joi.string().required(),
          name: Joi.string().allow('').optional(),
          type: Joi.string().allow('').optional(),
          labelText: Joi.string().allow('').optional(),
          placeholder: Joi.string().allow('').optional(),
          automationId: Joi.string().allow('').optional(),
          options: Joi.array().optional(),
        })
      )
      .min(1)
      .required(),
    resumeId: Joi.string().hex().length(24).optional(),
  }),
};
