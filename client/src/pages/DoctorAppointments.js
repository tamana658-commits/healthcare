// src/pages/DoctorAppointments.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DoctorLayout from "../components/DoctorLayout";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";
import { isOnline, modeLabel, modeBadgeStyle, joinVideoCall } from "../utils/consultation";

const statusStyles = {
    pending: { background: "#FEF3C7", color: "#92400E" },
    confirmed: { background: "#E0F2FE", color: "#075985" },
    completed: { background: "#E9F7EF", color: "#1E7E42" },
    cancelled: { background: "#FDECEC", color: "#B3261E" },
};

function DoctorAppointments() {
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actioningId, setActioningId] = useState(null);
    const [page, setPage] = useState(1);

    // Result of the last confirm/decline/complete click. Separate from
    // `error` (loading the list) so a failed action never hides the list.
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState("");

    const fetchAppointments = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/appointments/doctor`, {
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

    const handleStatusChange = async (appointmentId, status) => {
        setActionError("");
        setNotice("");
        setActioningId(appointmentId);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/appointments/${appointmentId}/status`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ status }),
            });
            const data = await res.json();

            if (res.ok) {
                setNotice(data.message || "Appointment updated.");
                await fetchAppointments();
            } else {
                setActionError(data.message || "Could not update this appointment.");
            }
        } catch (err) {
            setActionError("Could not connect to server.");
        } finally {
            setActioningId(null);
        }
    };

    if (loading) {
        return (
            <DoctorLayout active="appointments">
                <div style={styles.centerWrap}>Loading your appointments...</div>
            </DoctorLayout>
        );
    }

    // The "awaiting your response" count uses EVERY appointment, not just this page.
    const pendingCount = appointments.filter((a) => a.status === "pending").length;
    const view = paginate(appointments, page);

    return (
        <DoctorLayout active="appointments">
        <div style={styles.page}>
            <div style={styles.container}>
                <div style={styles.headerRow}>
                    <h1 style={styles.heading}>Your Appointments</h1>
                    {pendingCount > 0 && (
                        <span style={styles.pendingPill}>{pendingCount} awaiting your response</span>
                    )}
                </div>

                {error && <p style={{ color: "#DC2626" }}>{error}</p>}
                {actionError && <p style={{ color: "#DC2626" }}>{actionError}</p>}
                {notice && <p style={{ color: "#1E7E42" }}>{notice}</p>}

                {!error && appointments.length === 0 && (
                    <div style={styles.emptyWrap}>
                        <p style={styles.emptyText}>No one has booked you yet.</p>
                        <p style={styles.emptySub}>
                            Once your profile is complete, patients can find and book you
                            from the Find Doctors page.
                        </p>
                    </div>
                )}

                <div style={styles.list}>
                    {view.pageItems.map((appt) => {
                        const when = new Date(appt.scheduled_at);
                        const badge = statusStyles[appt.status] || statusStyles.pending;

                        return (
                            <div key={appt.appointment_id} style={styles.card}>
                                <div style={{ flex: 1 }}>
                                    <div style={styles.cardTop}>
                                        <h3 style={styles.patientName}>{appt.patient_name}</h3>
                                        <span style={{ ...styles.badge, ...badge }}>{appt.status}</span>
                                        <span style={{ ...styles.badge, ...modeBadgeStyle(appt) }}>{modeLabel(appt)}</span>
                                    </div>
                                    <p style={styles.meta}>{appt.patient_phone}</p>
                                    <p style={styles.when}>
                                        {when.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
                                        {" · "}
                                        {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                    </p>
                                    {appt.reason && <p style={styles.reason}>"{appt.reason}"</p>}
                                </div>

                                <div style={styles.actions}>
                                    {isOnline(appt) && appt.status === "confirmed" && (
                                        <button
                                            type="button"
                                            style={{ ...styles.chatLink, cursor: "pointer", font: "inherit", background: "#0B5FA5", color: "#fff", border: "none" }}
                                            onClick={() => joinVideoCall(appt.appointment_id, API_BASE)}
                                        >
                                            Join video call
                                        </button>
                                    )}
                                    {isOnline(appt) && (appt.status === "confirmed" || appt.status === "pending") && (
                                        <Link to="/messages" style={styles.chatLink}>Open chat</Link>
                                    )}
                                    {appt.status === "pending" && (
                                        <>
                                            <button
                                                style={styles.confirmBtn}
                                                disabled={actioningId === appt.appointment_id}
                                                onClick={() => handleStatusChange(appt.appointment_id, "confirmed")}
                                            >
                                                {actioningId === appt.appointment_id ? "..." : "Confirm"}
                                            </button>
                                            <button
                                                style={styles.declineBtn}
                                                disabled={actioningId === appt.appointment_id}
                                                onClick={() => handleStatusChange(appt.appointment_id, "cancelled")}
                                            >
                                                Decline
                                            </button>
                                        </>
                                    )}
                                    {appt.status === "confirmed" && (
                                        <button
                                            style={styles.completeBtn}
                                            disabled={actioningId === appt.appointment_id}
                                            onClick={() => handleStatusChange(appt.appointment_id, "completed")}
                                        >
                                            {actioningId === appt.appointment_id ? "..." : "Mark Completed"}
                                        </button>
                                    )}
                                    {appt.status === "completed" && (
                                        <Link
                                            to={`/prescriptions/${appt.appointment_id}`}
                                            style={styles.prescriptionLink}
                                        >
                                            Prescription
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
        </DoctorLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "760px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    headerRow: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "10px",
        marginBottom: "24px",
    },
    heading: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "26px",
        color: "#1F2937",
        margin: 0,
    },
    pendingPill: {
        background: "#FEF3C7",
        color: "#92400E",
        fontSize: "12.5px",
        fontWeight: 700,
        padding: "6px 14px",
        borderRadius: "16px",
    },
    emptyWrap: {
        background: "#fff",
        borderRadius: "14px",
        padding: "50px 20px",
        textAlign: "center",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    emptyText: { color: "#1F2937", fontWeight: 600, marginBottom: "6px" },
    emptySub: { color: "#6B7280", fontSize: "13.5px", margin: 0 },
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
    patientName: {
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
    confirmBtn: {
        background: "#0B5FA5",
        border: "none",
        color: "#fff",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
        whiteSpace: "nowrap",
    },
    declineBtn: {
        background: "none",
        border: "1px solid #DC2626",
        color: "#DC2626",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
        whiteSpace: "nowrap",
    },
    completeBtn: {
        background: "#1E7E42",
        border: "none",
        color: "#fff",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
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

export default DoctorAppointments;