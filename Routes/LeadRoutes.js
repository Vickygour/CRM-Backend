const express = require('express');
const router = express.Router();
const {
  getAllLeads,
  getLeadById,
  createLead,
  updateLead,
  deleteLead,
  addFollowUpNote,
  getLeadStats,
} = require('../Controller/LeadController');
const { protect, authorize } = require('../middleware/auth');

// Protect all routes
router.use(protect);

// Statistics route
router.get('/stats/overview', getLeadStats);

// Main CRUD routes
router.route('/').get(getAllLeads).post(createLead);

router
  .route('/:id')
  .get(getLeadById)
  .put(updateLead)
  .delete(authorize('owner', 'manager'), deleteLead);

// Follow-up notes
router.post('/:id/notes', addFollowUpNote);

module.exports = router;
