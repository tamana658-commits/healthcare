// src/pages/VideoConsultation.js
//
// Video consultation page (/video/:appointmentId). Deliberately plain:
//   left  : check your camera, join, and the call itself
//   right : appointment details and a chat with the other person
// The server decides who may enter and when (see appointmentController).
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import DoctorLayout from "../components/DoctorLayout";
import ConsultChat from "../components/Video/ConsultChat";
import { API_BASE } from "../config";

/* ---------- helpers ---------- */

const pad = (n) => String(n).padStart(2, "0");

function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function loadJitsiScript(domain) {
    return new Promise((resolve, reject) => {
        if (window.JitsiMeetExternalAPI) return resolve();
        const existing = document.getElementById("jitsi-external-api");
        if (existing) existing.remove();
        const script = document.createElement("script");
        script.id = "jitsi-external-api";
        script.src = `https://${domain}/external_api.js`;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Could not load the video service."));
        document.body.appendChild(script);
    });
}

/* ---------- icons ---------- */

const Icon = ({ children, size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);
const MicIcon = () => <Icon><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Icon>;
const MicOffIcon = () => <Icon><path d="m3 3 18 18" /><path d="M9 9v2a3 3 0 0 0 5 2.1M15 9.3V6a3 3 0 0 0-5.9-.8" /><path d="M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.6 2.8M12 18v3" /></Icon>;
const CamIcon = ({ size = 20 }) => <Icon size={size}><rect x="2" y="6" width="13" height="12" rx="3" /><path d="m15 10 6-3v10l-6-3" /></Icon>;
const CamOffIcon = () => <Icon><path d="m3 3 18 18" /><path d="M10 6h2a3 3 0 0 1 3 3v2l6-3v9M15 15v1a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 2-2.8" /></Icon>;

/* ---------- page ---------- */

function VideoConsultation() {
    const { appointmentId } = useParams();
    const role = localStorage.getItem("role");
    const isDoctor = role === "doctor";
    const Layout = isDoctor ? DoctorLayout : PatientLayout;

    const [info, setInfo] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [clockOffset, setClockOffset] = useState(0); // server time - browser time
    const [tick, setTick] = useState(0);

    const [phase, setPhase] = useState("lobby"); // lobby | joining | live | ended
    const [micOn, setMicOn] = useState(true);
    const [camOn, setCamOn] = useState(true);
    const [mediaState, setMediaState] = useState("idle"); // idle | ready | blocked
    const [joinError, setJoinError] = useState("");
    const [elapsed, setElapsed] = useState(0);

    const previewRef = useRef(null);
    const streamRef = useRef(null);
    const callBoxRef = useRef(null);
    const apiRef = useRef(null);
    const liveSinceRef = useRef(null);

    /* ---- load room info ---- */
    const fetchInfo = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/appointments/${appointmentId}/video`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || "Could not open this consultation.");
                return;
            }
            setClockOffset(new Date(data.server_time).getTime() - Date.now());
            setInfo(data);
            setError("");
        } catch (e) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    }, [appointmentId]);

    useEffect(() => {
        fetchInfo();
    }, [fetchInfo]);

    useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), 1000);
        return () => clearInterval(id);
    }, []);

    const now = Date.now() + clockOffset;
    const opensAt = info ? new Date(info.opens_at).getTime() : 0;

    // When the countdown reaches zero, ask the server again so it hands us the room.
    useEffect(() => {
        if (info && info.state === "upcoming" && now >= opensAt) fetchInfo();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick]);

    useEffect(() => {
        if (phase === "live" && liveSinceRef.current) {
            setElapsed(Math.floor((Date.now() - liveSinceRef.current) / 1000));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick]);

    /* ---- camera / mic preview ---- */
    const stopPreview = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }
    }, []);

    const startPreview = useCallback(async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMediaState("blocked");
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            stopPreview();
            streamRef.current = stream;
            if (previewRef.current) previewRef.current.srcObject = stream;
            setMediaState("ready");
        } catch (e) {
            setMediaState("blocked");
        }
    }, [stopPreview]);

    const hasInfo = Boolean(info);
    const roomEnded = Boolean(info && info.state === "ended");
    useEffect(() => {
        if (!hasInfo || roomEnded || phase !== "lobby") return undefined;
        startPreview();
        return () => stopPreview();
    }, [hasInfo, roomEnded, phase, startPreview, stopPreview]);

    // Re-attach the stream whenever the <video> element is re-created.
    useEffect(() => {
        if (previewRef.current && streamRef.current) previewRef.current.srcObject = streamRef.current;
    });

    const toggleMic = () => {
        const next = !micOn;
        setMicOn(next);
        if (streamRef.current) streamRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
    };
    const toggleCam = () => {
        const next = !camOn;
        setCamOn(next);
        if (streamRef.current) streamRef.current.getVideoTracks().forEach((t) => (t.enabled = next));
    };

    /* ---- join the call ---- */
    const joinCall = () => {
        setJoinError("");
        stopPreview(); // release the camera so the call can use it
        setPhase("joining");
    };

    useEffect(() => {
        if (phase !== "joining" || !info || !info.room) return undefined;
        let cancelled = false;

        (async () => {
            try {
                await loadJitsiScript(info.domain);
                if (cancelled || !callBoxRef.current) return;

                const api = new window.JitsiMeetExternalAPI(info.domain, {
                    roomName: info.room,
                    parentNode: callBoxRef.current,
                    width: "100%",
                    height: "100%",
                    userInfo: { displayName: info.display_name },
                    configOverwrite: {
                        prejoinPageEnabled: false,
                        startWithAudioMuted: !micOn,
                        startWithVideoMuted: !camOn,
                        disableDeepLinking: true,
                        enableWelcomePage: false,
                        enableClosePage: false,
                        subject: "ApolloCare consultation",
                    },
                    interfaceConfigOverwrite: {
                        MOBILE_APP_PROMO: false,
                        SHOW_JITSI_WATERMARK: false,
                        SHOW_BRAND_WATERMARK: false,
                        SHOW_POWERED_BY: false,
                        DEFAULT_BACKGROUND: "#111827",
                        // The chat is on the right of this page, so Jitsi's own chat button is left out.
                        TOOLBAR_BUTTONS: ["microphone", "camera", "desktop", "tileview", "fullscreen", "settings", "hangup"],
                    },
                });
                apiRef.current = api;

                api.addListener("videoConferenceJoined", () => {
                    liveSinceRef.current = Date.now();
                    setPhase("live");
                });
                api.addListener("readyToClose", () => {
                    try { api.dispose(); } catch (e) { /* already gone */ }
                    apiRef.current = null;
                    liveSinceRef.current = null;
                    fetchInfo();
                    setPhase("ended");
                });
            } catch (e) {
                if (!cancelled) {
                    setJoinError("We couldn't load the video room inside this page. Use \"Open in a new tab\" instead.");
                    setPhase("lobby");
                }
            }
        })();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase]);

    // Leaving the page should hang up and free the camera.
    useEffect(() => {
        return () => {
            stopPreview();
            if (apiRef.current) {
                try { apiRef.current.dispose(); } catch (e) { /* ignore */ }
            }
        };
    }, [stopPreview]);

    const leaveCall = () => {
        if (apiRef.current) {
            try { apiRef.current.executeCommand("hangup"); } catch (e) { /* ignore */ }
        }
    };

    /* ---- derived values ---- */
    const appt = info && info.appointment;
    const otherName = appt ? (isDoctor ? appt.patient_name : `Dr. ${appt.doctor_name}`) : "";
    const otherSub = appt ? (isDoctor ? "Patient" : appt.doctor_specialty || "Doctor") : "";
    const startsAt = appt ? new Date(appt.scheduled_at) : null;
    const whenLabel = startsAt
        ? `${startsAt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${startsAt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`
        : "";
    const isOpen = Boolean(info && info.state === "open");
    const inCall = phase === "joining" || phase === "live";
    const finished = Boolean(info && (info.state === "ended" || phase === "ended")) && !inCall;
    const backTo = isDoctor ? "/doctor-appointments" : "/my-appointments";

    /* ---------- render ---------- */

    const css = `
        .vc-main { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 20px; align-items: start; }
        .vc-chatbox { height: 420px; }
        .vc-call { height: 520px; }
        .vc-btn:hover:not(:disabled) { filter: brightness(0.95); }
        .vc-btn:focus-visible, .vc-icon:focus-visible, .vc-link:focus-visible { outline: 2px solid #2563EB; outline-offset: 2px; }
        @keyframes vc-spin { to { transform: rotate(360deg); } }
        .vc-spinner { animation: vc-spin .9s linear infinite; }
        @media (max-width: 1000px) { .vc-main { grid-template-columns: minmax(0, 1fr); } .vc-call { height: 440px; } }
        @media (max-width: 520px) { .vc-call { height: 380px; } .vc-actionbar { flex-direction: column; align-items: stretch !important; } }
        @media (prefers-reduced-motion: reduce) { .vc-spinner { animation: none; } }
    `;

    if (loading) {
        return (
            <Layout active="appointments">
                <div style={S.centerWrap}>Loading...</div>
            </Layout>
        );
    }

    if (error || !info) {
        return (
            <Layout active="appointments">
                <div style={S.page}>
                    <div style={S.container}>
                        <div style={{ ...S.card, ...S.messageCard }}>
                            <h2 style={S.h2}>Video room unavailable</h2>
                            <p style={S.muted}>{error || "Something went wrong."}</p>
                            <Link to={backTo} className="vc-btn" style={S.primaryBtn}>Back to appointments</Link>
                        </div>
                    </div>
                </div>
            </Layout>
        );
    }

    let status;
    if (inCall) status = { text: "In call", color: "#15803D", bg: "#F0FDF4" };
    else if (finished) status = { text: "Ended", color: "#4B5563", bg: "#F3F4F6" };
    else if (info.state === "upcoming") status = { text: `Opens in ${formatClock(opensAt - now)}`, color: "#92400E", bg: "#FFFBEB" };
    else status = { text: "Room open", color: "#15803D", bg: "#F0FDF4" };

    return (
        <Layout active="appointments">
            <style>{css}</style>
            <div style={S.page}>
                <div style={S.container}>
                    <Link to={backTo} className="vc-link" style={S.back}>← Appointments</Link>

                    <div style={S.header}>
                        <div>
                            <h1 style={S.h1}>Video consultation</h1>
                            <p style={S.sub}>
                                <strong style={{ color: "#111827" }}>{otherName}</strong> · {otherSub} · {whenLabel}
                            </p>
                        </div>
                        <span style={{ ...S.status, color: status.color, background: status.bg }}>{status.text}</span>
                    </div>

                    <div className="vc-main">
                        {/* ============ video ============ */}
                        <section style={S.card} aria-label="Video call">
                            {finished && (
                                <div style={S.endedWrap}>
                                    <h2 style={S.h2}>{phase === "ended" ? "Consultation ended" : "This consultation has ended"}</h2>
                                    <p style={S.muted}>
                                        {isDoctor
                                            ? "You can now write the prescription for this appointment."
                                            : "Any prescription from the doctor will appear for this appointment."}
                                    </p>
                                    <div style={S.btnRow}>
                                        <Link to={`/prescriptions/${appt.appointment_id}`} className="vc-btn" style={S.primaryBtn}>
                                            {isDoctor ? "Open prescription" : "View prescription"}
                                        </Link>
                                        <Link to={backTo} className="vc-btn" style={S.secondaryBtn}>Back to appointments</Link>
                                    </div>
                                    {phase === "ended" && isOpen && (
                                        <button className="vc-btn" style={S.textBtn} onClick={() => setPhase("lobby")}>Rejoin the call</button>
                                    )}
                                </div>
                            )}

                            {inCall && (
                                <>
                                    <div style={S.callBar}>
                                        <span style={S.callTimer}>{phase === "live" ? formatClock(elapsed * 1000) : "Connecting..."}</span>
                                        <button className="vc-btn" style={S.leaveBtn} onClick={leaveCall}>Leave call</button>
                                    </div>
                                    <div className="vc-call" style={S.callBox}>
                                        <div ref={callBoxRef} style={{ width: "100%", height: "100%" }} />
                                        {phase === "joining" && (
                                            <div style={S.joining}>
                                                <div className="vc-spinner" style={S.spinner} />
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}

                            {!finished && !inCall && (
                                <>
                                    <div style={S.previewBox}>
                                        {mediaState === "ready" && camOn ? (
                                            <video ref={previewRef} autoPlay playsInline muted style={S.previewVideo} />
                                        ) : (
                                            <div style={S.previewOff}>
                                                <CamOffIcon />
                                                <p style={S.previewNote}>
                                                    {mediaState === "blocked"
                                                        ? "Camera or microphone is blocked. Allow access in your browser's address bar."
                                                        : mediaState === "idle"
                                                        ? "Starting camera..."
                                                        : "Camera is off"}
                                                </p>
                                                {mediaState === "blocked" && (
                                                    <button className="vc-btn" style={S.retryBtn} onClick={startPreview}>Try again</button>
                                                )}
                                            </div>
                                        )}
                                        <div style={S.dock}>
                                            <button className="vc-icon" style={{ ...S.iconBtn, ...(micOn ? {} : S.iconOff) }} onClick={toggleMic} aria-pressed={!micOn} aria-label={micOn ? "Mute microphone" : "Unmute microphone"} title={micOn ? "Mute microphone" : "Unmute microphone"}>
                                                {micOn ? <MicIcon /> : <MicOffIcon />}
                                            </button>
                                            <button className="vc-icon" style={{ ...S.iconBtn, ...(camOn ? {} : S.iconOff) }} onClick={toggleCam} aria-pressed={!camOn} aria-label={camOn ? "Turn camera off" : "Turn camera on"} title={camOn ? "Turn camera off" : "Turn camera on"}>
                                                {camOn ? <CamIcon /> : <CamOffIcon />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="vc-actionbar" style={S.actionBar}>
                                        <div style={{ minWidth: 0 }}>
                                            {isOpen ? (
                                                <>
                                                    <div style={S.actionTitle}>Ready to join?</div>
                                                    <div style={S.actionSub}>Check your camera and microphone above, then join.</div>
                                                </>
                                            ) : (
                                                <>
                                                    <div style={S.actionTitle}>The room opens in {formatClock(opensAt - now)}</div>
                                                    <div style={S.actionSub}>You can join 15 minutes before the start time.</div>
                                                </>
                                            )}
                                        </div>
                                        <div style={S.actionBtns}>
                                            <button
                                                className="vc-btn"
                                                style={{ ...S.primaryBtn, ...(isOpen ? {} : S.disabledBtn) }}
                                                onClick={joinCall}
                                                disabled={!isOpen}
                                            >
                                                <CamIcon size={18} /> Join call
                                            </button>
                                            {isOpen && info.url && (
                                                <a href={info.url} target="_blank" rel="noreferrer" className="vc-link" style={S.newTab}>
                                                    Open in a new tab
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                    {joinError && <p style={S.errorText}>{joinError}</p>}
                                </>
                            )}
                        </section>

                        {/* ============ right column ============ */}
                        <aside style={S.side} aria-label="Appointment and chat">
                            <div style={S.card}>
                                <h3 style={S.h3}>Appointment</h3>
                                <dl style={S.dl}>
                                    <Row label={isDoctor ? "Patient" : "Doctor"} value={otherName} />
                                    <Row label="Date" value={startsAt.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} />
                                    <Row label="Time" value={startsAt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} />
                                    <Row label="Type" value="Online video consultation" />
                                    {appt.reason && <Row label="Reason" value={appt.reason} />}
                                    {isDoctor && appt.patient_phone && <Row label="Phone" value={appt.patient_phone} />}
                                    {!isDoctor && appt.doctor_city && <Row label="City" value={appt.doctor_city} />}
                                    {appt.amount_paid != null && Number(appt.amount_paid) > 0 && (
                                        <Row label="Fee" value={`₹${appt.amount_paid} (${appt.payment_status === "refunded" ? "refunded" : "paid"})`} />
                                    )}
                                </dl>
                            </div>

                            <div className="vc-chatbox" style={{ ...S.card, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                                <div style={S.chatHead}>Chat with {otherName}</div>
                                <div style={{ flex: 1, minHeight: 0 }}>
                                    <ConsultChat otherUserId={info.other_user_id} otherName={otherName} myUserId={info.my_user_id} visible />
                                </div>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>
        </Layout>
    );
}

function Row({ label, value }) {
    return (
        <div style={S.row}>
            <dt style={S.dt}>{label}</dt>
            <dd style={S.dd}>{value}</dd>
        </div>
    );
}

/* ---------- styles: neutral, restrained ---------- */

const BORDER = "1px solid #E5E7EB";

const S = {
    page: { background: "#F9FAFB", minHeight: "700px", padding: "28px 24px 56px", minWidth: 0 },
    container: { maxWidth: "1180px", margin: "0 auto" },
    centerWrap: { maxWidth: "500px", margin: "0 auto", padding: "100px 20px", textAlign: "center", color: "#6B7280" },
    back: { display: "inline-block", color: "#2563EB", fontSize: 14, fontWeight: 500, textDecoration: "none", marginBottom: 12 },

    header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 20 },
    h1: { fontFamily: "'Poppins', sans-serif", fontSize: 24, fontWeight: 600, color: "#111827", margin: 0 },
    h2: { fontFamily: "'Poppins', sans-serif", fontSize: 20, fontWeight: 600, color: "#111827", margin: "0 0 8px" },
    h3: { fontSize: 15, fontWeight: 600, color: "#111827", margin: "0 0 12px" },
    sub: { margin: "6px 0 0", color: "#6B7280", fontSize: 14.5, lineHeight: 1.5 },
    muted: { color: "#6B7280", fontSize: 14.5, lineHeight: 1.6, margin: "0 0 20px", maxWidth: 440 },
    status: { fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 6, border: BORDER, fontVariantNumeric: "tabular-nums" },

    card: { background: "#fff", border: BORDER, borderRadius: 10, padding: 20 },
    messageCard: { textAlign: "center", padding: "48px 24px", display: "flex", flexDirection: "column", alignItems: "center" },
    endedWrap: { display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "48px 16px" },
    btnRow: { display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" },

    primaryBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#0B5FA5", color: "#fff", border: "none", padding: "11px 22px", borderRadius: 8, fontSize: 14.5, fontWeight: 600, cursor: "pointer", textDecoration: "none", fontFamily: "inherit" },
    secondaryBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", background: "#fff", color: "#374151", border: "1px solid #D1D5DB", padding: "10px 22px", borderRadius: 8, fontSize: 14.5, fontWeight: 600, textDecoration: "none" },
    disabledBtn: { background: "#E5E7EB", color: "#9CA3AF", cursor: "not-allowed" },
    textBtn: { background: "none", border: "none", color: "#2563EB", fontSize: 14, fontWeight: 600, cursor: "pointer", marginTop: 14 },
    newTab: { color: "#2563EB", fontSize: 13.5, fontWeight: 500, textDecoration: "none", textAlign: "center" },
    errorText: { margin: "12px 0 0", fontSize: 13.5, color: "#B91C1C", lineHeight: 1.5 },

    /* camera check */
    previewBox: { position: "relative", background: "#111827", borderRadius: 8, overflow: "hidden", aspectRatio: "16 / 9", minHeight: 220, width: "100%", boxSizing: "border-box" },
    previewVideo: { width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: "block" },
    previewOff: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#9CA3AF", padding: 20, textAlign: "center" },
    previewNote: { margin: "10px 0 0", fontSize: 14, color: "#D1D5DB", maxWidth: 320, lineHeight: 1.5 },
    retryBtn: { marginTop: 10, background: "#fff", color: "#111827", border: "none", padding: "7px 16px", borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: "pointer" },
    dock: { position: "absolute", left: 0, right: 0, bottom: 12, display: "flex", justifyContent: "center", gap: 10 },
    iconBtn: { width: 44, height: 44, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.35)", background: "rgba(17,24,39,0.65)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },
    iconOff: { background: "#DC2626", borderColor: "#DC2626" },

    actionBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginTop: 16 },
    actionTitle: { fontSize: 15.5, fontWeight: 600, color: "#111827" },
    actionSub: { fontSize: 13.5, color: "#6B7280", marginTop: 2 },
    actionBtns: { display: "flex", flexDirection: "column", alignItems: "stretch", gap: 8, minWidth: 170 },

    /* call */
    callBar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    callTimer: { fontVariantNumeric: "tabular-nums", fontSize: 14.5, fontWeight: 600, color: "#374151" },
    leaveBtn: { background: "#fff", color: "#B91C1C", border: "1px solid #FCA5A5", padding: "8px 18px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" },
    callBox: { position: "relative", background: "#111827", borderRadius: 8, overflow: "hidden" },
    joining: { position: "absolute", inset: 0, background: "#111827", display: "flex", alignItems: "center", justifyContent: "center" },
    spinner: { width: 32, height: 32, border: "3px solid #374151", borderTopColor: "#9CA3AF", borderRadius: "50%" },

    /* right column */
    side: { display: "flex", flexDirection: "column", gap: 20 },
    dl: { margin: 0 },
    row: { display: "flex", gap: 12, padding: "9px 0", borderTop: "1px solid #F3F4F6" },
    dt: { width: 70, flexShrink: 0, margin: 0, fontSize: 13, color: "#6B7280" },
    dd: { margin: 0, fontSize: 14, color: "#111827", lineHeight: 1.45, minWidth: 0, overflowWrap: "anywhere" },
    chatHead: { padding: "13px 16px", fontSize: 14.5, fontWeight: 600, color: "#111827", borderBottom: BORDER, background: "#fff" },
};

export default VideoConsultation;
