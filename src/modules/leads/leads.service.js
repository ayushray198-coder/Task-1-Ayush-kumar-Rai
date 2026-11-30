const ApiError = require('../../utils/ApiError');
const repository = require('./leads.repository');

const allowedTransitions = {
  new: ['new', 'contacted', 'closed_lost'],
  contacted: ['contacted', 'qualified', 'closed_lost'],
  qualified: ['qualified', 'closed_won', 'closed_lost'],
  closed_won: ['closed_won'],
  closed_lost: ['closed_lost'],
};

async function createLead(input) {
  const lead = {
    name: input.name,
    phone: input.phone,
    source: input.source,
    ...(input.email !== undefined && { email: input.email }),
    ...(input.budget !== undefined && { budget: input.budget }),
    ...(input.looking_for !== undefined && { looking_for: input.looking_for }),
  };

  try {
    return await repository.create(lead);
  } catch (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'A lead with this phone number already exists.');
    }
    throw error;
  }
}

async function listLeads(filters) {
  const { leads, total } = await repository.list(filters);
  const totalPages = Math.ceil(total / filters.limit);

  return {
    data: leads,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPreviousPage: filters.page > 1 && total > 0,
    },
  };
}

async function getLead(id) {
  const lead = await repository.findById(id);
  if (!lead) throw new ApiError(404, 'Lead not found.');
  return lead;
}

async function patchLead(id, input) {
  const current = await repository.findById(id);
  if (!current) throw new ApiError(404, 'Lead not found.');

  if (input.status && !allowedTransitions[current.status]?.includes(input.status)) {
    throw new ApiError(400, `Cannot change lead status from ${current.status} to ${input.status}.`);
  }

  const updated = await repository.patchById(
    id,
    current.status,
    input.status,
    input.note,
  );

  if (updated) return updated;

  const latest = await repository.findById(id);
  if (!latest) throw new ApiError(404, 'Lead not found.');
  throw new ApiError(409, 'Lead changed during this update. Please retry.');
}

module.exports = { createLead, listLeads, getLead, patchLead };
