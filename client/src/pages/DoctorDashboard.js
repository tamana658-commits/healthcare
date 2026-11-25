// src/pages/DoctorDashboard.js
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DoctorLayout from "../components/DoctorLayout";
import VideoConsultationsPanel from "../components/Video/VideoConsultationsPanel";
import { API_BASE } from "../config";

const SPECIALTIES = [
    "General Physician", "Dermatology", "Obstetrics & Gynaecology", "Orthopaedics",
    "ENT", "Neurology", "Cardiology", "Urology", "Gastroenterology", "Psychiatry",
    "Paediatrics", "Pulmonology", "Endocrinology", "Nephrology", "Neurosurgery",
    "Rheumatology", "Ophthalmology", "Surgical Gastroenterology", "Infectious Disease",
    "General & Laparoscopic Surgery", "Psychology", "Medical Oncology", "Diabetology", "Dentist",
];

function DoctorDashboard() {
    const [profile, setProfile] = useState(null);
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");

    // "overview" is now the landing view. "profile" is opened deliberately
    // from a tab or a quick-action card, instead of being the first thing
    // a doctor sees every time they log in.
    const [view, setView] = useState("overview");
    const [searchParams] = useSearchParams();

    // Lets the sidebar's "Dr. Bob" click take you straight to the Profile
    // tab, even when clicked from the Appointments or Availability page —
    // it navigates to /doctor-dashboard?tab=profile, and this effect
    // catches that flag on load AND on any later change (e.g. clicking it
    // again while already on this page, where the component doesn't remount).
    useEffect(() => {
        if (searchParams.get("tab") === "profile") {
            setView("profile");
        } else {
            setView("overview");
        }
    }, [searchParams]);

    const [form, setForm] = useState({
        specialty: "",
        city: "",
        consultation_fee: "",
    });

    const fetchAll = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem("token");
            const headers = { Authorization: `Bearer ${token}` };

            // Fetched together so the overview's stat cards and upcoming
            // list are ready the moment loading finishes, instead of
            // popping in one after another.
            const [profileRes, apptRes] = await Promise.all([
                fetch(`${API_BASE}/doctors/profile`, { headers }),
                fetch(`${API_BASE}/appointments/doctor`, { headers }),
            ]);
            const profileData = await profileRes.json();
            const apptData = await apptRes.json();

            if (profileRes.ok) {
                setProfile(profileData.doctor);
                setForm({
                    specialty: profileData.doctor.specialty || "",
                    city: profileData.doctor.city || "",
                    consultation_fee: profileData.doctor.consultation_fee ?? "",
                });
            } else {
                setError(profileData.message || "Could not load your profile.");
            }

            if (apptRes.ok) {
                setAppointments(apptData.appointments || []);
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAll();
    }, []);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setError("");
        setSaveMessage("");
        setSaving(true);

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/doctors/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    specialty: form.specialty,
                    city: form.city,
                    consultation_fee: form.consultation_fee === "" ? null : form.consultation_fee,
                }),
            });
            const data = await res.json();

            if (res.ok) {
                setProfile(data.doctor);
                setSaveMessage("Profile saved.");
            } else {
                setError(data.message || "Could not save profile.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <DoctorLayout active={view === "profile" ? "profile" : "dashboard"}>
                <div style={styles.centerWrap}>Loading your dashboard...</div>
            </DoctorLayout>
        );
    }

    const isVisible = Boolean(profile?.specialty && profile?.city);
    const pendingCount = appointments.filter((a) => a.status === "pending").length;
    const confirmedCount = appointments.filter((a) => a.status === "confirmed").length;
    const upcoming = appointments
        .filter((a) => a.status === "pending" || a.status === "confirmed")
        .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
        .slice(0, 4);

    return (
        <DoctorLayout active={view === "profile" ? "profile" : "dashboard"}>
        <div style={styles.page}>
            <div style={styles.container}>
                {/* Banner — the first thing a doctor sees now, replacing the profile form */}
                <div style={styles.banner}>
                    <div>
                        <p style={styles.bannerEyebrow}>DOCTOR DASHBOARD</p>
                        <h1 style={styles.bannerHeading}>Welcome back, Dr. {profile?.name}</h1>
                        <p style={styles.bannerSub}>
                            {profile?.specialty
                                ? `${profile.specialty} · ${profile.city}`
                                : "Complete your profile so patients can find you."}
                        </p>
                    </div>
                    <span style={{ ...styles.visPill, ...(isVisible ? styles.pillGreenOnDark : styles.pillGreyOnDark) }}>
                        {isVisible ? "Visible to patients" : "Not visible yet"}
                    </span>
                </div>

                {error && <p style={{ color: "#DC2626", marginTop: "16px" }}>{error}</p>}
                {saveMessage && <p style={{ color: "#1E7E42", marginTop: "16px" }}>{saveMessage}</p>}

                {/* Stat cards */}
                <div style={styles.statsRow}>
                    <div style={styles.statCard}>
                        <span style={styles.statLabel}>Pending</span>
                        <span style={styles.statValue}>{pendingCount}</span>
                    </div>
                    <div style={styles.statCard}>
                        <span style={styles.statLabel}>Confirmed</span>
                        <span style={styles.statValue}>{confirmedCount}</span>
                    </div>
                    <div style={styles.statCard}>
                        <span style={styles.statLabel}>Total Booked</span>
                        <span style={styles.statValue}>{appointments.length}</span>
                    </div>
                    <div style={styles.statCard}>
                        <span style={styles.statLabel}>Consultation Fee</span>
                        <span style={styles.statValue}>
                            {profile?.consultation_fee != null ? `₹${profile.consultation_fee}` : "—"}
                        </span>
                    </div>
                </div>

                {/* Tabs */}
                <div style={styles.tabRow}>
                    <button
                        style={{ ...styles.tabBtn, ...(view === "overview" ? styles.tabBtnActive : {}) }}
                        onClick={() => setView("overview")}
                    >
                        Overview
                    </button>
                    <button
                        style={{ ...styles.tabBtn, ...(view === "profile" ? styles.tabBtnActive : {}) }}
                        onClick={() => setView("profile")}
                    >
                        Edit Profile
                    </button>
                </div>

                {view === "overview" ? (
                    <div style={styles.overviewGrid}>
                        <div style={styles.mainCol}>
                            <div style={styles.panel}>
                                <div style={styles.panelHeader}>
                                    <h3 style={styles.panelTitle}>Upcoming Appointments</h3>
                                    <Link to="/doctor-appointments" style={styles.panelLink}>View all →</Link>
                                </div>
                                {upcoming.length === 0 ? (
                                    <p style={styles.emptyText}>Nothing booked yet.</p>
                                ) : (
                                    upcoming.map((appt) => {
                                        const when = new Date(appt.scheduled_at);
                                        return (
                                            <div key={appt.appointment_id} style={styles.apptRow}>
                                                <div>
                                                    <p style={styles.apptName}>{appt.patient_name}</p>
                                                    <p style={styles.apptWhen}>
                                                        {when.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                                                        {" · "}
                                                        {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                                    </p>
                                                </div>
                                                <span
                                                    style={{
                                                        ...styles.badge,
                                                        ...(appt.status === "confirmed" ? styles.badgeConfirmed : styles.badgePending),
                                                    }}
                                                >
                                                    {appt.status}
                                                </span>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            <VideoConsultationsPanel appointments={appointments} role="doctor" style={{ marginTop: "24px" }} />
                        </div>

                        <div style={styles.sideCol}>
                            <div style={styles.sideCard}>
                                <h3 style={styles.sideCardTitle}>Appointments</h3>
                                <p style={styles.sideCardText}>Confirm, decline, or complete visits.</p>
                                <Link to="/doctor-appointments" style={styles.sideCardLink}>Manage Appointments →</Link>
                            </div>
                            <div style={styles.sideCard}>
                                <h3 style={styles.sideCardTitle}>Availability</h3>
                                <p style={styles.sideCardText}>Set the weekly hours patients can book you for.</p>
                                <Link to="/doctor-availability" style={styles.sideCardLink}>Manage Availability →</Link>
                            </div>
                            <div style={styles.sideCard}>
                                <h3 style={styles.sideCardTitle}>Profile</h3>
                                <p style={styles.sideCardText}>Keep your specialty, city, and fee up to date.</p>
                                <button style={styles.sideCardLinkBtn} onClick={() => setView("profile")}>
                                    Edit Profile →
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div style={styles.panel}>
                        <button style={styles.backBtn} onClick={() => setView("overview")}>← Back to overview</button>

                        <form onSubmit={handleSave}>
                            <label style={styles.label}>Full name</label>
                            <input type="text" value={profile?.name || ""} readOnly style={styles.inputReadOnly} />

                            <label style={styles.label}>Email</label>
                            <input type="email" value={profile?.email || ""} readOnly style={styles.inputReadOnly} />

                            <label style={styles.label}>Phone</label>
                            <input type="text" value={profile?.phone || ""} readOnly style={styles.inputReadOnly} />

                            <label style={styles.label}>Specialty</label>
                            <select
                                name="specialty"
                                value={form.specialty}
                                onChange={handleChange}
                                style={styles.input}
                            >
                                <option value="">Select a specialty</option>
                                {SPECIALTIES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>

                            <label style={styles.label}>City</label>
                            <input
                                type="text"
                                name="city"
                                value={form.city}
                                onChange={handleChange}
                                style={styles.input}
                            />

                            <label style={styles.label}>Consultation fee (₹)</label>
                            <input
                                type="number"
                                name="consultation_fee"
                                value={form.consultation_fee}
                                onChange={handleChange}
                                min="0"
                                step="0.01"
                                style={styles.input}
                            />
                            <p style={styles.hint}>
                                Shown to patients on your profile and charged as an advance
                                payment when they book. Leave blank if you don't want to charge yet.
                            </p>

                            <button type="submit" disabled={saving} style={styles.saveBtn}>
                                {saving ? "Saving..." : "Save Profile"}
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </div>
        </DoctorLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    container: { maxWidth: "1000px", margin: "0 auto" },

    banner: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        borderRadius: "18px",
        padding: "32px 36px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        flexWrap: "wrap",
        gap: "16px",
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
    bannerSub: {
        color: "rgba(255,255,255,0.9)",
        fontSize: "14px",
        margin: 0,
    },
    visPill: {
        fontSize: "12.5px",
        fontWeight: 700,
        padding: "8px 16px",
        borderRadius: "20px",
        whiteSpace: "nowrap",
    },
    pillGreenOnDark: { background: "rgba(255,255,255,0.25)", color: "#fff" },
    pillGreyOnDark: { background: "rgba(0,0,0,0.18)", color: "#fff" },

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

    tabRow: {
        display: "flex",
        gap: "8px",
        marginTop: "28px",
        marginBottom: "20px",
        borderBottom: "1px solid #E2E8F0",
    },
    tabBtn: {
        background: "none",
        border: "none",
        padding: "10px 4px",
        marginRight: "24px",
        fontSize: "14.5px",
        fontWeight: 600,
        color: "#6B7280",
        cursor: "pointer",
        borderBottom: "2px solid transparent",
    },
    tabBtnActive: {
        color: "#0B5FA5",
        borderBottom: "2px solid #0B5FA5",
    },

    overviewGrid: {
        display: "grid",
        gridTemplateColumns: "1.6fr 1fr",
        gap: "20px",
        alignItems: "start",
    },
    mainCol: { display: "flex", flexDirection: "column", gap: "16px" },
    panel: {
        background: "#fff",
        borderRadius: "16px",
        padding: "28px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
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
    emptyText: { color: "#9CA3AF", fontSize: "14px", margin: 0 },
    apptRow: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "12px 0",
        borderTop: "1px solid #F0F4F8",
    },
    apptName: { margin: "0 0 2px", fontWeight: 600, fontSize: "14.5px", color: "#1F2937" },
    apptWhen: { margin: 0, fontSize: "13px", color: "#6B7280" },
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

    sideCol: { display: "flex", flexDirection: "column", gap: "16px" },
    sideCard: {
        background: "#fff",
        borderRadius: "16px",
        padding: "22px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    sideCardTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "15px",
        color: "#1F2937",
        margin: "0 0 8px",
    },
    sideCardText: {
        color: "#6B7280",
        fontSize: "13px",
        lineHeight: "1.6",
        margin: "0 0 12px",
    },
    sideCardLink: { color: "#0B5FA5", fontWeight: 600, fontSize: "13px", textDecoration: "none" },
    sideCardLinkBtn: {
        background: "none",
        border: "none",
        padding: 0,
        color: "#0B5FA5",
        fontWeight: 600,
        fontSize: "13px",
        cursor: "pointer",
    },

    backBtn: {
        background: "none",
        border: "none",
        color: "#0B5FA5",
        fontWeight: 600,
        fontSize: "13.5px",
        cursor: "pointer",
        padding: 0,
        marginBottom: "20px",
    },
    label: {
        display: "block",
        fontSize: "13px",
        fontWeight: 600,
        color: "#1F2937",
        marginBottom: "6px",
        marginTop: "16px",
    },
    input: {
        width: "100%",
        padding: "11px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        boxSizing: "border-box",
        background: "#fff",
    },
    inputReadOnly: {
        width: "100%",
        padding: "11px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        boxSizing: "border-box",
        background: "#F3F4F6",
        color: "#6B7280",
    },
    hint: { color: "#9CA3AF", fontSize: "12.5px", marginTop: "8px", lineHeight: "1.5" },
    saveBtn: {
        marginTop: "24px",
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "13px 28px",
        borderRadius: "24px",
        fontWeight: 700,
        fontSize: "15px",
        cursor: "pointer",
    },
};

export default DoctorDashboard;