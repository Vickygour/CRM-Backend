const Task = require('../Model/TaskModel');
const Lead = require('../Model/LeadModel');
const UserModel = require('../Model/UserModel');

// @desc    Get all tasks
// @route   GET /api/tasks
// @access  Private
exports.getAllTasks = async (req, res) => {
  try {
    const { status, stage, priority, assignedTo, search } = req.query;

    let query = {};

    // Filters
    if (status) query.status = status;
    if (stage) query.stage = stage;
    if (priority) query.priority = priority;
    if (assignedTo) query.assignedTo = assignedTo;

    // Search
    if (search) {
      query.$or = [
        { projectName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    // Role-based access
    if (
      req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
    ) {
      query.assignedTo = req.user._id;
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const tasks = await Task.find(query)
      .populate('client', 'name email company')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit);

    const total = await Task.countDocuments(query);

    return res.status(200).json({
      success: true,
      count: tasks.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: tasks,
    });
  } catch (error) {
    console.error('Get Tasks Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single task
// @route   GET /api/tasks/:id
// @access  Private
exports.getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('client', 'name email phone company')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .populate('comments.addedBy', 'name email')
      .populate('checklist.completedBy', 'name email')
      .populate('attachments.uploadedBy', 'name email');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Check access
    const isAssigned = task.assignedTo.some(
      (user) => user._id.toString() === req.user._id.toString(),
    );
    if (
      (req.user.role === 'sales' ||
        req.user.role === 'designer' ||
        req.user.role === 'writer') &&
      !isAssigned
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this task',
      });
    }

    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    console.error('Get Task Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Create new task
// @route   POST /api/tasks
// @access  Private (Manager/Owner)
exports.createTask = async (req, res) => {
  try {
    const {
      projectName,
      description,
      client,
      assignedTo,
      stage,
      priority,
      deadline,
      estimatedHours,
      budget,
      tags,
    } = req.body;

    // Basic validation
    if (!projectName || !description || !client || !assignedTo || !deadline) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
    }

    // Check if client exists
    const leadExists = await Lead.findById(client);
    if (!leadExists) {
      return res.status(404).json({
        success: false,
        message: 'Client/Lead not found',
      });
    }

    // Normalize assignedTo (single -> array)
    const assignedUsers = Array.isArray(assignedTo) ? assignedTo : [assignedTo];

    // Validate assigned users
    const users = await UserModel.find({
      _id: { $in: assignedUsers },
    });

    if (users.length !== assignedUsers.length) {
      return res.status(404).json({
        success: false,
        message: 'One or more assigned users not found',
      });
    }

    // Create task
    const task = await Task.create({
      projectName,
      description,
      client,
      assignedTo: assignedUsers,
      stage: stage || 'planning',
      priority: priority || 'medium',
      deadline,
      estimatedHours,
      budget,
      tags,
      createdBy: req.user._id,
    });

    // Populate response
    const populatedTask = await Task.findById(task._id)
      .populate('client', 'name email company')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: populatedTask,
    });
  } catch (error) {
    console.error('Create Task Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// @desc    Update task
// @route   PUT /api/tasks/:id
// @access  Private
exports.updateTask = async (req, res) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // If status changed to completed, set completedAt
    if (req.body.status === 'completed' && task.status !== 'completed') {
      req.body.completedAt = Date.now();
    }

    task = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
      .populate('client', 'name email company')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: task,
    });
  } catch (error) {
    console.error('Update Task Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete task
// @route   DELETE /api/tasks/:id
// @access  Private (Owner/Manager)
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    await task.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error('Delete Task Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Add comment to task
// @route   POST /api/tasks/:id/comments
// @access  Private
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Please provide comment text',
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    task.comments.push({
      text,
      addedBy: req.user._id,
      addedAt: Date.now(),
    });

    await task.save();

    const updatedTask = await Task.findById(task._id).populate(
      'comments.addedBy',
      'name email',
    );

    return res.status(200).json({
      success: true,
      message: 'Comment added successfully',
      data: updatedTask,
    });
  } catch (error) {
    console.error('Add Comment Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Add checklist item
// @route   POST /api/tasks/:id/checklist
// @access  Private
exports.addChecklistItem = async (req, res) => {
  try {
    const { item } = req.body;

    if (!item) {
      return res.status(400).json({
        success: false,
        message: 'Please provide checklist item',
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    task.checklist.push({ item });
    await task.save();

    return res.status(200).json({
      success: true,
      message: 'Checklist item added',
      data: task,
    });
  } catch (error) {
    console.error('Add Checklist Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Toggle checklist item
// @route   PUT /api/tasks/:id/checklist/:itemId
// @access  Private
exports.toggleChecklistItem = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    const checklistItem = task.checklist.id(req.params.itemId);

    if (!checklistItem) {
      return res.status(404).json({
        success: false,
        message: 'Checklist item not found',
      });
    }

    checklistItem.isCompleted = !checklistItem.isCompleted;

    if (checklistItem.isCompleted) {
      checklistItem.completedBy = req.user._id;
      checklistItem.completedAt = Date.now();
    } else {
      checklistItem.completedBy = undefined;
      checklistItem.completedAt = undefined;
    }

    await task.save();

    return res.status(200).json({
      success: true,
      message: 'Checklist item updated',
      data: task,
    });
  } catch (error) {
    console.error('Toggle Checklist Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update task time tracking
// @route   PUT /api/tasks/:id/time
// @access  Private
exports.updateTimeTracking = async (req, res) => {
  try {
    const { actualHours } = req.body;

    if (!actualHours) {
      return res.status(400).json({
        success: false,
        message: 'Please provide actual hours',
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    task.actualHours = actualHours;
    await task.save();

    return res.status(200).json({
      success: true,
      message: 'Time tracking updated',
      data: task,
    });
  } catch (error) {
    console.error('Update Time Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get task statistics
// @route   GET /api/tasks/stats/overview
// @access  Private
exports.getTaskStats = async (req, res) => {
  try {
    let query = {};

    // Role-based filtering
    if (
      req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
    ) {
      query.assignedTo = req.user._id;
    }

    const totalTasks = await Task.countDocuments(query);

    const statusStats = await Task.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const stageStats = await Task.aggregate([
      { $match: query },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]);

    const overdueTasks = await Task.countDocuments({
      ...query,
      deadline: { $lt: Date.now() },
      status: { $ne: 'completed' },
    });

    return res.status(200).json({
      success: true,
      data: {
        totalTasks,
        overdueTasks,
        statusBreakdown: statusStats,
        stageBreakdown: stageStats,
      },
    });
  } catch (error) {
    console.error('Get Task Stats Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
