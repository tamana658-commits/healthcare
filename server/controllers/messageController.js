// server/controllers/messageController.js
const pool = require('../config/db');
const Message = require('../models/Message');

const MAX_LENGTH = 2000;

function toId(value) {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : null;
}

// Only confirmed/completed visits unlock messaging. Cancelled bookings
// and unpaid holds no longer count.
async function hasAppointmentRelationship(patientId, doctorId) {
    const [rows] = await pool.query(
        `SELECT 1 FROM appointments
         WHERE patient_id = ? AND doctor_id = ?
           AND status IN ('confirmed', 'completed')
         LIMIT 1`,
        [patientId, doctorId]
    );
    return rows.length > 0;
}

async function resolveConversation(req, otherUserId) {
    const otherId = toId(otherUserId);
    if (!otherId) return null;

    let patientId, doctorId;
    if (req.user.role === 'patient') {
        patientId = req.user.user_id;
        doctorId = otherId;
    } else if (req.user.role === 'doctor') {
        patientId = otherId;
        doctorId = req.user.user_id;
    } else {
        return null;
    }

    const allowed = await hasAppointmentRelationship(patientId, doctorId);
    if (!allowed) return null;
    return { patientId, doctorId, otherId };
}

exports.getConversations = async (req, res) => {
    try {
        let conversations;
        if (req.user.role === 'doctor') {
            conversations = await Message.findConversationsForDoctor(req.user.user_id);
        } else if (req.user.role === 'patient') {
            conversations = await Message.findConversationsForPatient(req.user.user_id);
        } else {
            return res.status(403).json({ message: 'Only patients and doctors can use messaging.' });
        }
        res.status(200).json({ conversations });
    } catch (err) {
        console.error('Get conversations error:', err);
        res.status(500).json({ message: 'Server error while fetching conversations.' });
    }
};

exports.getConversation = async (req, res) => {
    try {
        const resolved = await resolveConversation(req, req.params.otherUserId);
        if (!resolved) {
            return res.status(403).json({
                message: "You can only message someone you've had a confirmed appointment with.",
            });
        }

        const messages = await Message.findConversation(resolved.patientId, resolved.doctorId);
        await Message.markRead(resolved.patientId, resolved.doctorId, req.user.role);

        res.status(200).json({ messages });
    } catch (err) {
        console.error('Get conversation error:', err);
        res.status(500).json({ message: 'Server error while fetching messages.' });
    }
};

exports.sendMessage = async (req, res) => {
    try {
        const { to_user_id, content } = req.body;

        if (!to_user_id || typeof content !== 'string' || !content.trim()) {
            return res.status(400).json({ message: 'to_user_id and content are required.' });
        }
        if (content.trim().length > MAX_LENGTH) {
            return res.status(400).json({ message: `Message is too long (max ${MAX_LENGTH} characters).` });
        }

        const resolved = await resolveConversation(req, to_user_id);
        if (!resolved) {
            return res.status(403).json({
                message: "You can only message someone you've had a confirmed appointment with.",
            });
        }

        const message = await Message.create({
            patient_id: resolved.patientId,
            doctor_id: resolved.doctorId,
            sender_id: req.user.user_id,
            sender_role: req.user.role,
            content: content.trim(),
        });

        // Use the server-verified id, never the raw request body value.
        const io = req.app.get('io');
        if (io) {
            io.to(`user_${resolved.otherId}`).emit('new_message', message);
        }

        res.status(201).json({ message });
    } catch (err) {
        console.error('Send message error:', err);
        res.status(500).json({ message: 'Server error while sending message.' });
    }
};