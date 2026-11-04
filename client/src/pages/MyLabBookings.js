// src/pages/MyLabBookings.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";
import AddToCalendar from "../components/AddToCalendar";

const statusStyles = {
    assigned: { background: "#FEF3C7", color: "#92400E" },
    confirmed: { background: "#E0F2FE", color: "#075985" },
    sample_collected: { background: "#EDE9FE", color: "#5B21B6" },
    completed: { background: "#E9F7EF", color: "#1E7E42" },
    cancelled: { background: "#FDECEC", color: "#B3261E" },
};

const statusLabels = {
    assigned: "Needs Scheduling",
    confirmed: "Confirmed",
    sample_collected: "Sample Collected",
    completed: "Completed",
    cancelled: "Cancelled",
};

// NEW — bookings are grouped into three tabs instead of one flat list,
// so a patient can jump straight to what needs their action instead of
// scanning past everything else.
const TABS = [
    { key: "assigned", label: "Needs Scheduling", statuses: ["assigned"] },
    { key: "confirmed", label: "Confirmed", statuses: ["confirmed", "sample_collected"] },
    { key: "past", label: "Past", statuses: ["completed", "cancelled"] },
];

function MyLabBookings() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancellingId, setCancellingId] = useState(null);
    const [activeTab, setActiveTab] = useState("assigned");
    const [page, setPage] = useState(1);

    const fetchBookings = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/lab-bookings/my`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();

            if (res.ok) {
                setBookings(data.bookings || []);
            } else {
                setError(data.message || "Could not load your bookings.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBookings();
    }, []);

    const handleCancel = async (bookingId) => {
        setCancellingId(bookingId);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/lab-bookings/${bookingId}/cancel`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) {
                await fetchBookings();
            } else {
                setError(data.message || "Could not cancel this booking.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setCancellingId(null);
        }
    };

    if (loading) {
        return (
            <PatientLayout active="lab-bookings">
                <div style={styles.centerWrap}>Loading your lab bookings...</div>
            </PatientLayout>
        );
    }

    const activeTabConfig = TABS.find((t) => t.key === activeTab);
    const visibleBookings = bookings.filter((b) => activeTabConfig.statuses.includes(b.status));
    const view = paginate(visibleBookings, page);

    const emptyMessages = {
        assigned: "Nothing needs scheduling right now. Your doctor will assign a test here after your consultation, if one's needed.",
        confirmed: "No confirmed lab tests yet.",
        past: "No completed or cancelled tests yet.",
    };

    return (
        <PatientLayout active="lab-bookings">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>My Lab Bookings</h1>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}

                    <div style={styles.tabRow}>
                        {TABS.map((tab) => {
                            const count = bookings.filter((b) => tab.statuses.includes(b.status)).length;
                            return (
                                <button
                                    key={tab.key}
                                    onClick={() => { setActiveTab(tab.key); setPage(1); }}
                                    style={activeTab === tab.key ? styles.tabActive : styles.tab}
                                >
                                    {tab.label}
                                    {count > 0 && (
                                        <span style={activeTab === tab.key ? styles.tabBadgeActive : styles.tabBadge}>
                                            {count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {visibleBookings.length === 0 ? (
                        <div style={styles.emptyWrap}>
                            <p style={styles.emptyText}>{emptyMessages[activeTab]}</p>
                        </div>
                    ) : (
                        <div style={styles.list}>
                            {view.pageItems.map((booking) => {
                                const canCancel = ["assigned", "confirmed"].includes(booking.status);
                                const needsScheduling = booking.status === "assigned";
                                const badge = statusStyles[booking.status] || statusStyles.assigned;

                                return (
                                    <div key={booking.booking_id} style={styles.card}>
                                        <div style={{ flex: 1 }}>
                                            <div style={styles.cardTop}>
                                                <h3 style={styles.testName}>{booking.test_name}</h3>
                                                <span style={{ ...styles.badge, ...badge }}>
                                                    {statusLabels[booking.status] || booking.status}
                                                </span>
                                            </div>
                                            {booking.doctor_name && (
                                                <p style={styles.doctorLine}>Assigned by Dr. {booking.doctor_name}</p>
                                            )}
                                            {booking.preferred_date && (
                                                <p style={styles.when}>
                                                    Sample collection:{" "}
                                                    {new Date(booking.preferred_date).toLocaleDateString(undefined, {
                                                        weekday: "short", year: "numeric", month: "short", day: "numeric",
                                                    })}
                                                </p>
                                            )}
                                            {booking.address && <p style={styles.address}>{booking.address}</p>}
                                            <p style={styles.priceLine}>₹{booking.price}</p>
                                        </div>

                                        <div style={styles.actions}>
                                            {booking.status === "confirmed" && booking.preferred_date && (
                                                <AddToCalendar
                                                    allDay
                                                    title={`Lab test sample collection: ${booking.test_name}`}
                                                    start={booking.preferred_date}
                                                    details={`${booking.address ? `Address: ${booking.address}\n` : ""}Our team will call to confirm the pickup time.\nBooked on ApolloCare`}
                                                />
                                            )}
                                            {needsScheduling && (
                                                <Link
                                                    to={`/schedule-lab-test/${booking.booking_id}`}
                                                    style={styles.scheduleBtn}
                                                >
                                                    Schedule & Pay
                                                </Link>
                                            )}
                                            {canCancel && (
                                                <button
                                                    style={styles.cancelBtn}
                                                    onClick={() => handleCancel(booking.booking_id)}
                                                    disabled={cancellingId === booking.booking_id}
                                                >
                                                    {cancellingId === booking.booking_id ? "Cancelling..." : "Cancel"}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <Pagination
                        page={view.page}
                        totalPages={view.totalPages}
                        total={view.total}
                        onPageChange={setPage}
                    />
                </div>
            </div>
        </PatientLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "700px", margin: "0 auto" },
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
    tabRow: {
        display: "flex",
        gap: "8px",
        marginBottom: "20px",
        flexWrap: "wrap",
    },
    tab: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
        background: "#fff",
        border: "1px solid #E2E8F0",
        color: "#6B7280",
        padding: "9px 16px",
        borderRadius: "20px",
        fontSize: "13.5px",
        fontWeight: 600,
        cursor: "pointer",
    },
    tabActive: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
        background: "#0B5FA5",
        border: "1px solid #0B5FA5",
        color: "#fff",
        padding: "9px 16px",
        borderRadius: "20px",
        fontSize: "13.5px",
        fontWeight: 600,
        cursor: "pointer",
    },
    tabBadge: {
        background: "#F0F4F8",
        color: "#6B7280",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "10px",
        padding: "1px 7px",
        minWidth: "18px",
        textAlign: "center",
    },
    tabBadgeActive: {
        background: "rgba(255,255,255,0.25)",
        color: "#fff",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "10px",
        padding: "1px 7px",
        minWidth: "18px",
        textAlign: "center",
    },
    emptyWrap: {
        background: "#fff",
        borderRadius: "14px",
        padding: "50px 20px",
        textAlign: "center",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    emptyText: { color: "#6B7280", margin: 0, lineHeight: "1.6" },
    list: { display: "flex", flexDirection: "column", gap: "14px" },
    card: {
        background: "#fff",
        borderRadius: "12px",
        padding: "18px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "16px",
    },
    cardTop: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "4px" },
    testName: {
        margin: 0,
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
    },
    badge: {
        fontSize: "11px",
        fontWeight: 700,
        textTransform: "uppercase",
        padding: "3px 10px",
        borderRadius: "12px",
        letterSpacing: "0.4px",
        whiteSpace: "nowrap",
    },
    doctorLine: { margin: "4px 0", color: "#4ca0ab", fontSize: "13px", fontWeight: 600 },
    when: { margin: "4px 0", color: "#374151", fontSize: "13.5px" },
    address: { margin: "4px 0", color: "#6B7280", fontSize: "13px" },
    priceLine: { margin: "4px 0 0", color: "#0B5FA5", fontWeight: 700, fontSize: "14px" },
    actions: { display: "flex", flexDirection: "column", gap: "8px", flexShrink: 0, alignItems: "stretch" },
    scheduleBtn: {
        background: "#0B5FA5",
        color: "#fff",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        textDecoration: "none",
        textAlign: "center",
        whiteSpace: "nowrap",
    },
    cancelBtn: {
        background: "none",
        border: "1px solid #DC2626",
        color: "#DC2626",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
        flexShrink: 0,
        whiteSpace: "nowrap",
    },
};

export default MyLabBookings;