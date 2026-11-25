// src/pages/PatientDashboard.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import VideoConsultationsPanel from "../components/Video/VideoConsultationsPanel";
import { useCart } from "../context/CartContext";
import { API_BASE } from "../config";

const dashboardCards = [
    {
        title: "Book an Appointment",
        subtitle: "Find and consult certified doctors near you.",
        cta: "Find Doctors",
        to: "/doctors/search",
        icon: (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
            </svg>
        ),
    },
    {
        title: "Buy Medicines",
        subtitle: "Order prescribed and everyday medicines online.",
        cta: "Shop Now",
        to: "/medicines",
        icon: (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7Z" />
                <path d="m8.5 8.5 7 7" />
            </svg>
        ),
    },
    {
        title: "Lab Tests",
        subtitle: "View tests your doctor has assigned to you.",
        cta: "My Bookings",
        to: "/my-lab-bookings",
        icon: (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
                <path d="M9 2h6M8 15h8" />
            </svg>
        ),
    },
    {
        title: "Your Cart",
        subtitle: "Review items before checkout.",
        cta: "View Cart",
        to: "/cart",
        icon: (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
        ),
    },
];

function PatientDashboard() {
    const name = localStorage.getItem("name") || "there";
    const { cartCount } = useCart();

    const [appointments, setAppointments] = useState([]);
    const [orders, setOrders] = useState([]);
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchAll() {
            try {
                const token = localStorage.getItem("token");
                const headers = { Authorization: `Bearer ${token}` };

                // Fetched together so the stat cards and upcoming panel are
                // all ready the moment loading finishes.
                const [apptRes, orderRes, presRes] = await Promise.all([
                    fetch(`${API_BASE}/appointments/my`, { headers }),
                    fetch(`${API_BASE}/orders/my`, { headers }),
                    fetch(`${API_BASE}/prescriptions/my`, { headers }),
                ]);
                const apptData = await apptRes.json();
                const orderData = await orderRes.json();
                const presData = await presRes.json();

                if (apptRes.ok) setAppointments(apptData.appointments || []);
                if (orderRes.ok) setOrders(orderData.orders || []);
                if (presRes.ok) setPrescriptions(presData.prescriptions || []);
            } catch (err) {
                // Dashboard degrades gracefully to zeros — the dedicated
                // pages (My Appointments, My Orders, etc.) still show real
                // error messages if something's actually wrong.
            } finally {
                setLoading(false);
            }
        }
        fetchAll();
    }, []);

    const upcoming = appointments
        .filter((a) => a.status === "pending" || a.status === "confirmed")
        .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

    const nextAppointment = upcoming[0];

    if (loading) {
        return (
            <PatientLayout active="dashboard">
                <div style={styles.centerWrap}>Loading your dashboard...</div>
            </PatientLayout>
        );
    }

    return (
        <PatientLayout active="dashboard">
            <div style={styles.page}>
                <div style={styles.container}>
                    {/* Banner */}
                    <div style={styles.banner}>
                        <p style={styles.bannerEyebrow}>PATIENT DASHBOARD</p>
                        <h1 style={styles.bannerHeading}>Welcome back, {name}</h1>
                        <p style={styles.bannerSub}>
                            Book a doctor, order medicines, or pick up where you left off — all in one place.
                        </p>
                    </div>

                    {/* Stat cards */}
                    <div style={styles.statsRow}>
                        <div style={styles.statCard}>
                            <span style={styles.statLabel}>Upcoming Appointments</span>
                            <span style={styles.statValue}>{upcoming.length}</span>
                        </div>
                        <div style={styles.statCard}>
                            <span style={styles.statLabel}>Cart Items</span>
                            <span style={styles.statValue}>{cartCount}</span>
                        </div>
                        <div style={styles.statCard}>
                            <span style={styles.statLabel}>Total Orders</span>
                            <span style={styles.statValue}>{orders.length}</span>
                        </div>
                        <div style={styles.statCard}>
                            <span style={styles.statLabel}>Prescriptions</span>
                            <span style={styles.statValue}>{prescriptions.length}</span>
                        </div>
                    </div>

                    {/* Upcoming appointment panel */}
                    <div style={styles.panel}>
                        <div style={styles.panelHeader}>
                            <h3 style={styles.panelTitle}>Your Next Appointment</h3>
                            <Link to="/my-appointments" style={styles.panelLink}>View all →</Link>
                        </div>
                        {nextAppointment ? (
                            <div style={styles.apptRow}>
                                <div>
                                    <p style={styles.apptName}>Dr. {nextAppointment.doctor_name}</p>
                                    <p style={styles.apptMeta}>
                                        {nextAppointment.doctor_specialty} · {nextAppointment.doctor_city}
                                    </p>
                                    <p style={styles.apptWhen}>
                                        {new Date(nextAppointment.scheduled_at).toLocaleDateString(undefined, {
                                            weekday: "short", month: "short", day: "numeric",
                                        })}
                                        {" · "}
                                        {new Date(nextAppointment.scheduled_at).toLocaleTimeString(undefined, {
                                            hour: "2-digit", minute: "2-digit",
                                        })}
                                    </p>
                                </div>
                                <span
                                    style={{
                                        ...styles.badge,
                                        ...(nextAppointment.status === "confirmed" ? styles.badgeConfirmed : styles.badgePending),
                                    }}
                                >
                                    {nextAppointment.status}
                                </span>
                            </div>
                        ) : (
                            <div style={styles.emptyState}>
                                <p style={styles.emptyText}>You don't have any upcoming appointments.</p>
                                <Link to="/doctors/search" style={styles.emptyBtn}>Find a Doctor</Link>
                            </div>
                        )}
                    </div>

                    {/* Video consultations */}
                    <VideoConsultationsPanel appointments={appointments} role="patient" />

                    {/* Quick actions */}
                    <h2 style={styles.sectionTitle}>Quick Actions</h2>
                    <div style={styles.grid}>
                        {dashboardCards.map((card) => (
                            <Link key={card.to} to={card.to} style={styles.card}>
                                <div style={styles.iconWrap}>{card.icon}</div>
                                <h3 style={styles.cardTitle}>{card.title}</h3>
                                <p style={styles.cardSubtitle}>{card.subtitle}</p>
                                <span style={styles.cardCta}>
                                    {card.cta}
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M5 12h14M13 6l6 6-6 6" />
                                    </svg>
                                </span>
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </PatientLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "1000px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },

    banner: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        borderRadius: "18px",
        padding: "32px 36px",
        boxShadow: "0 8px 24px rgba(11, 95, 165, 0.18)",
    },
    bannerEyebrow: {
        color: "rgba(255,255,255,0.75)",
        fontSize: "12px",
        fontWeight: 700,
        letterSpacing: "1px",
        margin: "0 0 8px",
    },
    bannerHeading: {
        color: "#fff",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "26px",
        margin: "0 0 6px",
    },
    bannerSub: { color: "rgba(255,255,255,0.9)", fontSize: "14px", margin: 0 },

    statsRow: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
        gap: "16px",
        marginTop: "24px",
    },
    statCard: {
        background: "#fff",
        borderRadius: "14px",
        padding: "18px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
    },
    statLabel: { fontSize: "12.5px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" },
    statValue: { fontSize: "24px", fontWeight: 700, color: "#1F2937", fontFamily: "'Poppins', sans-serif" },

    panel: {
        background: "#fff",
        borderRadius: "16px",
        padding: "26px 28px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        marginTop: "24px",
    },
    panelHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "16px",
    },
    panelTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
        margin: 0,
    },
    panelLink: { color: "#0B5FA5", fontWeight: 600, fontSize: "13px", textDecoration: "none" },
    apptRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
    apptName: { margin: "0 0 4px", fontWeight: 700, fontSize: "16px", color: "#1F2937" },
    apptMeta: { margin: "0 0 4px", color: "#4ca0ab", fontSize: "13px", fontWeight: 600 },
    apptWhen: { margin: 0, fontSize: "13.5px", color: "#374151" },
    badge: {
        fontSize: "11px",
        fontWeight: 700,
        textTransform: "uppercase",
        padding: "4px 12px",
        borderRadius: "12px",
        letterSpacing: "0.4px",
    },
    badgeConfirmed: { background: "#E0F2FE", color: "#075985" },
    badgePending: { background: "#FEF3C7", color: "#92400E" },
    emptyState: { textAlign: "center", padding: "12px 0" },
    emptyText: { color: "#6B7280", fontSize: "14px", margin: "0 0 14px" },
    emptyBtn: {
        display: "inline-block",
        background: "#0B5FA5",
        color: "#fff",
        padding: "10px 22px",
        borderRadius: "20px",
        fontWeight: 600,
        fontSize: "13.5px",
        textDecoration: "none",
    },

    sectionTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "18px",
        color: "#1F2937",
        margin: "32px 0 16px",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "16px",
    },
    card: {
        background: "#fff",
        borderRadius: "14px",
        padding: "22px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        textDecoration: "none",
        color: "#1F2937",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
    },
    iconWrap: {
        width: "44px",
        height: "44px",
        borderRadius: "12px",
        background: "#e5f5f7",
        color: "#0B5FA5",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: "6px",
    },
    cardTitle: { fontFamily: "'Poppins', sans-serif", fontSize: "16px", margin: 0, color: "#1F2937" },
    cardSubtitle: { fontSize: "13px", color: "#6B7280", lineHeight: "1.6", margin: "0 0 8px" },
    cardCta: {
        marginTop: "auto",
        fontSize: "13.5px",
        fontWeight: 600,
        color: "#0B5FA5",
        display: "flex",
        alignItems: "center",
        gap: "6px",
    },
};

export default PatientDashboard;