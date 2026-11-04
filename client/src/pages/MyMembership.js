// src/pages/MyMembership.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import { API_BASE } from "../config";

const STATUS_DISPLAY = {
    created: { label: "Setting Up", color: "#92400E", bg: "#FEF3C7", text: "Checkout was started but not finished yet." },
    active: { label: "Active", color: "#1E7E42", bg: "#E9F7EF", text: "Your membership is active and benefits apply." },
    cancelled: { label: "Cancelled", color: "#6B7280", bg: "#F3F4F6", text: "This membership was cancelled." },
    completed: { label: "Ended", color: "#6B7280", bg: "#F3F4F6", text: "This membership period has ended. Renew from the Membership page to continue." },
};

function MyMembership() {
    const [membership, setMembership] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancelling, setCancelling] = useState(false);
    const [message, setMessage] = useState("");

    const fetchMembership = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/membership/my`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) {
                setMembership(data.membership);
            } else {
                setError(data.message || "Could not load your membership.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMembership();
    }, []);

    const handleCancel = async () => {
        const confirmed = window.confirm(
            "End your membership now? You'll lose access immediately rather than keeping it until the period you already paid for ends."
        );
        if (!confirmed) return;

        setCancelling(true);
        setError("");
        setMessage("");
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/membership/cancel`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) {
                setMessage(data.message);
                await fetchMembership();
            } else {
                setError(data.message || "Could not cancel your membership.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setCancelling(false);
        }
    };

    if (loading) {
        return (
            <PatientLayout active="membership">
                <div style={styles.centerWrap}>Loading your membership...</div>
            </PatientLayout>
        );
    }

    if (!membership) {
        return (
            <PatientLayout active="membership">
                <div style={styles.page}>
                    <div style={styles.container}>
                        <div style={styles.emptyWrap}>
                            <p style={styles.emptyText}>You don't have an ApolloCare Membership yet.</p>
                            <Link to="/membership" style={styles.primaryBtn}>See Membership Plans</Link>
                        </div>
                    </div>
                </div>
            </PatientLayout>
        );
    }

    const statusInfo = STATUS_DISPLAY[membership.status] || STATUS_DISPLAY.created;

    // CHANGED — only a PAID (active) membership can be ended. The server
    // only cancels active memberships, so showing the button for an
    // unpaid 'created' one would just return an error. An unpaid one
    // shows "See Membership Plans" instead, so the person can buy again.
    const canCancel = membership.status === "active";

    const nextRenewal = membership.current_end
        ? new Date(membership.current_end).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })
        : null;

    return (
        <PatientLayout active="membership">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>My Membership</h1>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}
                    {message && <p style={{ color: "#1E7E42" }}>{message}</p>}

                    <div style={styles.card}>
                        <div style={styles.cardTop}>
                            <div>
                                <h3 style={styles.planName}>
                                    {membership.billing_cycle === "monthly" ? "Monthly" : "Annual"} Membership
                                </h3>
                                <p style={styles.amount}>
                                    ₹{membership.amount} / {membership.billing_cycle === "monthly" ? "month" : "year"}
                                </p>
                            </div>
                            <span style={{ ...styles.badge, background: statusInfo.bg, color: statusInfo.color }}>
                                {statusInfo.label}
                            </span>
                        </div>

                        <p style={styles.statusText}>{statusInfo.text}</p>

                        {nextRenewal && membership.status === "active" && (
                            <p style={styles.renewalLine}>Access until: {nextRenewal}</p>
                        )}

                        {canCancel && (
                            <div style={styles.actions}>
                                <button
                                    style={styles.cancelNowBtn}
                                    onClick={handleCancel}
                                    disabled={cancelling}
                                >
                                    {cancelling ? "Cancelling..." : "End Membership Now"}
                                </button>
                            </div>
                        )}

                        {!canCancel && (
                            <Link to="/membership" style={styles.primaryBtn}>
                                See Membership Plans
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </PatientLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "600px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    heading: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "26px",
        color: "#1F2937",
        marginBottom: "20px",
    },
    card: {
        background: "#fff",
        borderRadius: "14px",
        padding: "24px 26px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    cardTop: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: "12px",
        marginBottom: "10px",
    },
    planName: {
        margin: "0 0 4px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "18px",
        color: "#1F2937",
    },
    amount: { margin: 0, color: "#0B5FA5", fontWeight: 700, fontSize: "16px" },
    badge: {
        fontSize: "11.5px",
        fontWeight: 700,
        textTransform: "uppercase",
        padding: "4px 12px",
        borderRadius: "12px",
        letterSpacing: "0.4px",
        whiteSpace: "nowrap",
    },
    statusText: { color: "#374151", fontSize: "13.5px", lineHeight: "1.6", margin: "10px 0" },
    renewalLine: { color: "#1F2937", fontWeight: 600, fontSize: "13.5px", margin: "10px 0" },
    actions: { display: "flex", gap: "10px", marginTop: "18px", flexWrap: "wrap" },
    cancelNowBtn: {
        background: "none",
        border: "1px solid #DC2626",
        color: "#DC2626",
        padding: "9px 18px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    emptyWrap: {
        background: "#fff",
        borderRadius: "14px",
        padding: "50px 20px",
        textAlign: "center",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    emptyText: { color: "#6B7280", marginBottom: "18px" },
    primaryBtn: {
        display: "inline-block",
        background: "#0B5FA5",
        color: "#fff",
        padding: "11px 26px",
        borderRadius: "24px",
        fontWeight: 600,
        fontSize: "14px",
        textDecoration: "none",
        marginTop: "14px",
    },
};

export default MyMembership;