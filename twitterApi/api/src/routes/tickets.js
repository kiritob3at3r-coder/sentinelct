const express = require('express');
const router = express.Router();
const { jwtAuth } = require('./auth');
const Ticket = require('../db/models/Ticket');
const User = require('../db/models/User');
const config = require('../config');
const { successResponse, badRequest, notFound, serverError } = require('../utils/errors');
const log = require('../utils/logger');

function sendTelegramAlert(message) {
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_ADMIN_CHAT_ID) return;
  fetch(`https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.TELEGRAM_ADMIN_CHAT_ID,
      text: message,
    }),
  }).catch(() => {});
}

// All routes require JWT auth
router.use(jwtAuth);

// POST /auth/tickets — create a new ticket
router.post('/', async (req, res) => {
  const { subject, category, message } = req.body;

  if (!subject || !message) return badRequest(res, 'subject and message are required');
  if (subject.length > 200) return badRequest(res, 'Subject too long (max 200 chars)');
  if (message.length > 5000) return badRequest(res, 'Message too long (max 5000 chars)');

  const validCategories = ['payment', 'technical', 'account', 'other'];
  const cat = validCategories.includes(category) ? category : 'other';

  try {
    const user = await User.findById(req.userId).lean();
    if (!user) return badRequest(res, 'User not found');

    const ticket = await Ticket.create({
      userId: req.userId,
      userEmail: user.email,
      subject,
      category: cat,
      messages: [{ from: 'user', message }],
    });

    // Telegram alert
    const preview = message.length > 150 ? message.slice(0, 150) + '...' : message;
    sendTelegramAlert(
      `🎫 New Support Ticket\n` +
      `${ticket.ticketId} | ${subject}\n` +
      `From: ${user.email}\n` +
      `Category: ${cat}\n` +
      `Message: ${preview}`,
    );

    log.info('[Ticket] Created', { ticketId: ticket.ticketId, userId: req.userId });

    return successResponse(res, {
      ticketId: ticket.ticketId,
      subject: ticket.subject,
      category: ticket.category,
      status: ticket.status,
      createdAt: ticket.createdAt,
    });
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/tickets — list user's tickets
router.get('/', async (req, res) => {
  try {
    const tickets = await Ticket.find({ userId: req.userId })
      .select('ticketId subject category status priority unreadByUser createdAt updatedAt resolvedAt')
      .sort({ createdAt: -1 })
      .lean();
    return successResponse(res, tickets);
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/tickets/unread-count
router.get('/unread-count', async (req, res) => {
  try {
    const count = await Ticket.countDocuments({ userId: req.userId, unreadByUser: true });
    return successResponse(res, { count });
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/tickets/:ticketId — ticket detail with messages
router.get('/:ticketId', async (req, res) => {
  try {
    const ticket = await Ticket.findOne({
      ticketId: req.params.ticketId.toUpperCase(),
      userId: req.userId,
    }).lean();
    if (!ticket) return notFound(res, 'Ticket');
    // Mark as read by user
    if (ticket.unreadByUser) {
      await Ticket.updateOne({ _id: ticket._id }, { unreadByUser: false });
    }
    return successResponse(res, ticket);
  } catch (err) {
    return serverError(res);
  }
});

// POST /auth/tickets/:ticketId/reply — user replies to ticket
router.post('/:ticketId/reply', async (req, res) => {
  const { message } = req.body;
  if (!message) return badRequest(res, 'message is required');
  if (message.length > 5000) return badRequest(res, 'Message too long (max 5000 chars)');

  try {
    const ticket = await Ticket.findOne({
      ticketId: req.params.ticketId.toUpperCase(),
      userId: req.userId,
    });
    if (!ticket) return notFound(res, 'Ticket');

    if (ticket.status === 'closed') {
      return badRequest(res, 'Cannot reply to a closed ticket');
    }

    ticket.messages.push({ from: 'user', message });
    // Reopen if was resolved
    if (ticket.status === 'resolved') {
      ticket.status = 'open';
    }
    ticket.unreadByAdmin = true;
    ticket.unreadByUser = false;
    await ticket.save();

    return successResponse(res, { ticketId: ticket.ticketId, status: ticket.status });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
