const express = require('express');
const router = express.Router();
const {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  addComment,
  addChecklistItem,
  toggleChecklistItem,
  updateTimeTracking,
  getTaskStats,
} = require('../Controller/TaskController');
const { protect, authorize } = require('../middleware/auth.js');

// Protect all routes
router.use(protect);

// Statistics
router.get('/stats/overview', getTaskStats);

// Main CRUD
router
  .route('/')
  .get(getAllTasks)
  .post(authorize('owner', 'manager'), createTask);

router
  .route('/:id')
  .get(getTaskById)
  .put(updateTask)
  .delete(authorize('owner', 'manager'), deleteTask);

// Comments
router.post('/:id/comments', addComment);

// Checklist
router.post('/:id/checklist', addChecklistItem);
router.put('/:id/checklist/:itemId', toggleChecklistItem);

// Time tracking
router.put('/:id/time', updateTimeTracking);

module.exports = router;
