// server/services/videoSignaling.js
//
// Video consultations run directly between the two browsers (WebRTC). The
// video and audio never touch this server. All the server does is
//   1. check that the person may enter this appointment's room, and
//   2. pass the small "handshake" messages between the two people so their
//      browsers can find each other.
// It uses the Socket.io connection that already exists for chat.
//
// Optional .env settings:
//   VIDEO_OPENS_MINUTES_BEFORE  minutes before the start time the room opens (default 1)
//   TURN_URL, TURN_USERNAME, TURN_CREDENTIAL
//       a TURN relay for people behind strict networks. Without it, calls use
//       free Google STUN servers, which works for most home and mobile networks.
const crypto = require('crypto');
const Appointment = require('../models/Appointment');

const OPENS_MINUTES_BEFORE = Number(process.env.VIDEO_OPENS_MINUTES_BEFORE) || 1;
const CLOSES_MINUTES_AFTER = 180;

function iceServers() {
    const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
    if (process.env.TURN_URL) {
        list.push({
            urls: process.env.TURN_URL.split(',').map((u) => u.trim()).filter(Boolean),
            username: process.env.TURN_USERNAME,
            credential: process.env.TURN_CREDENTIAL,
        });
    }
    return list;
}

// Same rules as GET /appointments/:id/video.
async function authorize(userId, appointmentId) {
    const appt = await Appointment.findById(appointmentId);
    if (!appt) return { ok: false, message: 'Appointment not found.' };

    const uid = String(userId);
    const isPatient = String(appt.patient_id) === uid;
    const isDoctor = String(appt.doctor_id) === uid;
    if (!isPatient && !isDoctor) return { ok: false, message: 'This is not your appointment.' };
    if (appt.consultation_mode !== 'online') return { ok: false, message: 'This is not an online appointment.' };
    if (appt.payment_status === 'created' || appt.status === 'cancelled') {
        return { ok: false, message: 'This appointment is not active.' };
    }
    if (appt.status === 'pending') return { ok: false, message: 'The doctor has not confirmed this appointment yet.' };

    const start = new Date(appt.scheduled_at).getTime();
    const now = Date.now();
    if (appt.status === 'completed' || now > start + CLOSES_MINUTES_AFTER * 60000) {
        return { ok: false, message: 'This consultation has ended.' };
    }
    if (now < start - OPENS_MINUTES_BEFORE * 60000) {
        return { ok: false, message: 'The room is not open yet.' };
    }
    return { ok: true, role: isDoctor ? 'doctor' : 'patient' };
}

module.exports = function registerVideoSignaling(io, socket) {
    const leaveRoom = () => {
        const room = socket.data.videoRoom;
        if (!room) return;
        socket.data.videoRoom = null;
        socket.leave(room);
        socket.to(room).emit('video:peer-left');
    };

    socket.on('video:join', async (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        try {
            const id = Number(payload && payload.appointmentId);
            if (!Number.isInteger(id) || id <= 0) return reply({ ok: false, message: 'Invalid appointment.' });

            const auth = await authorize(socket.user.user_id, id);
            if (!auth.ok) return reply(auth);

            leaveRoom(); // joining again (for example after a reconnect)

            const room = `video_${id}`;
            socket.data.userId = socket.user.user_id;
            socket.data.videoRole = auth.role;
            socket.data.videoRoom = room;
            socket.join(room);

            const inRoom = await io.in(room).fetchSockets();

            // The same person opened the room in another tab: the older tab is replaced.
            inRoom.forEach((s) => {
                if (s.id !== socket.id && String(s.data.userId) === String(socket.user.user_id)) {
                    s.emit('video:replaced');
                    s.leave(room);
                    s.data.videoRoom = null;
                }
            });

            const peers = inRoom.filter((s) => String(s.data.userId) !== String(socket.user.user_id));
            reply({ ok: true, iceServers: iceServers(), peerPresent: peers.length > 0 });

            if (peers.length > 0) {
                // One shared id per handshake. The doctor's browser always makes the offer,
                // so the two sides never start at the same time.
                const sid = crypto.randomBytes(8).toString('hex');
                socket.emit('video:peer-ready', { sid, initiator: auth.role === 'doctor' });
                socket.to(room).emit('video:peer-ready', { sid, initiator: auth.role !== 'doctor' });
            }
        } catch (err) {
            console.error('video:join error:', err);
            reply({ ok: false, message: 'Could not join the call.' });
        }
    });

    socket.on('video:signal', (msg) => {
        const room = socket.data.videoRoom;
        if (!room || !msg || typeof msg.type !== 'string') return;
        socket.to(room).emit('video:signal', { sid: msg.sid, type: msg.type, data: msg.data });
    });

    socket.on('video:state', (st) => {
        const room = socket.data.videoRoom;
        if (!room || !st) return;
        socket.to(room).emit('video:state', { cam: Boolean(st.cam), mic: Boolean(st.mic) });
    });

    socket.on('video:leave', leaveRoom);
    socket.on('disconnect', leaveRoom);
};