import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { validate, schemas } from '../middleware/validate.middleware.js';
import { mapFields, getAutofillPreview } from '../controllers/autofill.controller.js';

const router = express.Router();

router.use(protect);

router.post('/map',     validate(schemas.mapFields), mapFields);
router.get('/preview',                               getAutofillPreview);

export default router;
