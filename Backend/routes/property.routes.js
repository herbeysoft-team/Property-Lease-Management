const express = require('express');
const router = express.Router();
const {
  getProperties,
  getProperty,
  createProperty,
  uploadPropertyImage,
  updateProperty,
  deleteProperty,
  getPropertyStats,
} = require('../controller/property.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', getProperties);
router.post('/', createProperty);

router.get('/:id', getProperty);
router.put('/:id', updateProperty);
router.delete('/:id', deleteProperty);

router.get('/:id/stats', getPropertyStats);
router.post('/:id/image', uploadPropertyImage);

module.exports = router;