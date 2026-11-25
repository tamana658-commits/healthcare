// src/components/Video/VideoConsultationsPanel.js
//
// A small dashboard panel listing the person's upcoming online (video)
// appointments, each with a button that opens the consultation page. Shown
// on both the patient and the doctor dashboards so video calls are visible
// without digging through the appointments list.
import { Link } from "react-router-dom";
import JoinVideoButton from "./JoinVideoButton";
import { isOnline } from "../../utils/consultation";

const CLOSES_AFTER_MIN = 180; // the room stays open this long after the start time

function dayLabel(date) {
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow";
    return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function VideoConsultationsPanel({ appointments, role, style }) {
    const isDoctor = role === "doctor";
    const now = Date.now();

    const online = (appointments || []).filter((a) => isOnline(a));

    // Confirmed and not yet over.
    const upcoming = online
        .filter((a) => a.status === "confirmed" && new Date(a.scheduled_at).getTime() + CLOSES_AFTER_MIN * 60000 > now)
        .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
        .slice(0, 3);

    const awaitingConfirmation = online.filter(
        (a) => a.status === "pending" && new Date(a.scheduled_at).getTime() > now
    ).length;

    return (
        <div style={{ ...S.panel, ...style }}>
            <div style={S.header}>
                <h3 style={S.title}>Video Consultations</h3>
                <Link to={isDoctor ? "/doctor-appointments" : "/my-appointments"} style={S.link}>View all →</Link>
            </div>

            {upcoming.length === 0 ? (
                <div style={S.empty}>
                    <p style={S.emptyText}>
                        {isDoctor
                            ? "No confirmed video consultations coming up. Confirm an online booking and it will show here."
                            : "No video consultations scheduled. Choose \"Online\" when you book an appointment to see a doctor from home."}
                    </p>
                    {!isDoctor && <Link to="/doctors/search" style={S.emptyBtn}>Find a Doctor</Link>}
                </div>
            ) : (
                upcoming.map((a) => {
                    const when = new Date(a.scheduled_at);
                    const name = isDoctor ? a.patient_name : `Dr. ${a.doctor_name}`;
                    const sub = isDoctor ? a.reason : a.doctor_specialty;
                    return (
                        <div key={a.appointment_id} style={S.row}>
                            <div style={{ minWidth: 0 }}>
                                <p style={S.name}>{name}</p>
                                <p style={S.when}>
                                    <strong style={{ color: "#1F2937" }}>{dayLabel(when)}</strong>
                                    {" · "}
                                    {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                    {sub ? ` · ${sub}` : ""}
                                </p>
                            </div>
                            <JoinVideoButton appointment={a} />
                        </div>
                    );
                })
            )}

            {awaitingConfirmation > 0 && (
                <p style={S.note}>
                    {isDoctor
                        ? `${awaitingConfirmation} online booking${awaitingConfirmation > 1 ? "s" : ""} waiting for your confirmation.`
                        : `${awaitingConfirmation} online appointment${awaitingConfirmation > 1 ? "s are" : " is"} waiting for the doctor to confirm. The video button appears once confirmed.`}
                </p>
            )}
        </div>
    );
}

const S = {
    panel: {
        background: "#fff",
        borderRadius: "16px",
        padding: "26px 28px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        marginTop: "24px",
    },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" },
    title: { fontFamily: "'Poppins', sans-serif", fontSize: "16px", color: "#1F2937", margin: 0 },
    link: { color: "#0B5FA5", fontWeight: 600, fontSize: "13px", textDecoration: "none" },
    row: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "14px",
        flexWrap: "wrap",
        padding: "14px 0",
        borderTop: "1px solid #F0F4F8",
    },
    name: { margin: "0 0 3px", fontWeight: 700, fontSize: "15px", color: "#1F2937" },
    when: { margin: 0, fontSize: "13px", color: "#6B7280", lineHeight: 1.45 },
    empty: { padding: "6px 0 2px" },
    emptyText: { color: "#6B7280", fontSize: "14px", lineHeight: 1.55, margin: "0 0 14px", maxWidth: 560 },
    emptyBtn: {
        display: "inline-block",
        background: "#0B5FA5",
        color: "#fff",
        padding: "9px 20px",
        borderRadius: "20px",
        fontWeight: 600,
        fontSize: "13.5px",
        textDecoration: "none",
    },
    note: { margin: "12px 0 0", paddingTop: "12px", borderTop: "1px solid #F0F4F8", fontSize: "13px", color: "#92400E" },
};

export default VideoConsultationsPanel;