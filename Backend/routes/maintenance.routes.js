const express = require('express');
const router = express.Router();
const {
  getMaintenanceRequests,
  getMaintenanceRequest,
  createMaintenanceRequest,
  updateMaintenanceRequest,
  deleteMaintenanceRequest,
} = require('../controller/maintenance.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', getMaintenanceRequests);
router.post('/', createMaintenanceRequest);
router.get('/:id', getMaintenanceRequest);
router.put('/:id', updateMaintenanceRequest);
router.delete('/:id', deleteMaintenanceRequest);

module.exports = router;