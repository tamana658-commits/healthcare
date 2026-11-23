// src/pages/MyAppointments.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";
import { isOnline, modeLabel, modeBadgeStyle, joinVideoCall } from "../utils/consultation";

const statusStyles = {
    pending: { background: "#FEF3C7", color: "#92400E" },
    confirmed: { background: "#E0F2FE", color: "#075985" },
    completed: { background: "#E9F7EF", color: "#1E7E42" },
    cancelled: { background: "#FDECEC", color: "#B3261E" },
};

function MyAppointments() {
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancellingId, setCancellingId] = useState(null);
    const [page, setPage] = useState(1);

    // Result of the last cancel attempt. Kept separate from `error` (which
    // is about loading the list) so a failed cancel never hides the list.
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState("");

    const fetchAppointments = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/appointments/my`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();

            if (res.ok) {
                setAppointments(data.appointments);
            } else {
                setError(data.message || "Could not load your appointments.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAppointments();
    }, []);

    const handleCancel = async (appointmentId) => {
        setActionError("");
        setNotice("");
        setCancellingId(appointmentId);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/appointments/${appointmentId}/cancel`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();

            if (res.ok) {
                setNotice(data.message || "Appointment cancelled.");
                await fetchAppointments();
            } else {
                setActionError(data.message || "Could not cancel this appointment.");
            }
        } catch (err) {
            setActionError("Could not connect to server.");
        } finally {
            setCancellingId(null);
        }
    };

    if (loading) {
        return (
            <PatientLayout active="appointments">
                <div style={styles.centerWrap}>Loading your appointments...</div>
            </PatientLayout>
        );
    }

    const view = paginate(appointments, page);

    return (
        <PatientLayout active="appointments">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>My Appointments</h1>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}
                    {actionError && <p style={{ color: "#DC2626" }}>{actionError}</p>}
                    {notice && <p style={{ color: "#1E7E42" }}>{notice}</p>}

                    {!error && appointments.length === 0 && (
                        <div style={styles.emptyWrap}>
                            <p style={styles.emptyText}>You haven't booked any appointments yet.</p>
                            <Link to="/doctors" style={styles.primaryBtn}>Find a Doctor</Link>
                        </div>
                    )}

                    <div style={styles.list}>
                        {view.pageItems.map((appt) => {
                            const when = new Date(appt.scheduled_at);
                            const canCancel = appt.status === "pending" || appt.status === "confirmed";
                            const badge = statusStyles[appt.status] || statusStyles.pending;

                            return (
                                <div key={appt.appointment_id} style={styles.card}>
                                    <div style={{ flex: 1 }}>
                                        <div style={styles.cardTop}>
                                            <h3 style={styles.doctorName}>Dr. {appt.doctor_name}</h3>
                                            <span style={{ ...styles.badge, ...badge }}>{appt.status}</span>
                                            <span style={{ ...styles.badge, ...modeBadgeStyle(appt) }}>{modeLabel(appt)}</span>
                                        </div>
                                        <p style={styles.meta}>{appt.doctor_specialty} · {appt.doctor_city}</p>
                                        <p style={styles.when}>
                                            {when.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
                                            {" · "}
                                            {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                        </p>
                                        {appt.reason && <p style={styles.reason}>"{appt.reason}"</p>}
                                    </div>

                                    <div style={styles.actions}>
                                        {isOnline(appt) && appt.status === "confirmed" && (
                                            <>
                                                <button
                                                    type="button"
                                                    style={{ ...styles.chatLink, cursor: "pointer", font: "inherit", background: "#0B5FA5", color: "#fff", border: "none" }}
                                                    onClick={() => joinVideoCall(appt.appointment_id, API_BASE)}
                                                >
                                                    Join video call
                                                </button>
                                                <Link to="/messages" style={styles.chatLink}>Open chat</Link>
                                            </>
                                        )}
                                        {canCancel && (
                                            <button
                                                style={styles.cancelBtn}
                                                onClick={() => handleCancel(appt.appointment_id)}
                                                disabled={cancellingId === appt.appointment_id}
                                            >
                                                {cancellingId === appt.appointment_id ? "Cancelling..." : "Cancel"}
                                            </button>
                                        )}
                                        {appt.status === "completed" && (
                                            <Link
                                                to={`/prescriptions/${appt.appointment_id}`}
                                                style={styles.prescriptionLink}
                                            >
                                                View Prescription
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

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
        marginBottom: "24px",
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
    },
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
    cardTop: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" },
    doctorName: {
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
    },
    meta: { margin: "4px 0", color: "#4ca0ab", fontSize: "13px", fontWeight: 600 },
    when: { margin: "4px 0", color: "#374151", fontSize: "13.5px" },
    reason: { margin: "6px 0 0", color: "#6B7280", fontSize: "13px", fontStyle: "italic" },
    actions: { display: "flex", flexDirection: "column", gap: "8px", flexShrink: 0 },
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
    chatLink: {
        background: "#0B5FA5",
        color: "#fff",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        textDecoration: "none",
        textAlign: "center",
    },
    prescriptionLink: {
        background: "none",
        border: "1px solid #0B5FA5",
        color: "#0B5FA5",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        textDecoration: "none",
        textAlign: "center",
    },
};

export default MyAppointments;