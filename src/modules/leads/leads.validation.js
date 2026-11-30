const { parsePhoneNumberFromString } = require('libphonenumber-js');
const { z } = require('zod');

const SOURCES = ['website', 'instagram', 'facebook', 'phone', 'referral'];
const STATUSES = ['new', 'contacted', 'qualified', 'closed_won', 'closed_lost'];

const canadianPhoneSchema = z.string().trim().min(7).max(32).transform((value, ctx) => {
  const phone = parsePhoneNumberFromString(value, 'CA');
  if (!phone || !phone.isValid() || phone.country !== 'CA') {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid Canadian phone number.' });
    return z.NEVER;
  }
  return phone.number;
});

const budgetSchema = z.union([
  z.number().finite(),
  z.string()
    .trim()
    .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/, 'Enter a valid CAD amount.')
    .transform(Number),
]).refine((value) => (
  value >= 0
  && value <= 9_999_999_999.99
  && Math.abs(value * 100 - Math.round(value * 100)) < 1e-7
), 'Budget must be a non-negative CAD amount with at most two decimal places.');

const createLeadSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: canadianPhoneSchema,
  source: z.enum(SOURCES),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  budget: budgetSchema.optional(),
  looking_for: z.string().trim().min(1).max(300).optional(),
}).strict();

const listLeadsSchema = z.object({
  status: z.enum(STATUSES).optional(),
  source: z.enum(SOURCES).optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict();

const leadIdSchema = z.object({ id: z.string().uuid() }).strict();

const patchLeadSchema = z.object({
  status: z.enum(STATUSES).optional(),
  note: z.string().trim().min(1).max(2000).optional(),
}).strict().refine((value) => value.status !== undefined || value.note !== undefined, {
  message: 'Provide a status, a note, or both.',
});

module.exports = {
  SOURCES,
  STATUSES,
  createLeadSchema,
  listLeadsSchema,
  leadIdSchema,
  patchLeadSchema,
};
