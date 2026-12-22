// server/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const morgan = require('morgan');
const { startCleanupJobs } = require('./jobs/cleanup');
const JWT_SECRET = require('./config/jwt');
const User = require('./models/User');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const cartRoutes = require('./routes/cartRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const orderRoutes = require('./routes/orderRoutes');
const availabilityRoutes = require('./routes/availabilityRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const labTestRoutes = require('./routes/labTestRoutes');
const labBookingRoutes = require('./routes/labBookingRoutes');
const membershipRoutes = require('./routes/membershipRoutes');
const contactRoutes = require('./routes/contactRoutes');
const messageRoutes = require('./routes/messageRoutes');
const medicalRecordRoutes = require('./routes/medicalRecordRoutes');

const app = express();

// Only your own frontend may call this API from a browser. Set FRONTEND_URL in
// .env when you deploy (for example https://myapp.vercel.app).
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Behind a host/proxy (Render, Railway, Nginx) set TRUST_PROXY=true so the
// rate limiters see each visitor's real IP instead of the proxy's.
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

// Safe default security headers, then request logging, then CORS.
app.use(helmet());
// Only log requests that fail (status 400 or higher), so the terminal stays quiet.
app.use(morgan('dev', { skip: (req, res) => res.statusCode < 400 }));
app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json({ limit: '100kb' }));

app.use('/api', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/lab-tests', labTestRoutes);
app.use('/api/lab-bookings', labBookingRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/medical-records', medicalRecordRoutes);

app.get('/', (req, res) => {
    res.send('ApolloCare API is running.');
});

// Unknown /api paths get a JSON 404 instead of an HTML page.
app.use('/api', (req, res) => {
    res.status(404).json({ message: 'Route not found.' });
});

// One place that turns any uncaught error into a clean JSON response.
// (Express 5 sends errors from async handlers here automatically.)
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    const status = err.status && err.status < 500 ? err.status : 500;
    res.status(status).json({
        message: status < 500 ? err.message : 'Something went wrong on the server.',
    });
});

// --- Socket.io: real-time chat ---
// Express keeps handling normal HTTP routes above; this adds a websocket
// layer on the SAME port — both need to share one server instance.
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: FRONTEND_URL },
});

// Every socket connection must present the same JWT the REST API uses
// (sent as `auth: { token }` from the frontend's socket.io-client config).
// A connection with no/invalid token is rejected before it's accepted,
// same as verifyToken does for REST requests.
io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
        return next(new Error('No token provided.'));
    } 
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.role === 'doctor' && !(await User.isActive(decoded.user_id))) {
            return next(new Error('This account has been disabled.'));
        }
        socket.user = decoded;
        next();
    } catch (err) {
        next(new Error('Invalid or expired token.'));
    }
});

io.on('connection', (socket) => {
    // Every user gets their own private room named by their user_id.
    // messageController.sendMessage emits to `user_<recipient id>` —
    // joining this room on connect is what makes that delivery work.
    socket.join(`user_${socket.user.user_id}`);
});

// Makes `io` reachable from controllers via req.app.get('io'), so
// messageController can push a new message down the socket in the same
// request that saved it to the database.
app.set('io', io);

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    startCleanupJobs();
});