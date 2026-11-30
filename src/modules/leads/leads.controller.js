const service = require('./leads.service');
const { sendSuccess } = require('../../utils/ApiResponse');

async function create(req, res) {
  const lead = await service.createLead(req.validated.body);
  return sendSuccess(res, 'Lead created successfully', lead, 201);
}

async function list(req, res) {
  const result = await service.listLeads(req.validated.query);
  return sendSuccess(res, 'Leads retrieved successfully', result.data, 200, result.meta);
}

async function getById(req, res) {
  const lead = await service.getLead(req.validated.params.id);
  return sendSuccess(res, 'Lead retrieved successfully', lead);
}

async function patch(req, res) {
  const lead = await service.patchLead(req.validated.params.id, req.validated.body);
  return sendSuccess(res, 'Lead updated successfully', lead);
}

module.exports = { create, list, getById, patch };
