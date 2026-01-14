const Lead = require('../Model/LeadModel');

// @desc    Get all leads
// @route   GET /api/leads
// @access  Private
exports.getAllLeads = async (req, res) => {
  try {
    const { status, source, assignedTo, search } = req.query;

    // Build query
    let query = {};

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Filter by source
    if (source) {
      query.source = source;
    }

    // Filter by assigned user
    if (assignedTo) {
      query.assignedTo = assignedTo;
    }

    // Search by name, email, or company
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
      ];
    }

    // Role-based access: Sales can see only their leads
    if (req.user.role === 'sales') {
      query.assignedTo = req.user._id;
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const leads = await Lead.find(query)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit);

    const total = await Lead.countDocuments(query);

    return res.status(200).json({
      success: true,
      count: leads.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: leads,
    });
  } catch (error) {
    console.error('Get Leads Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single lead
// @route   GET /api/leads/:id
// @access  Private
exports.getLeadById = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .populate('followUpNotes.addedBy', 'name email');

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    // Check access: Sales can see only their leads
    if (
      req.user.role === 'sales' &&
      lead.assignedTo._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this lead',
      });
    }

    return res.status(200).json({
      success: true,
      data: lead,
    });
  } catch (error) {
    console.error('Get Lead Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Create new lead
// @route   POST /api/leads
// @access  Private
exports.createLead = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      company,
      source,
      status,
      assignedTo,
      dealValue,
      priority,
      nextFollowUp,
    } = req.body;

    // Validation
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and phone',
      });
    }

    // Check if lead already exists
    const existingLead = await Lead.findOne({
      $or: [{ email }, { phone }],
    });

    if (existingLead) {
      return res.status(400).json({
        success: false,
        message: 'Lead with this email or phone already exists',
      });
    }

    // Create lead
    const lead = await Lead.create({
      name,
      email,
      phone,
      company,
      source,
      status: status || 'new',
      assignedTo: assignedTo || req.user._id,
      dealValue,
      priority,
      nextFollowUp,
      createdBy: req.user._id,
    });

    const populatedLead = await Lead.findById(lead._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: populatedLead,
    });
  } catch (error) {
    console.error('Create Lead Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update lead
// @route   PUT /api/leads/:id
// @access  Private
exports.updateLead = async (req, res) => {
  try {
    let lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    // Check access
    if (
      req.user.role === 'sales' &&
      lead.assignedTo.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this lead',
      });
    }

    // Update lead
    lead = await Lead.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    return res.status(200).json({
      success: true,
      message: 'Lead updated successfully',
      data: lead,
    });
  } catch (error) {
    console.error('Update Lead Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete lead
// @route   DELETE /api/leads/:id
// @access  Private (Owner/Manager only)
exports.deleteLead = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    await lead.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Lead deleted successfully',
    });
  } catch (error) {
    console.error('Delete Lead Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Add follow-up note to lead
// @route   POST /api/leads/:id/notes
// @access  Private
exports.addFollowUpNote = async (req, res) => {
  try {
    const { note } = req.body;

    if (!note) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a note',
      });
    }

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found',
      });
    }

    // Add note
    lead.followUpNotes.push({
      note,
      addedBy: req.user._id,
      addedAt: Date.now(),
    });

    await lead.save();

    const updatedLead = await Lead.findById(lead._id).populate(
      'followUpNotes.addedBy',
      'name email',
    );

    return res.status(200).json({
      success: true,
      message: 'Note added successfully',
      data: updatedLead,
    });
  } catch (error) {
    console.error('Add Note Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get leads statistics
// @route   GET /api/leads/stats/overview
// @access  Private
exports.getLeadStats = async (req, res) => {
  try {
    let query = {};

    // Sales can see only their stats
    if (req.user.role === 'sales') {
      query.assignedTo = req.user._id;
    }

    const stats = await Lead.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$dealValue' },
        },
      },
    ]);

    const totalLeads = await Lead.countDocuments(query);
    const sourceStats = await Lead.aggregate([
      { $match: query },
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalLeads,
        statusBreakdown: stats,
        sourceBreakdown: sourceStats,
      },
    });
  } catch (error) {
    console.error('Get Stats Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
