const Lead = require('../../Model/LeadModel');
const Task = require('../../Model/TaskModel');
const File = require('../../Model/File');
const User = require('../../Model/UserModel');
const Activity = require('../../Model/AdminDashboard/Activity');

// @desc    Get dashboard overview
// @route   GET /api/dashboard/overview
// @access  Private
exports.getDashboardOverview = async (req, res) => {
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

    // === LEAD STATISTICS ===
    const totalLeads = await Lead.countDocuments(
      req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
    );

    const leadsByStatus = await Lead.aggregate([
      {
        $match: req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$dealValue' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const leadsBySource = await Lead.aggregate([
      {
        $match: req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
      },
      {
        $group: {
          _id: '$source',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const leadsByPriority = await Lead.aggregate([
      {
        $match: req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
      },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
        },
      },
    ]);

    // Total deal value
    const totalDealValue = await Lead.aggregate([
      {
        $match: req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$dealValue' },
        },
      },
    ]);

    // === TASK STATISTICS ===
    const totalTasks = await Task.countDocuments(
      req.user.role === 'sales' ||
        req.user.role === 'designer' ||
        req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {},
    );

    const tasksByStatus = await Task.aggregate([
      {
        $match:
          req.user.role === 'sales' ||
          req.user.role === 'designer' ||
          req.user.role === 'writer'
            ? { assignedTo: req.user._id }
            : {},
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const tasksByStage = await Task.aggregate([
      {
        $match:
          req.user.role === 'sales' ||
          req.user.role === 'designer' ||
          req.user.role === 'writer'
            ? { assignedTo: req.user._id }
            : {},
      },
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const tasksByPriority = await Task.aggregate([
      {
        $match:
          req.user.role === 'sales' ||
          req.user.role === 'designer' ||
          req.user.role === 'writer'
            ? { assignedTo: req.user._id }
            : {},
      },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
        },
      },
    ]);

    // Overdue tasks
    const overdueTasks = await Task.countDocuments({
      deadline: { $lt: new Date() },
      status: { $ne: 'completed' },
      ...(req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {}),
    });

    // Tasks due this week
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);

    const tasksDueThisWeek = await Task.countDocuments({
      deadline: { $gte: today, $lte: nextWeek },
      status: { $ne: 'completed' },
      ...(req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {}),
    });

    // === FILE STATISTICS ===
    const totalFiles = await File.countDocuments({ isActive: true });

    const filesByType = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$fileType',
          count: { $sum: 1 },
          totalSize: { $sum: '$fileSize' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const totalStorage = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalBytes: { $sum: '$fileSize' },
        },
      },
    ]);

    // === USER STATISTICS (Owner/Manager only) ===
    let userStats = null;
    if (req.user.role === 'owner' || req.user.role === 'manager') {
      const totalUsers = await User.countDocuments({ isActive: true });

      const usersByRole = await User.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: '$role',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]);

      userStats = {
        total: totalUsers,
        byRole: usersByRole,
      };
    }

    // === RECENT ACTIVITIES ===
    const recentLeads = await Lead.find(
      req.user.role === 'sales' ? { assignedTo: req.user._id } : {},
    )
      .sort('-createdAt')
      .limit(5)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .select('name email company status source createdAt');

    const recentTasks = await Task.find(
      req.user.role === 'sales' ||
        req.user.role === 'designer' ||
        req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {},
    )
      .sort('-createdAt')
      .limit(5)
      .populate('assignedTo', 'name email')
      .populate('client', 'name company')
      .select('projectName stage status priority deadline createdAt');

    const recentFiles = await File.find({ isActive: true })
      .sort('-createdAt')
      .limit(5)
      .populate('uploadedBy', 'name email')
      .select('fileName fileType fileSize relatedTo createdAt');

    // === UPCOMING DEADLINES ===
    const upcomingDeadlines = await Task.find({
      deadline: { $gte: today, $lte: nextWeek },
      status: { $ne: 'completed' },
      ...(req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {}),
    })
      .sort('deadline')
      .limit(10)
      .populate('assignedTo', 'name email')
      .populate('client', 'name company')
      .select('projectName deadline priority status');

    // === TOP PERFORMERS (Owner/Manager only) ===
    let topPerformers = null;
    if (req.user.role === 'owner' || req.user.role === 'manager') {
      topPerformers = await Lead.aggregate([
        { $match: { status: 'converted' } },
        {
          $group: {
            _id: '$assignedTo',
            convertedLeads: { $sum: 1 },
            totalValue: { $sum: '$dealValue' },
          },
        },
        { $sort: { convertedLeads: -1 } },
        { $limit: 5 },
      ]);

      // Populate user details
      await Lead.populate(topPerformers, {
        path: '_id',
        select: 'name email role',
      });
    }

    // === CONVERSION RATE ===
    const convertedLeads = await Lead.countDocuments({
      status: 'converted',
      ...(req.user.role === 'sales' ? { assignedTo: req.user._id } : {}),
    });

    const conversionRate =
      totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(2) : 0;

    // === MONTHLY TRENDS (Last 6 months) ===
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyLeads = await Lead.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo },
          ...(req.user.role === 'sales' ? { assignedTo: req.user._id } : {}),
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const monthlyTasks = await Task.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo },
          ...(req.user.role === 'sales' ||
          req.user.role === 'designer' ||
          req.user.role === 'writer'
            ? { assignedTo: req.user._id }
            : {}),
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // === FINAL RESPONSE ===
    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalLeads,
          totalTasks,
          totalFiles,
          overdueTasks,
          tasksDueThisWeek,
          conversionRate: `${conversionRate}%`,
          totalDealValue: totalDealValue[0]?.total || 0,
        },
        leads: {
          total: totalLeads,
          byStatus: leadsByStatus,
          bySource: leadsBySource,
          byPriority: leadsByPriority,
          converted: convertedLeads,
          conversionRate: `${conversionRate}%`,
        },
        tasks: {
          total: totalTasks,
          byStatus: tasksByStatus,
          byStage: tasksByStage,
          byPriority: tasksByPriority,
          overdue: overdueTasks,
          dueThisWeek: tasksDueThisWeek,
        },
        files: {
          total: totalFiles,
          byType: filesByType.map((file) => ({
            type: file._id,
            count: file.count,
            sizeMB: (file.totalSize / (1024 * 1024)).toFixed(2),
          })),
          totalStorageMB: totalStorage[0]
            ? (totalStorage[0].totalBytes / (1024 * 1024)).toFixed(2)
            : 0,
          totalStorageGB: totalStorage[0]
            ? (totalStorage[0].totalBytes / (1024 * 1024 * 1024)).toFixed(2)
            : 0,
        },
        users: userStats,
        recentActivities: {
          leads: recentLeads,
          tasks: recentTasks,
          files: recentFiles,
        },
        upcomingDeadlines,
        topPerformers,
        trends: {
          monthlyLeads,
          monthlyTasks,
        },
      },
    });
  } catch (error) {
    console.error('Dashboard Overview Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get lead analytics
// @route   GET /api/dashboard/leads/analytics
// @access  Private
exports.getLeadAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        createdAt: {
          $gte: new Date(startDate),
          $lte: new Date(endDate),
        },
      };
    }

    const roleFilter =
      req.user.role === 'sales' ? { assignedTo: req.user._id } : {};

    // Lead conversion funnel
    const funnel = await Lead.aggregate([
      { $match: { ...roleFilter, ...dateFilter } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgDealValue: { $avg: '$dealValue' },
        },
      },
    ]);

    // Average time to convert
    const convertedLeads = await Lead.find({
      status: 'converted',
      ...roleFilter,
      ...dateFilter,
    }).select('createdAt updatedAt');

    let avgConversionTime = 0;
    if (convertedLeads.length > 0) {
      const totalTime = convertedLeads.reduce((acc, lead) => {
        const days = Math.floor(
          (lead.updatedAt - lead.createdAt) / (1000 * 60 * 60 * 24),
        );
        return acc + days;
      }, 0);
      avgConversionTime = Math.round(totalTime / convertedLeads.length);
    }

    return res.status(200).json({
      success: true,
      data: {
        funnel,
        avgConversionTime: `${avgConversionTime} days`,
      },
    });
  } catch (error) {
    console.error('Lead Analytics Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get task analytics
// @route   GET /api/dashboard/tasks/analytics
// @access  Private
exports.getTaskAnalytics = async (req, res) => {
  try {
    const roleFilter =
      req.user.role === 'sales' ||
      req.user.role === 'designer' ||
      req.user.role === 'writer'
        ? { assignedTo: req.user._id }
        : {};

    // Task completion rate
    const completedTasks = await Task.countDocuments({
      status: 'completed',
      ...roleFilter,
    });

    const totalTasks = await Task.countDocuments(roleFilter);

    const completionRate =
      totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0;

    // Average time spent
    const tasksWithTime = await Task.find({
      status: 'completed',
      actualHours: { $gt: 0 },
      ...roleFilter,
    }).select('estimatedHours actualHours');

    let avgTimeSpent = 0;
    let timeAccuracy = 0;

    if (tasksWithTime.length > 0) {
      const totalActualHours = tasksWithTime.reduce(
        (acc, task) => acc + task.actualHours,
        0,
      );
      const totalEstimatedHours = tasksWithTime.reduce(
        (acc, task) => acc + task.estimatedHours,
        0,
      );

      avgTimeSpent = (totalActualHours / tasksWithTime.length).toFixed(2);

      if (totalEstimatedHours > 0) {
        timeAccuracy = ((totalEstimatedHours / totalActualHours) * 100).toFixed(
          2,
        );
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        totalTasks,
        completedTasks,
        completionRate: `${completionRate}%`,
        avgTimeSpent: `${avgTimeSpent} hours`,
        timeAccuracy: `${timeAccuracy}%`,
      },
    });
  } catch (error) {
    console.error('Task Analytics Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get user performance (Owner/Manager only)
// @route   GET /api/dashboard/performance/:userId
// @access  Private (Owner/Manager)
exports.getUserPerformance = async (req, res) => {
  try {
    const { userId } = req.params;

    // Check authorization
    if (req.user.role !== 'owner' && req.user.role !== 'manager') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view user performance',
      });
    }

    // User info
    const user = await User.findById(userId).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Leads handled
    const leadsHandled = await Lead.countDocuments({ assignedTo: userId });
    const leadsConverted = await Lead.countDocuments({
      assignedTo: userId,
      status: 'converted',
    });

    // Tasks completed
    const tasksAssigned = await Task.countDocuments({ assignedTo: userId });
    const tasksCompleted = await Task.countDocuments({
      assignedTo: userId,
      status: 'completed',
    });

    // Files uploaded
    const filesUploaded = await File.countDocuments({
      uploadedBy: userId,
      isActive: true,
    });

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        performance: {
          leads: {
            handled: leadsHandled,
            converted: leadsConverted,
            conversionRate:
              leadsHandled > 0
                ? `${((leadsConverted / leadsHandled) * 100).toFixed(2)}%`
                : '0%',
          },
          tasks: {
            assigned: tasksAssigned,
            completed: tasksCompleted,
            completionRate:
              tasksAssigned > 0
                ? `${((tasksCompleted / tasksAssigned) * 100).toFixed(2)}%`
                : '0%',
          },
          files: {
            uploaded: filesUploaded,
          },
        },
      },
    });
  } catch (error) {
    console.error('User Performance Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
