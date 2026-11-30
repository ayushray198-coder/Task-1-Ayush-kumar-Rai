const express = require('express');
const controller = require('./leads.controller');
const validate = require('../../middleware/validate.middleware');
const {
  createLeadSchema,
  listLeadsSchema,
  leadIdSchema,
  patchLeadSchema,
} = require('./leads.validation');

const router = express.Router();

router.route('/')
  .post(validate(createLeadSchema), controller.create)
  .get(validate(listLeadsSchema, 'query'), controller.list);

router.route('/:id')
  .get(validate(leadIdSchema, 'params'), controller.getById)
  .patch(validate(leadIdSchema, 'params'), validate(patchLeadSchema), controller.patch);

module.exports = router;
