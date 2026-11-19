// src/pages/BookAppointment.js
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { API_BASE } from "../config";

function loadRazorpayScript() {
    return new Promise((resolve) => {
        if (window.Razorpay) {
            resolve(true);
            return;
        }
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

const pad2 = (n) => String(n).padStart(2, "0");
// Local calendar date — toISOString() is UTC and gives yesterday's date for
// the first 5.5 hours of every day in India.
const localDateStr = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function todayStr() {
    return localDateStr(new Date());
}

function BookAppointment() {
    const { doctorId } = useParams();

    const [doctor, setDoctor] = useState(null);
    const [doctorLoading, setDoctorLoading] = useState(true);
    const [doctorError, setDoctorError] = useState("");

    const [date, setDate] = useState(todayStr());
    const [availableDays, setAvailableDays] = useState(null); // null = still loading
    const [slots, setSlots] = useState([]);
    const [slotsLoading, setSlotsLoading] = useState(true);
    const [selectedSlot, setSelectedSlot] = useState("");

    const [reason, setReason] = useState("");
    const [mode, setMode] = useState("in_person"); // "in_person" or "online"
    const [booking, setBooking] = useState(false);
    const [error, setError] = useState("");
    const [confirmed, setConfirmed] = useState(null);

    // Load the doctor's public details once.
    useEffect(() => {
        async function fetchDoctor() {
            try {
                const res = await fetch(`${API_BASE}/doctors/${doctorId}`);
                const data = await res.json();
                if (res.ok) {
                    setDoctor(data.doctor);
                } else {
                    setDoctorError(data.message || "Could not load this doctor.");
                }
            } catch (err) {
                setDoctorError("Could not connect to server.");
            } finally {
                setDoctorLoading(false);
            }
        }
        fetchDoctor();
    }, [doctorId]);

    // NEW — fetch which days of the week this doctor has ANY hours on at
    // all (independent of the currently-selected date), so date chips for
    // days with nothing configured can be greyed out up front instead of
    // the patient discovering that by clicking through each one.
    useEffect(() => {
        async function fetchAvailableDays() {
            try {
                const res = await fetch(`${API_BASE}/availability/${doctorId}/days`);
                const data = await res.json();
                const days = res.ok ? (data.days || []) : [];
                setAvailableDays(days);

                // If today's day-of-week has nothing configured, jump the
                // default selection to the first upcoming date that does,
                // instead of landing on a date guaranteed to show "no slots."
                const todayDayOfWeek = new Date().getDay();
                if (days.length > 0 && !days.includes(todayDayOfWeek)) {
                    for (let i = 1; i < 14; i++) {
                        const d = new Date();
                        d.setDate(d.getDate() + i);
                        if (days.includes(d.getDay())) {
                            setDate(localDateStr(d));
                            break;
                        }
                    }
                }
            } catch (err) {
                setAvailableDays([]);
            }
        }
        fetchAvailableDays();
    }, [doctorId]);

    // Re-fetch bookable slots every time the selected date changes.
    useEffect(() => {
        async function fetchSlots() {
            setSlotsLoading(true);
            setSelectedSlot("");
            try {
                const res = await fetch(
                    `${API_BASE}/availability/${doctorId}/slots?date=${date}`
                );
                const data = await res.json();
                if (res.ok) {
                    setSlots(data.slots || []);
                } else {
                    setSlots([]);
                }
            } catch (err) {
                setSlots([]);
            } finally {
                setSlotsLoading(false);
            }
        }
        if (date) fetchSlots();
    }, [doctorId, date]);

    const handleBook = async () => {
        if (!selectedSlot) return;
        setError("");
        setBooking(true);

        const scheduled_at = `${date}T${selectedSlot.slice(0, 5)}`;
        const token = localStorage.getItem("token");

        try {
            const res = await fetch(`${API_BASE}/appointments/create-payment-order`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ doctor_id: doctorId, scheduled_at, reason, consultation_mode: mode }),
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data.message || "Could not book this appointment.");
                setBooking(false);
                // The slot might have just been taken by someone else —
                // refresh the list so the picker reflects reality.
                setSlots((prev) => prev.filter((s) => s !== selectedSlot));
                setSelectedSlot("");
                return;
            }

            // Doctor has no fee — booked immediately, no payment step.
            if (data.booked) {
                setConfirmed({ message: data.message, appointment: data.appointment });
                setBooking(false);
                return;
            }

            // Doctor charges a fee — open Razorpay checkout.
            const scriptLoaded = await loadRazorpayScript();
            if (!scriptLoaded) {
                setError("Could not load payment gateway. Check your internet connection.");
                setBooking(false);
                return;
            }

            const razorpayOptions = {
                key: data.key_id,
                amount: data.amount,
                currency: data.currency,
                name: "ApolloCare",
                description: `Consultation with Dr. ${doctor?.name || ""}`,
                order_id: data.razorpay_order_id,
                theme: { color: "#0B5FA5" },
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(`${API_BASE}/appointments/verify-payment`, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                            }),
                        });
                        const verifyData = await verifyRes.json();

                        if (!verifyRes.ok) {
                            setError(verifyData.message || "Payment succeeded but booking could not be confirmed. Contact support.");
                            setBooking(false);
                            return;
                        }

                        setConfirmed({ message: verifyData.message, appointment: verifyData.appointment });
                    } catch (err) {
                        setError("Payment succeeded but we could not confirm your booking. Contact support.");
                    } finally {
                        setBooking(false);
                    }
                },
                modal: {
                    ondismiss: function () {
                        setBooking(false);
                    },
                },
            };

            const razorpayInstance = new window.Razorpay(razorpayOptions);
            razorpayInstance.open();
        } catch (err) {
            setError("Could not connect to server.");
            setBooking(false);
        }
    };

    if (doctorLoading) {
        return <div style={styles.centerWrap}>Loading doctor details...</div>;
    }

    if (doctorError || !doctor) {
        return (
            <div style={styles.centerWrap}>
                <p style={{ color: "#DC2626" }}>{doctorError || "Doctor not found."}</p>
                <Link to="/doctors/search" style={styles.backLink}>← Back to Find Doctors</Link>
            </div>
        );
    }

    if (confirmed) {
        return (
            <div style={styles.centerWrap}>
                <h2 style={styles.confirmHeading}>
                    {confirmed.appointment?.status === "pending" ? "Appointment Requested" : "Appointment Booked"}
                </h2>
                <p style={{ color: "#6B7280", marginBottom: "20px" }}>{confirmed.message}</p>
                <Link to="/my-appointments" style={styles.primaryBtn}>View My Appointments</Link>
            </div>
        );
    }

    // Next 14 days as date options — keeps the picker simple without a full calendar widget.
    const dateOptions = Array.from({ length: 14 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return localDateStr(d);
    });

    return (
        <div style={styles.page}>
            <div style={styles.container}>
                <Link to="/doctors/search" style={styles.backLink}>← Back to Find Doctors</Link>

                <div style={styles.doctorCard}>
                    <h2 style={styles.doctorName}>Dr. {doctor.name}</h2>
                    <p style={styles.doctorMeta}>{doctor.specialty} · {doctor.city}</p>
                    {doctor.consultation_fee != null ? (
                        <p style={styles.fee}>₹{doctor.consultation_fee} consultation fee</p>
                    ) : (
                        <p style={styles.feeFree}>No consultation fee — free booking</p>
                    )}
                </div>

                {error && <p style={{ color: "#DC2626" }}>{error}</p>}

                <h3 style={styles.sectionTitle}>1. Pick a date</h3>
                <div style={styles.dateRow}>
                    {dateOptions.map((d) => {
                        const dObj = new Date(`${d}T00:00:00`);
                        const isSelected = d === date;
                        // While availableDays is still loading (null), don't
                        // disable anything yet — avoids a flash of every chip
                        // greying out then un-greying a moment later.
                        const isAvailable = availableDays === null || availableDays.includes(dObj.getDay());
                        return (
                            <button
                                key={d}
                                onClick={() => isAvailable && setDate(d)}
                                disabled={!isAvailable}
                                title={isAvailable ? undefined : "Doctor has no hours set on this day"}
                                style={{
                                    ...styles.dateChip,
                                    ...(isSelected ? styles.dateChipActive : {}),
                                    ...(!isAvailable ? styles.dateChipDisabled : {}),
                                }}
                            >
                                <span style={styles.dateChipDay}>
                                    {dObj.toLocaleDateString(undefined, { weekday: "short" })}
                                </span>
                                <span style={styles.dateChipNum}>{dObj.getDate()}</span>
                            </button>
                        );
                    })}
                </div>

                {availableDays !== null && availableDays.length === 0 && (
                    <p style={{ color: "#DC2626", fontSize: "13.5px", marginTop: "8px" }}>
                        This doctor hasn't set any availability yet. Please check back later.
                    </p>
                )}

                <h3 style={styles.sectionTitle}>2. Pick a time</h3>
                {slotsLoading ? (
                    <p style={{ color: "#6B7280", fontSize: "13.5px" }}>Loading available slots...</p>
                ) : slots.length === 0 ? (
                    <p style={{ color: "#6B7280", fontSize: "13.5px" }}>
                        No available slots on this date. Try a different day.
                    </p>
                ) : (
                    <div style={styles.slotGrid}>
                        {slots.map((s) => {
                            const isSelected = s === selectedSlot;
                            return (
                                <button
                                    key={s}
                                    onClick={() => setSelectedSlot(s)}
                                    style={{
                                        ...styles.slotBtn,
                                        ...(isSelected ? styles.slotBtnActive : {}),
                                    }}
                                >
                                    {s.slice(0, 5)}
                                </button>
                            );
                        })}
                    </div>
                )}

                <h3 style={styles.sectionTitle}>3. Type of visit</h3>
                <div style={styles.modeRow}>
                    {[
                        ["in_person", "In-clinic visit", "Visit the doctor in person."],
                        ["online", "Online consultation", "Talk with the doctor through Messages at your appointment time."],
                    ].map(([value, title, text]) => (
                        <button
                            type="button"
                            key={value}
                            aria-pressed={mode === value}
                            onClick={() => setMode(value)}
                            style={{ ...styles.modeCard, ...(mode === value ? styles.modeCardOn : {}) }}
                        >
                            <strong style={styles.modeTitle}>{title}</strong>
                            <span style={styles.modeText}>{text}</span>
                        </button>
                    ))}
                </div>

                <h3 style={styles.sectionTitle}>4. Reason for visit (optional)</h3>
                <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe what you'd like to discuss..."
                    rows={3}
                    style={styles.textarea}
                />

                <button
                    onClick={handleBook}
                    disabled={!selectedSlot || booking}
                    style={{
                        ...styles.bookBtn,
                        ...((!selectedSlot || booking) ? styles.bookBtnDisabled : {}),
                    }}
                >
                    {booking
                        ? "Processing..."
                        : doctor.consultation_fee != null
                            ? `Pay ₹${doctor.consultation_fee} & Book`
                            : "Book Appointment"}
                </button>
            </div>
        </div>
    );
}

