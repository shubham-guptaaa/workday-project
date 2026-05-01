import { getOpenAIClient } from '../config/openai.js';

/**
 * Use OpenAI to intelligently map form fields to resume values.
 * Falls back gracefully if OpenAI is unavailable.
 *
 * @param {Object} resumeData - Parsed resume JSON
 * @param {Array<{id, name, placeholder, labelText, type, options}>} formFields - Detected DOM fields
 * @returns {Promise<Object>} Map of { fieldId: value }
 */
export async function mapFieldsWithAI(resumeData, formFields) {
  const client = getOpenAIClient();

  if (!client) {
    console.warn('⚠️  OpenAI not configured — using rule-based field mapping');
    return ruleBasedMapping(resumeData, formFields);
  }

  try {
    const prompt = buildPrompt(resumeData, formFields);

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini', // Cheap + fast, sufficient for field mapping
      messages: [
        {
          role: 'system',
          content:
            'You are a precise form-filling assistant. You map resume fields to job application form fields. Always return valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1, // Low temperature for deterministic mapping
      response_format: { type: 'json_object' },
    });

    const raw = response.choices[0].message.content;
    const mapping = JSON.parse(raw);
    return mapping;
  } catch (err) {
    console.error('OpenAI mapping failed, falling back to rule-based:', err.message);
    return ruleBasedMapping(resumeData, formFields);
  }
}

// ─── Prompt Builder ────────────────────────────────────────────────────────────

function buildPrompt(resumeData, formFields) {
  // Strip rawText from prompt to save tokens
  const { rawText, ...cleanResume } = resumeData;

  return `
You are a form-filling assistant. Given a user's structured resume data and a list of form fields from a job application, return a JSON object that maps each field's ID to the correct value from the resume.

RESUME DATA:
${JSON.stringify(cleanResume, null, 2)}

FORM FIELDS (array of objects with id, labelText, type, placeholder, options):
${JSON.stringify(formFields, null, 2)}

RULES:
1. Only use values that exist in the resume data above.
2. For name fields: split fullName into firstName and lastName appropriately.
3. For dropdown/select fields: choose the closest matching option from the "options" array.
4. Return null for fields you cannot confidently map.
5. Handle label variations: "Email Address" = "Contact Email" = email field.
6. For phone, format as digits only if the field hints at it.
7. Return a flat JSON object: { "fieldId": "value or null" }
8. Do NOT include any explanation, only the JSON object.

Return format example:
{
  "firstName": "John",
  "email": "john@example.com",
  "phone_field_1": "+1-555-123-4567",
  "unknown_field_xyz": null
}
`.trim();
}

// ─── Rule-Based Fallback Mapper ───────────────────────────────────────────────

export function ruleBasedMapping(resumeData, formFields) {
  const mapping = {};

  const labelNormalize = (str) =>
    (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const LABEL_MAP = {
    // Name
    firstname: resumeData.firstName,
    fname: resumeData.firstName,
    givenname: resumeData.firstName,
    lastname: resumeData.lastName,
    lname: resumeData.lastName,
    surname: resumeData.lastName,
    familyname: resumeData.lastName,
    fullname: resumeData.fullName,
    name: resumeData.fullName,

    // Contact
    email: resumeData.email,
    emailaddress: resumeData.email,
    contactemail: resumeData.email,
    phone: resumeData.phone,
    phonenumber: resumeData.phone,
    mobile: resumeData.phone,
    telephone: resumeData.phone,
    cellphone: resumeData.phone,

    // Location
    city: resumeData.location?.city,
    state: resumeData.location?.state,
    zip: resumeData.location?.zip,
    zipcode: resumeData.location?.zip,
    postalcode: resumeData.location?.zip,
    country: resumeData.location?.country || 'United States',
    location: resumeData.location?.full,
    address: resumeData.location?.full,

    // Links
    linkedin: resumeData.links?.linkedin,
    linkedinprofile: resumeData.links?.linkedin,
    github: resumeData.links?.github,
    githubprofile: resumeData.links?.github,
    portfolio: resumeData.links?.portfolio,
    website: resumeData.links?.portfolio,
    personalwebsite: resumeData.links?.portfolio,
  };

  for (const field of formFields) {
    const key =
      labelNormalize(field.labelText) ||
      labelNormalize(field.placeholder) ||
      labelNormalize(field.name) ||
      labelNormalize(field.id);

    // Direct match
    if (LABEL_MAP[key] !== undefined) {
      mapping[field.id] = LABEL_MAP[key] || null;
      continue;
    }

    // Partial match — check if any label key is contained in the field key
    const partialMatch = Object.keys(LABEL_MAP).find(
      (k) => key.includes(k) || k.includes(key)
    );
    if (partialMatch) {
      mapping[field.id] = LABEL_MAP[partialMatch] || null;
      continue;
    }

    mapping[field.id] = null;
  }

  return mapping;
}
