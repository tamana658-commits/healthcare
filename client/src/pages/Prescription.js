// src/pages/Prescription.js
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { API_BASE } from "../config";
import PatientRecords from "../components/MedicalRecords/PatientRecords";

function Prescription() {
    const { appointmentId } = useParams();
    const role = localStorage.getItem("role");

    const [appointment, setAppointment] = useState(null);
    const [prescription, setPrescription] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [content, setContent] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");

    const fetchPrescription = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/prescriptions/appointment/${appointmentId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();

            if (res.ok) {
                setAppointment(data.appointment);
                setPrescription(data.prescription);
                setContent(data.prescription?.content || "");
            } else {
                setError(data.message || "Could not load this prescription.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPrescription();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [appointmentId]);

    const handleSave = async (e) => {
        e.preventDefault();
        setError("");
        setSaveMessage("");
        setSaving(true);

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/prescriptions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ appointment_id: appointmentId, content }),
            });
            const data = await res.json();

            if (res.ok) {
                setPrescription(data.prescription);
                setSaveMessage("Prescription saved.");
            } else {
                setError(data.message || "Could not save prescription.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div style={styles.centerWrap}>Loading...</div>;
    }

    if (error && !appointment) {
        return (
            <div style={styles.centerWrap}>
                <p style={{ color: "#DC2626" }}>{error}</p>
                <Link to="/" style={styles.backLink}>← Back Home</Link>
            </div>
        );
    }

    const isDoctorView = role === "doctor";
    const when = appointment ? new Date(appointment.scheduled_at) : null;

    return (
        <div style={styles.page}>
            <div style={styles.container}>
                <Link
                    to={isDoctorView ? "/doctor-appointments" : "/my-appointments"}
                    style={styles.backLink}
                >
                    ← Back to Appointments
                </Link>

                <div style={styles.headerCard}>
                    <h1 style={styles.heading}>Prescription</h1>
                    {appointment && (
                        <p style={styles.subtext}>
                            {isDoctorView
                                ? `Patient: ${appointment.patient_name}`
                                : `Dr. ${appointment.doctor_name} · ${appointment.doctor_specialty}`}
                            {when && (
                                <>
                                    {" · "}
                                    {when.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
                                </>
                            )}
                        </p>
                    )}
                </div>

                {isDoctorView && appointment && <PatientRecords patientId={appointment.patient_id} />}

                {error && <p style={{ color: "#DC2626" }}>{error}</p>}
                {saveMessage && <p style={{ color: "#1E7E42" }}>{saveMessage}</p>}

                {isDoctorView ? (
                    <form onSubmit={handleSave} style={styles.formCard}>
                        <label style={styles.label}>
                            {prescription ? "Edit prescription" : "Write prescription"}
                        </label>
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="Medicines, dosage, instructions, follow-up notes..."
                            rows={10}
                            style={styles.textarea}
                            required
                        />
                        <button type="submit" disabled={saving} style={styles.saveBtn}>
                            {saving ? "Saving..." : prescription ? "Update Prescription" : "Save Prescription"}
                        </button>
                    </form>
                ) : (
                    <div style={styles.formCard}>
                        {prescription ? (
                            <p style={styles.contentView}>{prescription.content}</p>
                        ) : (
                            <p style={styles.emptyText}>
                                Your doctor hasn't added a prescription for this visit yet.
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "680px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    backLink: {
        display: "inline-block",
        color: "#0B5FA5",
        fontSize: "14px",
        fontWeight: 600,
        textDecoration: "none",
        marginBottom: "20px",
    },
    headerCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "20px 24px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        marginBottom: "20px",
    },
    heading: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "22px",
        color: "#1F2937",
        margin: "0 0 6px",
    },
    subtext: { color: "#4ca0ab", fontWeight: 600, fontSize: "13.5px", margin: 0 },
    formCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "24px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    label: { display: "block", fontSize: "13px", fontWeight: 600, color: "#1F2937", marginBottom: "10px" },
    textarea: {
        width: "100%",
        padding: "12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        fontFamily: "inherit",
        lineHeight: "1.6",
        boxSizing: "border-box",
        resize: "vertical",
        marginBottom: "16px",
    },
    saveBtn: {
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "12px 24px",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "14px",
        cursor: "pointer",
    },
    contentView: {
        whiteSpace: "pre-wrap",
        color: "#1F2937",
        fontSize: "14.5px",
        lineHeight: "1.8",
        margin: 0,
    },
    emptyText: { color: "#9CA3AF", fontSize: "14px", margin: 0 },
};

export default Prescription;