const styles = {
    modeRow: { display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "10px" },
    modeCard: {
        flex: "1 1 220px",
        textAlign: "left",
        background: "#fff",
        border: "1.5px solid #E2E8F0",
        borderRadius: "12px",
        padding: "14px 16px",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        fontFamily: "inherit",
    },
    modeCardOn: { borderColor: "#0B5FA5", background: "#EAF2FB" },
    modeTitle: { fontSize: "14.5px", color: "#1F2937" },
    modeText: { fontSize: "12.5px", color: "#6B7280", lineHeight: "1.5" },
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "640px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    confirmHeading: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "22px",
        color: "#1E7E42",
        marginBottom: "8px",
    },
    backLink: {
        display: "inline-block",
        color: "#0B5FA5",
        fontSize: "14px",
        fontWeight: 600,
        textDecoration: "none",
        marginBottom: "20px",
    },
    doctorCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        marginBottom: "24px",
    },
    doctorName: { margin: "0 0 4px", fontFamily: "'Poppins', sans-serif", fontSize: "19px", color: "#1F2937" },
    doctorMeta: { margin: "0 0 8px", color: "#4ca0ab", fontWeight: 600, fontSize: "13.5px" },
    fee: { margin: 0, color: "#1F2937", fontWeight: 700, fontSize: "14px" },
    feeFree: { margin: 0, color: "#1E7E42", fontWeight: 700, fontSize: "14px" },
    sectionTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "15px",
        color: "#1F2937",
        margin: "20px 0 10px",
    },
    dateRow: {
        display: "flex",
        gap: "8px",
        overflowX: "auto",
        paddingBottom: "6px",
    },
    dateChip: {
        flexShrink: 0,
        width: "52px",
        padding: "10px 0",
        borderRadius: "10px",
        border: "1px solid #E2E8F0",
        background: "#fff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "2px",
        cursor: "pointer",
    },
    dateChipActive: {
        background: "#0B5FA5",
        borderColor: "#0B5FA5",
        color: "#fff",
    },
    dateChipDisabled: {
        opacity: 0.35,
        cursor: "not-allowed",
        background: "#F3F4F6",
    },
    dateChipDay: { fontSize: "11px", fontWeight: 600, textTransform: "uppercase" },
    dateChipNum: { fontSize: "15px", fontWeight: 700 },
    slotGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))",
        gap: "8px",
    },
    slotBtn: {
        padding: "9px 0",
        borderRadius: "8px",
        border: "1px solid #E2E8F0",
        background: "#fff",
        fontSize: "13.5px",
        fontWeight: 600,
        cursor: "pointer",
        color: "#1F2937",
    },
    slotBtnActive: {
        background: "#0B5FA5",
        borderColor: "#0B5FA5",
        color: "#fff",
    },
    textarea: {
        width: "100%",
        padding: "10px 12px",
        borderRadius: "8px",
        border: "1px solid #E2E8F0",
        fontSize: "13.5px",
        fontFamily: "inherit",
        boxSizing: "border-box",
        resize: "vertical",
    },
    bookBtn: {
        width: "100%",
        marginTop: "22px",
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "14px",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "15px",
        cursor: "pointer",
    },
    bookBtnDisabled: {
        background: "#9CA3AF",
        cursor: "not-allowed",
    },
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
};

export default BookAppointment;