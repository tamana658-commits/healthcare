// server/controllers/contactController.js
const ContactMessage = require('../models/ContactMessage');
const { sendContactMessageEmail } = require('../services/emailService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public — anyone can send a message, logged in or not, same as any
// real "Contact Us" page.
exports.submitMessage = async (req, res) => {
    try {
        const { name, email, message } = req.body;

        if (!name || !email || !message) {
            return res.status(400).json({ message: 'Name, email, and message are all required.' });
        }
        if (String(name).length > 100 || String(email).length > 150) {
            return res.status(400).json({ message: 'Name or email is too long.' });
        }
        if (String(message).length > 2000) {
            return res.status(400).json({ message: 'Message is too long (max 2000 characters).' });
        }
        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid email address.' });
        }
        if (message.trim().length < 10) {
            return res.status(400).json({ message: 'Message is too short — please add a bit more detail.' });
        }

        const saved = await ContactMessage.create({
            name: name.trim(),
            email: email.trim(),
            message: message.trim(),
        });

        // Fire-and-forget, same pattern as every other notification
        // email in this app — a mail hiccup must never fail the
        // person's actual submission.
        sendContactMessageEmail({ contact: saved });

        res.status(201).json({ message: "Thanks — we've received your message and will get back to you soon." });
    } catch (err) {
        console.error('Submit contact message error:', err);
        res.status(500).json({ message: 'Server error while sending your message.' });
    }
};