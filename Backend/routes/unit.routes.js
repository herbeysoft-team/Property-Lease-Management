const express = require('express');
const router = express.Router();
const { getUnits, getUnit, createUnit, updateUnit, deleteUnit } = require('../controller/unit.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', getUnits);
router.post('/', createUnit);
router.get('/:id', getUnit);
router.put('/:id', updateUnit);
router.delete('/:id', deleteUnit);

module.exports = router;