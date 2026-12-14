const express = require('express');
const router = express.Router();
const Ticket = require('../../db/models/Ticket');
const User = require('../../db/models/User');
const { sendTicketReplyNotification } = require('../../utils/email');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');

// GET /admin/tickets — list all tickets (filterable by status)
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.priority) filter.priority = req.query.priority;

    const tickets = await Ticket.find(filter)
      .select('ticketId userEmail subject category status priority unreadByAdmin createdAt updatedAt resolvedAt')
      .sort({ createdAt: -1 })
      .limit(parseInt(req.query.limit) || 100)
      .lean();
    return successResponse(res, tickets);
  } catch (err) {
    return serverError(res);
  }
});

// GET /admin/tickets/unread-count
router.get('/unread-count', async (req, res) => {
  try {
    const count = await Ticket.countDocuments({ unreadByAdmin: true });
    return successResponse(res, { count });
  } catch (err) {
    return serverError(res);
  }
});

// GET /admin/tickets/:ticketId — full ticket with messages
router.get('/:ticketId', async (req, res) => {
  try {
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId.toUpperCase() })
      .populate('userId', 'name email credits plan')
      .lean();
    if (!ticket) return notFound(res, 'Ticket');
    // Mark as read by admin
    if (ticket.unreadByAdmin) {
      await Ticket.updateOne({ _id: ticket._id }, { unreadByAdmin: false });
    }
    return successResponse(res, ticket);
  } catch (err) {
    return serverError(res);
  }
});

// POST /admin/tickets/:ticketId/reply — admin replies
router.post('/:ticketId/reply', async (req, res) => {
  const { message } = req.body;
  if (!message) return badRequest(res, 'message is required');

  try {
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId.toUpperCase() });
    if (!ticket) return notFound(res, 'Ticket');

    ticket.messages.push({ from: 'admin', message });
    if (ticket.status === 'open') ticket.status = 'in_progress';
    ticket.unreadByUser = true;
    ticket.unreadByAdmin = false;
    await ticket.save();

    // Send email notification to user
    const user = await User.findById(ticket.userId).lean();
    if (user) {
      sendTicketReplyNotification(user, ticket, message).catch(() => {});
    }

    return successResponse(res, { ticketId: ticket.ticketId, status: ticket.status });
  } catch (err) {
    return serverError(res);
  }
});

// PUT /admin/tickets/:ticketId — update status/priority
router.put('/:ticketId', async (req, res) => {
  const { status, priority } = req.body;

  try {
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId.toUpperCase() });
    if (!ticket) return notFound(res, 'Ticket');

    if (status) {
      const validStatuses = ['open', 'in_progress', 'resolved', 'closed'];
      if (!validStatuses.includes(status)) return badRequest(res, 'Invalid status');
      ticket.status = status;
      if (status === 'resolved') ticket.resolvedAt = new Date();
    }

    if (priority) {
      const validPriorities = ['low', 'medium', 'high'];
      if (!validPriorities.includes(priority)) return badRequest(res, 'Invalid priority');
      ticket.priority = priority;
    }

    await ticket.save();

    return successResponse(res, {
      ticketId: ticket.ticketId,
      status: ticket.status,
      priority: ticket.priority,
    });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
