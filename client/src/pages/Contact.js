// src/pages/Contact.js
import { useState } from "react";
import { API_BASE } from "../config";

const contactInfo = [
    { icon: "📍", label: "Address", value: "ApolloCare HQ, MG Road, Bengaluru, Karnataka 560001" },
    { icon: "📞", label: "Phone", value: "+91 80 4567 8900" },
    { icon: "✉️", label: "Email", value: "support@apollocare.com" },
    { icon: "🕐", label: "Support Hours", value: "Mon – Sat, 9:00 AM – 8:00 PM" },
];

function Contact() {
    const [form, setForm] = useState({ name: "", email: "", message: "" });
    const [submitting, setSubmitting] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [error, setError] = useState("");

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        if (error) setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessMessage("");
        setSubmitting(true);

        try {
            const res = await fetch(`${API_BASE}/contact`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const data = await res.json();

            if (res.ok) {
                setSuccessMessage(data.message);
                setForm({ name: "", email: "", message: "" });
            } else {
                setError(data.message || "Could not send your message.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <section style={styles.hero}>
                <div style={styles.heroInner}>
                    <h1 style={styles.heading}>Get in Touch</h1>
                    <p style={styles.subtext}>
                        Questions about an appointment, an order, or anything else?
                        We're here to help.
                    </p>
                </div>
            </section>

            <section style={styles.section}>
                <div style={styles.grid}>
                    {/* Contact info card */}
                    <div style={styles.infoCard}>
                        <h3 style={styles.infoTitle}>Contact Information</h3>
                        <div style={styles.infoList}>
                            {contactInfo.map((item, i) => (
                                <div key={i} style={styles.infoRow}>
                                    <div style={styles.infoIcon}>{item.icon}</div>
                                    <div>
                                        <p style={styles.infoLabel}>{item.label}</p>
                                        <p style={styles.infoValue}>{item.value}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Form card */}
                    <div style={styles.formCard}>
                        <h3 style={styles.formTitle}>Send Us a Message</h3>

                        {successMessage && <p style={styles.successText}>{successMessage}</p>}
                        {error && <p style={styles.errorText}>{error}</p>}

                        <form onSubmit={handleSubmit} style={styles.form}>
                            <label style={styles.label}>Your Name</label>
                            <input
                                type="text"
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                placeholder="Enter your name"
                                required
                                style={styles.input}
                            />

                            <label style={styles.label}>Your Email</label>
                            <input
                                type="email"
                                name="email"
                                value={form.email}
                                onChange={handleChange}
                                placeholder="you@example.com"
                                required
                                style={styles.input}
                            />

                            <label style={styles.label}>Your Message</label>
                            <textarea
                                name="message"
                                value={form.message}
                                onChange={handleChange}
                                placeholder="How can we help?"
                                required
                                rows={5}
                                style={styles.textarea}
                            />

                            <button type="submit" disabled={submitting} style={styles.btn}>
                                {submitting ? "Sending..." : "Send Message"}
                            </button>
                        </form>
                    </div>
                </div>
            </section>
        </div>
    );
}

const styles = {
    hero: {
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%)",
        padding: "60px 40px",
        textAlign: "center",
    },
    heroInner: { maxWidth: "600px", margin: "0 auto" },
    heading: {
        fontSize: "32px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "14px",
        color: "#1F2937",
    },
    subtext: {
        fontSize: "15.5px",
        color: "#374151",
        lineHeight: "1.7",
        margin: 0,
    },
    section: {
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "60px 40px",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "1fr 1.4fr",
        gap: "28px",
    },
    infoCard: {
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderRadius: "16px",
        padding: "32px 28px",
        alignSelf: "start",
    },
    infoTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "18px",
        color: "#1F2937",
        margin: "0 0 22px",
    },
    infoList: { display: "flex", flexDirection: "column", gap: "22px" },
    infoRow: { display: "flex", gap: "14px", alignItems: "flex-start" },
    infoIcon: {
        width: "40px",
        height: "40px",
        borderRadius: "10px",
        background: "#e5f5f7",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "18px",
        flexShrink: 0,
    },
    infoLabel: {
        margin: "0 0 3px",
        fontSize: "12.5px",
        fontWeight: 700,
        color: "#4ca0ab",
        textTransform: "uppercase",
        letterSpacing: "0.4px",
    },
    infoValue: { margin: 0, color: "#374151", fontSize: "14px", lineHeight: "1.6" },
    formCard: {
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderRadius: "16px",
        padding: "32px 28px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
    },
    formTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "18px",
        color: "#1F2937",
        margin: "0 0 20px",
    },
    successText: {
        background: "#E9F7EF",
        color: "#1E7E42",
        padding: "12px 14px",
        borderRadius: "8px",
        fontSize: "13.5px",
        marginBottom: "16px",
    },
    errorText: {
        background: "#FDECEC",
        color: "#B3261E",
        padding: "12px 14px",
        borderRadius: "8px",
        fontSize: "13.5px",
        marginBottom: "16px",
    },
    form: { display: "flex", flexDirection: "column" },
    label: { fontSize: "13px", fontWeight: 600, color: "#1F2937", marginBottom: "6px", marginTop: "14px" },
    input: {
        width: "100%",
        padding: "11px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        fontFamily: "inherit",
        boxSizing: "border-box",
    },
    textarea: {
        width: "100%",
        padding: "11px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        fontFamily: "inherit",
        resize: "vertical",
        boxSizing: "border-box",
    },
    btn: {
        marginTop: "22px",
        background: "#0B5FA5",
        color: "#fff",
        padding: "13px",
        border: "none",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "14.5px",
        cursor: "pointer",
    },
};

export default Contact;