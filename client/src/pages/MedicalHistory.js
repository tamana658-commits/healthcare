// src/pages/MedicalHistory.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";
import MedicalRecords from "../components/MedicalRecords/MedicalRecords";

function MedicalHistory() {
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);

    useEffect(() => {
        async function fetchPrescriptions() {
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_BASE}/prescriptions/my`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await res.json();

                if (res.ok) {
                    setPrescriptions(data.prescriptions);
                } else {
                    setError(data.message || "Could not load your medical history.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }
        fetchPrescriptions();
    }, []);

    if (loading) {
        return (
            <PatientLayout active="history">
                <div style={styles.centerWrap}>Loading your medical history...</div>
            </PatientLayout>
        );
    }

    const view = paginate(prescriptions, page);

    return (
        <PatientLayout active="history">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>Medical History</h1>
                    <p style={styles.subtext}>
                        Your health records and the prescriptions from past visits, in one place.
                    </p>

                    <MedicalRecords />

                    <h2 style={styles.subheading}>Prescriptions</h2>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}

                    {!error && prescriptions.length === 0 && (
                        <div style={styles.emptyWrap}>
                            <p style={styles.emptyText}>
                                No prescriptions yet. They'll show up here once a doctor
                                completes a visit and adds one.
                            </p>
                            <Link to="/doctors/search" style={styles.primaryBtn}>Find a Doctor</Link>
                        </div>
                    )}

                    <div style={styles.list}>
                        {view.pageItems.map((p) => {
                            const when = new Date(p.scheduled_at);
                            return (
                                <div key={p.prescription_id} style={styles.card}>
                                    <div style={styles.cardTop}>
                                        <div>
                                            <h3 style={styles.doctorName}>Dr. {p.doctor_name}</h3>
                                            <p style={styles.meta}>{p.doctor_specialty}</p>
                                        </div>
                                        <span style={styles.dateTag}>
                                            {when.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                                        </span>
                                    </div>
                                    <p style={styles.content}>{p.content}</p>
                                    <Link to={`/prescriptions/${p.appointment_id}`} style={styles.viewLink}>
                                        View full prescription →
                                    </Link>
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
    container: { maxWidth: "760px", margin: "0 auto" },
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
        margin: "0 0 6px",
    },
    subheading: { fontFamily: "'Poppins', sans-serif", fontSize: "18px", color: "#1F2937", margin: "32px 0 14px" },
    subtext: { color: "#6B7280", fontSize: "13.5px", marginBottom: "24px" },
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
    },
    cardTop: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: "10px",
        gap: "12px",
    },
    doctorName: {
        margin: "0 0 2px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
    },
    meta: { margin: 0, color: "#4ca0ab", fontSize: "13px", fontWeight: 600 },
    dateTag: {
        color: "#6B7280",
        fontSize: "12.5px",
        whiteSpace: "nowrap",
        flexShrink: 0,
    },
    content: {
        whiteSpace: "pre-wrap",
        color: "#374151",
        fontSize: "13.5px",
        lineHeight: "1.7",
        margin: "0 0 12px",
        maxHeight: "84px",
        overflow: "hidden",
    },
    viewLink: {
        color: "#0B5FA5",
        fontWeight: 600,
        fontSize: "13px",
        textDecoration: "none",
    },
};

export default MedicalHistory;