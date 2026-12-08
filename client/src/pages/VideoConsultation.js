// src/pages/VideoConsultation.js
//
// Video consultation page (/video/:appointmentId). One fixed-height workspace:
//   left  : camera check -> the call -> ended screen, all in the same stage
//   right : chat with the other person (scrolls inside its own box)
// The server decides who may enter and when (appointmentController, videoSignaling).
// The call runs directly between the two browsers (see Video/useVideoCall).
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import DoctorLayout from "../components/DoctorLayout";
import ConsultChat from "../components/Video/ConsultChat";
import useVideoCall from "../components/Video/useVideoCall";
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

    const [phase, setPhase] = useState("lobby"); // lobby | live | ended
    const [micOn, setMicOn] = useState(true);
    const [camOn, setCamOn] = useState(true);
    const [mediaState, setMediaState] = useState("idle"); // idle | ready | blocked
    const [joinError, setJoinError] = useState("");
    const [elapsed, setElapsed] = useState(0);

    const previewRef = useRef(null); // camera check before joining
    const selfRef = useRef(null); // your own small view during the call
    const remoteRef = useRef(null); // the other person
    const streamRef = useRef(null);
    const liveSinceRef = useRef(null);

    const call = useVideoCall(appointmentId);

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

    // When the countdown reaches zero, ask the server again so it opens the room.
    useEffect(() => {
        if (info && info.state === "upcoming" && now >= opensAt) fetchInfo();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick]);

    // Call timer: starts when the two people are connected.
    useEffect(() => {
        if (phase === "live" && call.status === "connected" && !liveSinceRef.current) liveSinceRef.current = Date.now();
        if (phase === "live" && liveSinceRef.current) {
            setElapsed(Math.floor((Date.now() - liveSinceRef.current) / 1000));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick, call.status, phase]);

    /* ---- camera / mic ---- */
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
            if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = stream;
            setMediaState("ready");
        } catch (e) {
            setMediaState("blocked");
        }
    }, []);

    const hasInfo = Boolean(info);
    const roomEnded = Boolean(info && info.state === "ended");
    useEffect(() => {
        if (!hasInfo || roomEnded || phase !== "lobby") return;
        if (!streamRef.current) startPreview();
    }, [hasInfo, roomEnded, phase, startPreview]);

    // Leaving the page frees the camera.
    useEffect(() => () => stopPreview(), [stopPreview]);

    // Attach the streams whenever a <video> element is (re)created.
    useEffect(() => {
        const attach = (el, stream) => {
            if (el && stream && el.srcObject !== stream) {
                el.srcObject = stream;
                const p = el.play && el.play();
                if (p && p.catch) p.catch(() => { /* autoplay is allowed after the Join click */ });
            }
        };
        attach(previewRef.current, streamRef.current);
        attach(selfRef.current, streamRef.current);
        attach(remoteRef.current, call.remoteStream);
    });

    const toggleMic = () => {
        const next = !micOn;
        setMicOn(next);
        if (streamRef.current) streamRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
        call.sendState({ mic: next, cam: camOn });
    };
    const toggleCam = () => {
        const next = !camOn;
        setCamOn(next);
        if (streamRef.current) streamRef.current.getVideoTracks().forEach((t) => (t.enabled = next));
        call.sendState({ mic: micOn, cam: next });
    };

    /* ---- join / leave ---- */
    const joinCall = () => {
        setJoinError("");
        if (!streamRef.current) {
            setJoinError("Allow your camera and microphone first.");
            return;
        }
        liveSinceRef.current = null;
        setElapsed(0);
        setPhase("live");
        call.join(streamRef.current, { cam: camOn, mic: micOn });
    };

    // The server refused (room closed, wrong person, opened in another tab...): go back to the camera check.
    useEffect(() => {
        if (phase === "live" && call.status === "error") {
            setJoinError(call.error || "Could not join the call.");
            setPhase("lobby");
            fetchInfo();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [call.status, phase]);

    const leaveCall = () => {
        call.leave();
        stopPreview();
        setMediaState("idle");
        setMicOn(true);
        setCamOn(true);
        liveSinceRef.current = null;
        fetchInfo();
        setPhase("ended");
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
    const inCall = phase === "live";
    const finished = Boolean(info && (info.state === "ended" || phase === "ended")) && !inCall;
    const backTo = isDoctor ? "/doctor-appointments" : "/my-appointments";

    /* ---------- render ---------- */

    const css = `
        .vc-main { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; height: clamp(500px, calc(100vh - 300px), 700px); }
        .vc-left { display: flex; flex-direction: column; gap: 12px; min-height: 0; min-width: 0; }
        .vc-stage { flex: 1; min-height: 0; position: relative; }
        .vc-btn:hover:not(:disabled) { filter: brightness(0.95); }
        .vc-btn:focus-visible, .vc-icon:focus-visible, .vc-link:focus-visible { outline: 2px solid #2563EB; outline-offset: 2px; }
        @keyframes vc-spin { to { transform: rotate(360deg); } }
        .vc-spinner { animation: vc-spin .9s linear infinite; }
        @media (max-width: 1000px) {
            .vc-main { grid-template-columns: minmax(0, 1fr); height: auto; }
            .vc-stage { flex: none; height: 400px; }
            .vc-chat { height: 440px; }
        }
        @media (max-width: 520px) { .vc-stage { height: 340px; } .vc-actionbar { flex-direction: column; align-items: stretch !important; } }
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
                        <div style={{ ...S.panel, ...S.messageCard }}>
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

    const details = [];
    if (appt.reason) details.push(["Reason", appt.reason]);
    if (isDoctor && appt.patient_phone) details.push(["Phone", appt.patient_phone]);
    if (!isDoctor && appt.doctor_city) details.push(["City", appt.doctor_city]);
    if (appt.amount_paid != null && Number(appt.amount_paid) > 0) {
        details.push(["Fee", `₹${appt.amount_paid} (${appt.payment_status === "refunded" ? "refunded" : "paid"})`]);
    }

    // What to tell the person while the call is not yet running.
    const callLabel = {
        joining: "Connecting...",
        waiting: `Waiting for ${otherName} to join`,
        connecting: `Connecting to ${otherName}...`,
        failed: "Connection problem",
    }[call.status] || "Connecting...";

    let callOverlay = null;
    if (inCall && call.status !== "connected") {
        callOverlay = (
            <div style={S.overlay}>
                {call.status === "failed" ? (
                    <>
                        <p style={S.overlayTitle}>The connection was lost</p>
                        <p style={S.overlayText}>Check your internet connection, then try again.</p>
                        <button className="vc-btn" style={S.retryBtn} onClick={call.retry}>Try again</button>
                    </>
                ) : (
                    <>
                        <div className="vc-spinner" style={S.spinner} />
                        <p style={S.overlayTitle}>{callLabel}</p>
                        {call.status === "waiting" && <p style={S.overlayText}>The call starts as soon as they arrive.</p>}
                    </>
                )}
            </div>
        );
    } else if (inCall && !call.peerCam) {
        callOverlay = (
            <div style={S.overlay}>
                <div style={S.bigAvatar}>{(otherName.replace(/^Dr\.\s*/, "")[0] || "?").toUpperCase()}</div>
                <p style={S.overlayText}>{otherName}'s camera is off</p>
            </div>
        );
    }

    return (
        <Layout active="appointments">
            <style>{css}</style>
            <div style={S.page}>
                <div style={S.container}>
                    <div style={S.header}>
                        <div style={{ minWidth: 0 }}>
                            <Link to={backTo} className="vc-link" style={S.back}>← Appointments</Link>
                            <h1 style={S.h1}>Video consultation</h1>
                            <p style={S.sub}>
                                <strong style={{ color: "#111827" }}>{otherName}</strong> · {otherSub} · {whenLabel}
                            </p>
                            {details.length > 0 && (
                                <p style={S.details}>
                                    {details.map(([k, v], i) => (
                                        <span key={k}>
                                            {i > 0 && <span style={S.dot}> · </span>}
                                            <span style={S.detailKey}>{k}:</span> {v}
                                        </span>
                                    ))}
                                </p>
                            )}
                        </div>
                        <span style={{ ...S.status, color: status.color, background: status.bg }}>{status.text}</span>
                    </div>

                    <div className="vc-main">
                        {/* ============ call ============ */}
                        <section className="vc-left" aria-label="Video call">
                            {finished && (
                                <div className="vc-stage" style={{ ...S.panel, ...S.endedStage }}>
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
                                    <div className="vc-stage" style={S.stage}>
                                        <video
                                            ref={remoteRef}
                                            autoPlay
                                            playsInline
                                            style={{ ...S.remoteVideo, visibility: call.remoteStream && call.peerCam ? "visible" : "hidden" }}
                                        />

                                        {callOverlay}

                                        <div style={S.selfView}>
                                            {camOn ? (
                                                <video ref={selfRef} autoPlay playsInline muted style={S.selfVideo} />
                                            ) : (
                                                <div style={S.selfOff}><CamOffIcon /></div>
                                            )}
                                        </div>

                                        <div style={S.dock}>
                                            <button className="vc-icon" style={{ ...S.iconBtn, ...(micOn ? {} : S.iconOff) }} onClick={toggleMic} aria-pressed={!micOn} aria-label={micOn ? "Mute microphone" : "Unmute microphone"} title={micOn ? "Mute microphone" : "Unmute microphone"}>
                                                {micOn ? <MicIcon /> : <MicOffIcon />}
                                            </button>
                                            <button className="vc-icon" style={{ ...S.iconBtn, ...(camOn ? {} : S.iconOff) }} onClick={toggleCam} aria-pressed={!camOn} aria-label={camOn ? "Turn camera off" : "Turn camera on"} title={camOn ? "Turn camera off" : "Turn camera on"}>
                                                {camOn ? <CamIcon /> : <CamOffIcon />}
                                            </button>
                                        </div>
                                    </div>
                                    <div style={{ ...S.panel, ...S.callBar }}>
                                        <span style={S.callTimer}>
                                            {call.status === "connected" ? formatClock(elapsed * 1000) : callLabel}
                                            {call.status === "connected" && !call.peerMic && (
                                                <span style={S.slowNote}> · {otherName} is muted</span>
                                            )}
                                        </span>
                                        <button className="vc-btn" style={S.leaveBtn} onClick={leaveCall}>Leave call</button>
                                    </div>
                                </>
                            )}

                            {!finished && !inCall && (
                                <>
                                    <div className="vc-stage" style={S.stage}>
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

                                    <div className="vc-actionbar" style={{ ...S.panel, ...S.actionBar }}>
                                        <div style={{ minWidth: 0 }}>
                                            {isOpen ? (
                                                <>
                                                    <div style={S.actionTitle}>Ready to join?</div>
                                                    <div style={S.actionSub}>Check your camera and microphone, then join.</div>
                                                </>
                                            ) : (
                                                <>
                                                    <div style={S.actionTitle}>The room opens in {formatClock(opensAt - now)}</div>
                                                    <div style={S.actionSub}>{`You can join ${info.opens_before_min || 1} minute${(info.opens_before_min || 1) === 1 ? "" : "s"} before the start time.`}</div>
                                                </>
                                            )}
                                            {joinError && <div style={S.errorText}>{joinError}</div>}
                                        </div>
                                        <div style={S.actionBtns}>
                                            <button
                                                className="vc-btn"
                                                style={{ ...S.primaryBtn, ...(isOpen && mediaState === "ready" ? {} : S.disabledBtn) }}
                                                onClick={joinCall}
                                                disabled={!isOpen || mediaState !== "ready"}
                                            >
                                                <CamIcon size={18} /> Join call
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </section>

                        {/* ============ chat ============ */}
                        <aside className="vc-chat" style={S.chatCard} aria-label="Chat">
                            <div style={S.chatHead}>
                                <div style={S.avatar} aria-hidden="true">{(otherName.replace(/^Dr\.\s*/, "")[0] || "?").toUpperCase()}</div>
                                <div style={{ minWidth: 0 }}>
                                    <div style={S.chatName}>{otherName}</div>
                                    <div style={S.chatRole}>{otherSub}</div>
                                </div>
                            </div>
                            <div style={S.chatBody}>
                                <div style={S.fill}>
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

/* ---------- styles: neutral, restrained ---------- */

const BORDER = "1px solid #E5E7EB";

const S = {
    page: { background: "#F9FAFB", minHeight: "700px", padding: "24px 24px 48px", minWidth: 0 },
    container: { maxWidth: "1240px", margin: "0 auto" },
    centerWrap: { maxWidth: "500px", margin: "0 auto", padding: "100px 20px", textAlign: "center", color: "#6B7280" },
    back: { display: "inline-block", color: "#2563EB", fontSize: 13.5, fontWeight: 500, textDecoration: "none", marginBottom: 8 },
    fill: { position: "absolute", inset: 0 },

    header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 16 },
    h1: { fontFamily: "'Poppins', sans-serif", fontSize: 22, fontWeight: 600, color: "#111827", margin: 0 },
    h2: { fontFamily: "'Poppins', sans-serif", fontSize: 20, fontWeight: 600, color: "#111827", margin: "0 0 8px" },
    sub: { margin: "4px 0 0", color: "#6B7280", fontSize: 14.5, lineHeight: 1.5 },
    details: { margin: "4px 0 0", color: "#6B7280", fontSize: 13.5, lineHeight: 1.6 },
    detailKey: { color: "#9CA3AF" },
    dot: { color: "#D1D5DB" },
    muted: { color: "#6B7280", fontSize: 14.5, lineHeight: 1.6, margin: "0 0 20px", maxWidth: 440 },
    status: { fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 6, border: BORDER, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },

    panel: { background: "#fff", border: BORDER, borderRadius: 12, padding: 16 },
    messageCard: { textAlign: "center", padding: "48px 24px", display: "flex", flexDirection: "column", alignItems: "center" },
    btnRow: { display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" },

    primaryBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#0B5FA5", color: "#fff", border: "none", padding: "11px 22px", borderRadius: 8, fontSize: 14.5, fontWeight: 600, cursor: "pointer", textDecoration: "none", fontFamily: "inherit" },
    secondaryBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", background: "#fff", color: "#374151", border: "1px solid #D1D5DB", padding: "10px 22px", borderRadius: 8, fontSize: 14.5, fontWeight: 600, textDecoration: "none" },
    disabledBtn: { background: "#E5E7EB", color: "#9CA3AF", cursor: "not-allowed" },
    textBtn: { background: "none", border: "none", color: "#2563EB", fontSize: 14, fontWeight: 600, cursor: "pointer", marginTop: 14 },
    errorText: { margin: "8px 0 0", fontSize: 13.5, color: "#B91C1C", lineHeight: 1.5 },

    /* stage: camera check and the call share it */
    stage: { background: "#111827", borderRadius: 12, overflow: "hidden", position: "relative" },
    endedStage: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 },
    previewVideo: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: "block" },
    previewOff: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#9CA3AF", padding: 20, textAlign: "center" },
    previewNote: { margin: "10px 0 0", fontSize: 14, color: "#D1D5DB", maxWidth: 320, lineHeight: 1.5 },
    retryBtn: { marginTop: 10, background: "#fff", color: "#111827", border: "none", padding: "7px 16px", borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: "pointer" },
    dock: { position: "absolute", left: 0, right: 0, bottom: 16, display: "flex", justifyContent: "center", gap: 12 },
    iconBtn: { width: 46, height: 46, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.35)", background: "rgba(17,24,39,0.65)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },
    iconOff: { background: "#DC2626", border: "1px solid #DC2626" },
    remoteVideo: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", background: "#111827" },
    overlay: { position: "absolute", inset: 0, background: "#111827", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 },
    overlayTitle: { margin: "16px 0 4px", color: "#F9FAFB", fontSize: 17, fontWeight: 600 },
    overlayText: { margin: "6px 0 0", color: "#9CA3AF", fontSize: 14, lineHeight: 1.5, maxWidth: 340 },
    bigAvatar: { width: 96, height: 96, borderRadius: "50%", background: "#1F2937", color: "#E5E7EB", fontSize: 40, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" },
    selfView: { position: "absolute", right: 16, bottom: 16, width: 168, height: 112, borderRadius: 10, overflow: "hidden", border: "2px solid rgba(255,255,255,0.7)", background: "#1F2937", boxShadow: "0 2px 10px rgba(0,0,0,0.4)" },
    selfVideo: { width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: "block" },
    selfOff: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#9CA3AF" },
    spinner: { width: 32, height: 32, border: "3px solid #374151", borderTopColor: "#9CA3AF", borderRadius: "50%" },

    actionBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" },
    actionTitle: { fontSize: 15, fontWeight: 600, color: "#111827" },
    actionSub: { fontSize: 13.5, color: "#6B7280", marginTop: 2 },
    actionBtns: { display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, minWidth: 170 },

    callBar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px" },
    callTimer: { fontVariantNumeric: "tabular-nums", fontSize: 14.5, fontWeight: 600, color: "#374151" },
    slowNote: { fontWeight: 400, color: "#6B7280", fontSize: 13.5 },
    leaveBtn: { background: "#fff", color: "#B91C1C", border: "1px solid #FCA5A5", padding: "8px 18px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" },

    /* chat */
    chatCard: { background: "#fff", border: BORDER, borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 },
    chatHead: { display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: BORDER, background: "#fff", flexShrink: 0 },
    avatar: { width: 34, height: 34, borderRadius: "50%", background: "#E0EDFA", color: "#0B5FA5", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, flexShrink: 0 },
    chatName: { fontSize: 14.5, fontWeight: 600, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
    chatRole: { fontSize: 12.5, color: "#6B7280" },
    chatBody: { flex: 1, minHeight: 0, position: "relative" },
};

export default VideoConsultation;