// src/pages/DoctorAvailability.js
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import DoctorLayout from "../components/DoctorLayout";
import { API_BASE } from "../config";
import { isOnline, modeLabel, joinVideoCall } from "../utils/consultation";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DURATION_OPTIONS = [15, 20, 30, 45, 60];

// How tall one minute is on the calendar (one hour = 60px). Kept small so the page stays short.
const PX_PER_MIN = 1.0;

const pad = (n) => String(n).padStart(2, "0");

// "10:30:00" -> 630 (minutes since midnight)
function toMinutes(t) {
    const [h, m] = String(t).split(":").map(Number);
    return h * 60 + (m || 0);
}

// 630 -> "10:30 AM"
function formatTime(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
}

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// The Sunday of the week that contains `date`, at midnight.
function startOfWeek(date) {
    const d = startOfDay(date);
    d.setDate(d.getDate() - d.getDay());
    return d;
}

function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
}

function sameDay(a, b) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

// Free slot start times (minutes) for one date: every slot inside the
// doctor's hours, minus booked ones, minus anything already in the past.
function freeSlotsFor(date, windows, appts, now) {
    const taken = new Set(appts.filter((a) => sameDay(a.when, date)).map((a) => a.startMin));
    const out = [];
    windows
        .filter((w) => w.day_of_week === date.getDay())
        .forEach((w) => {
            const end = toMinutes(w.end_time);
            for (let cur = toMinutes(w.start_time); cur + w.slot_duration_minutes <= end; cur += w.slot_duration_minutes) {
                const slotTime = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(cur / 60), cur % 60);
                if (!taken.has(cur) && slotTime > now) out.push(cur);
            }
        });
    return [...new Set(out)].sort((a, b) => a - b);
}

// Colours by appointment status. Used on the calendar and in the lists.
const STATUS = {
    pending: { label: "Pending", block: "#FEF3C7", edge: "#F59E0B", text: "#92400E", solid: "#D97706" },
    confirmed: { label: "Confirmed", block: "#DBEAFE", edge: "#0B5FA5", text: "#075985", solid: "#0B5FA5" },
    completed: { label: "Completed", block: "#E5E7EB", edge: "#6B7280", text: "#374151", solid: "#6B7280" },
};

function DoctorAvailability() {
    const [windows, setWindows] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
    const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
    const [hoursOpen, setHoursOpen] = useState(false);

    // Live clock: ticks every minute so the "now" line, today's free slots
    // and past/future status don't go stale on a page left open all day.
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60 * 1000);
        return () => clearInterval(id);
    }, []);

    // Confirm / decline / complete from this page.
    const [actingId, setActingId] = useState(null);
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState("");

    const [form, setForm] = useState({
        days: ["1"],
        start_time: "10:00",
        end_time: "14:00",
        slot_duration_minutes: "30",
    });

    const token = () => localStorage.getItem("token");

    const fetchAvailability = async () => {
        try {
            const res = await fetch(`${API_BASE}/availability/my`, {
                headers: { Authorization: `Bearer ${token()}` },
            });
            const data = await res.json();
            if (res.ok) {
                setWindows(data.availability);
            } else {
                setError(data.message || "Could not load your availability.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    // The calendar also needs the doctor's appointments, so booked times
    // can be drawn on top of the free hours.
    const fetchAppointments = async () => {
        try {
            const res = await fetch(`${API_BASE}/appointments/doctor`, {
                headers: { Authorization: `Bearer ${token()}` },
            });
            const data = await res.json();
            if (res.ok) setAppointments(data.appointments || []);
        } catch (err) {
            // Bookings just won't show on the calendar.
        }
    };

    useEffect(() => {
        fetchAvailability();
        fetchAppointments();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---- Add hours (one or several days at once) ----
    const toggleDay = (day) => {
        const has = form.days.includes(day);
        setForm({ ...form, days: has ? form.days.filter((d) => d !== day) : [...form.days, day] });
    };

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (saving) return; // guard against double-submit
        setError("");
        if (form.days.length === 0) {
            setError("Choose at least one day.");
            return;
        }
        setSaving(true);
        const problems = [];
        for (const day of form.days) {
            try {
                const res = await fetch(`${API_BASE}/availability`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token()}`,
                    },
                    body: JSON.stringify({
                        day_of_week: Number(day),
                        start_time: form.start_time,
                        end_time: form.end_time,
                        slot_duration_minutes: Number(form.slot_duration_minutes),
                    }),
                });
                const data = await res.json();
                if (!res.ok) problems.push(`${DAY_NAMES[Number(day)]}: ${data.message || "could not add"}`);
            } catch (err) {
                problems.push(`${DAY_NAMES[Number(day)]}: could not connect to server`);
            }
        }
        if (problems.length > 0) setError(problems.join(" · "));
        await fetchAvailability();
        setSaving(false);
    };

    const handleDelete = async (availabilityId) => {
        setDeletingId(availabilityId);
        try {
            const res = await fetch(`${API_BASE}/availability/${availabilityId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token()}` },
            });
            if (res.ok) {
                await fetchAvailability();
            }
        } catch (err) {
            // silently ignore, list just won't update
        } finally {
            setDeletingId(null);
        }
    };

    // ---- Confirm / decline / complete an appointment ----
    const handleStatusChange = async (appointmentId, status) => {
        setActionError("");
        setNotice("");
        setActingId(appointmentId);
        try {
            const res = await fetch(`${API_BASE}/appointments/${appointmentId}/status`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token()}`,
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
            setActingId(null);
        }
    };

    // ---- Everything the page needs, worked out in one place ----
    const view = useMemo(() => {
        // Cancelled appointments free the slot, so they are not shown.
        const active = appointments
            .filter((a) => a.status !== "cancelled")
            .map((a) => {
                const when = new Date(a.scheduled_at);
                const startMin = when.getHours() * 60 + when.getMinutes();
                // Appointments don't store a length, so use the slot length of
                // the availability window the booking sits inside.
                const win = windows.find(
                    (w) =>
                        w.day_of_week === when.getDay() &&
                        startMin >= toMinutes(w.start_time) &&
                        startMin < toMinutes(w.end_time)
                );
                return { ...a, when, startMin, duration: win ? win.slot_duration_minutes : 30 };
            })
            .sort((a, b) => a.when - b.when);

        const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
        const columns = days.map((date) => ({
            date,
            isToday: sameDay(date, now),
            windows: windows
                .filter((w) => w.day_of_week === date.getDay())
                .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time)),
            appts: active.filter((a) => sameDay(a.when, date)),
        }));

        // Visible hours: the doctor's earliest to latest hours (and any
        // booking), rounded to whole hours, at least 4 hours tall.
        let lo = Infinity;
        let hi = -Infinity;
        windows.forEach((w) => {
            lo = Math.min(lo, toMinutes(w.start_time));
            hi = Math.max(hi, toMinutes(w.end_time));
        });
        columns.forEach((c) =>
            c.appts.forEach((a) => {
                lo = Math.min(lo, a.startMin);
                hi = Math.max(hi, a.startMin + a.duration);
            })
        );
        if (!isFinite(lo)) {
            lo = 9 * 60;
            hi = 17 * 60;
        }
        let rangeStart = Math.max(0, Math.floor(lo / 60) * 60);
        let rangeEnd = Math.min(24 * 60, Math.ceil(hi / 60) * 60);
        if (rangeEnd - rangeStart < 4 * 60) rangeEnd = Math.min(24 * 60, rangeStart + 4 * 60);

        let weekBooked = 0;
        let weekFree = 0;
        columns.forEach((c) => {
            weekBooked += c.appts.length;
            weekFree += freeSlotsFor(c.date, windows, active, now).length;
        });

        const todayCount = active.filter((a) => sameDay(a.when, now)).length;
        const pending = active.filter((a) => a.status === "pending");
        const next = active.find((a) => (a.status === "pending" || a.status === "confirmed") && a.when >= now);

        const selectedAppts = active.filter((a) => sameDay(a.when, selectedDate));
        const selectedFree = freeSlotsFor(selectedDate, windows, active, now);
        const selectedHasHours = windows.some((w) => w.day_of_week === selectedDate.getDay());
        const selectedIsPast = startOfDay(selectedDate) < startOfDay(now);

        return {
            columns, rangeStart, rangeEnd, weekBooked, weekFree, todayCount, pending, next,
            selectedAppts, selectedFree, selectedHasHours, selectedIsPast,
        };
    }, [weekStart, windows, appointments, selectedDate, now]);

    if (loading) {
        return (
            <DoctorLayout active="availability">
                <div style={styles.centerWrap}>Loading your schedule...</div>
            </DoctorLayout>
        );
    }

    const {
        columns, rangeStart, rangeEnd, weekBooked, weekFree, todayCount, pending, next,
        selectedAppts, selectedFree, selectedHasHours, selectedIsPast,
    } = view;

    const totalHeight = (rangeEnd - rangeStart) * PX_PER_MIN;
    const hourLines = [];
    for (let m = Math.ceil(rangeStart / 60) * 60; m <= rangeEnd; m += 60) hourLines.push(m);

    const weekEnd = addDays(weekStart, 6);
    const weekLabel = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

    const shiftWeek = (weeks) => {
        setWeekStart(addDays(weekStart, weeks * 7));
        setSelectedDate(addDays(selectedDate, weeks * 7));
    };
    const goToday = () => {
        setWeekStart(startOfWeek(new Date()));
        setSelectedDate(startOfDay(new Date()));
    };

    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const when = (d) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

    // One appointment, with its action buttons. Used in the day panel and
    // in the "awaiting your response" list.
    const renderAppointment = (a, showDate) => {
        const st = STATUS[a.status] || STATUS.pending;
        const busy = actingId === a.appointment_id;
        return (
            <div key={a.appointment_id} style={{ ...styles.apptCard, borderLeftColor: st.edge }}>
                <div style={styles.apptTop}>
                    <span style={styles.apptTimeBig}>{showDate ? `${when(a.when)} · ` : ""}{formatTime(a.startMin)}</span>
                    <span style={{ ...styles.badge, background: st.block, color: st.text }}>{st.label}</span>
                </div>
                <p style={styles.apptPatient}>{a.patient_name}</p>
                <p style={styles.apptMeta}>{modeLabel(a)}{a.patient_phone ? ` · ${a.patient_phone}` : ""}</p>
                {a.reason && <p style={styles.apptReason}>“{a.reason}”</p>}
                <div style={styles.apptActions}>
                    {a.status === "pending" && (
                        <>
                            <button type="button" disabled={busy} style={styles.primarySmall} onClick={() => handleStatusChange(a.appointment_id, "confirmed")}>
                                {busy ? "..." : "Confirm"}
                            </button>
                            <button type="button" disabled={busy} style={styles.dangerSmall} onClick={() => handleStatusChange(a.appointment_id, "cancelled")}>
                                Decline
                            </button>
                        </>
                    )}
                    {a.status === "confirmed" && (
                        <button type="button" disabled={busy} style={styles.successSmall} onClick={() => handleStatusChange(a.appointment_id, "completed")}>
                            {busy ? "..." : "Mark completed"}
                        </button>
                    )}
                    {a.status === "completed" && (
                        <Link to={`/prescriptions/${a.appointment_id}`} style={styles.outlineSmall}>Prescription</Link>
                    )}
                    {isOnline(a) && a.status === "confirmed" && (
                        <button
                            type="button"
                            style={{ ...styles.outlineSmall, cursor: "pointer", font: "inherit", background: "#0B5FA5", color: "#fff" }}
                            onClick={() => joinVideoCall(a.appointment_id, API_BASE)}
                        >
                            Join video call
                        </button>
                    )}
                    {isOnline(a) && a.status !== "completed" && (
                        <Link to="/messages" style={styles.outlineSmall}>Open chat</Link>
                    )}
                </div>
            </div>
        );
    };

    // "Mon, Wed, Fri · 10:00–14:00" style summary of the weekly hours.
    const hoursGroups = {};
    windows.forEach((w) => {
        const key = `${w.start_time.slice(0, 5)}–${w.end_time.slice(0, 5)}`;
        (hoursGroups[key] = hoursGroups[key] || []).push(w.day_of_week);
    });
    const hoursSummary = Object.entries(hoursGroups).map(
        ([range, days]) => `${[...new Set(days)].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join(", ")} · ${range}`
    );
    // The edit form is hidden to keep the page short, unless no hours exist yet.
    const showHours = hoursOpen || windows.length === 0;

    const selectedLabel = selectedDate.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

    return (
        <DoctorLayout active="availability">
        <div style={styles.page}>
            <div style={styles.container}>

                {/* ---------- Top bar: title, next appointment, numbers ---------- */}
                <div style={styles.topBar}>
                    <div style={{ minWidth: 0 }}>
                        <h1 style={styles.pageTitle}>My Schedule</h1>
                        <p style={styles.pageSub}>
                            {next
                                ? `Next: ${next.patient_name} · ${when(next.when)} at ${formatTime(next.startMin)}`
                                : "No upcoming appointments"}
                        </p>
                    </div>
                    <div style={styles.statStrip}>
                        <div style={styles.stat}>
                            <span style={styles.statValue}>{todayCount}</span>
                            <span style={styles.statLabel}>Today</span>
                        </div>
                        <div style={styles.stat}>
                            <span style={{ ...styles.statValue, ...(pending.length > 0 ? { color: "#D97706" } : {}) }}>{pending.length}</span>
                            <span style={styles.statLabel}>Pending</span>
                        </div>
                        <div style={styles.stat}>
                            <span style={styles.statValue}>{weekBooked}</span>
                            <span style={styles.statLabel}>This week</span>
                        </div>
                        <div style={styles.stat}>
                            <span style={{ ...styles.statValue, color: "#047857" }}>{weekFree}</span>
                            <span style={styles.statLabel}>Free slots</span>
                        </div>
                    </div>
                </div>

                {error && <p style={styles.error}>{error}</p>}
                {actionError && <p style={styles.error}>{actionError}</p>}
                {notice && <p style={styles.success}>{notice}</p>}

                {/* ---------- Calendar + day panel ---------- */}
                <div style={styles.mainRow}>
                    <div style={styles.calendarCard}>
                        <div style={styles.cardHeader}>
                            <div>
                                <h2 style={styles.cardTitle}>Weekly calendar</h2>
                                <p style={styles.cardSub}>{weekLabel}</p>
                            </div>
                            <div style={styles.weekButtons}>
                                <button type="button" aria-label="Previous week" style={styles.iconBtn} onClick={() => shiftWeek(-1)}>‹</button>
                                <button type="button" style={styles.todayBtn} onClick={goToday}>Today</button>
                                <button type="button" aria-label="Next week" style={styles.iconBtn} onClick={() => shiftWeek(1)}>›</button>
                            </div>
                        </div>

                        <div style={styles.legend}>
                            <span style={styles.legendItem}><span style={{ ...styles.legendDot, background: "#CFE9E6", border: "1px solid #9CCFC9" }} /> Free (open to book)</span>
                            <span style={styles.legendItem}><span style={{ ...styles.legendDot, background: STATUS.pending.solid }} /> Pending</span>
                            <span style={styles.legendItem}><span style={{ ...styles.legendDot, background: STATUS.confirmed.solid }} /> Confirmed</span>
                            <span style={styles.legendItem}><span style={{ ...styles.legendDot, background: STATUS.completed.solid }} /> Completed</span>
                            <span style={styles.legendItem}><span style={{ ...styles.legendDot, background: "#EF4444", borderRadius: "50%" }} /> Current time</span>
                        </div>

                        <div style={styles.calendarFrame}>
                            <div style={styles.scroller}>
                                <div style={styles.calendarInner}>
                                    {/* Day headers */}
                                    <div style={styles.gridRow}>
                                        <div />
                                        {columns.map((c) => {
                                            const selected = sameDay(c.date, selectedDate);
                                            return (
                                                <button
                                                    type="button"
                                                    key={c.date.toISOString()}
                                                    onClick={() => setSelectedDate(startOfDay(c.date))}
                                                    style={styles.headCell}
                                                >
                                                    <span style={{ ...styles.headName, ...(selected ? { color: ACCENT } : {}) }}>{DAY_SHORT[c.date.getDay()]}</span>
                                                    <span style={{ ...styles.headDate, ...(c.isToday ? styles.headDateToday : {}) }}>
                                                        {c.date.getDate()}
                                                    </span>
                                                    {selected && <span style={styles.headBar} />}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Time grid */}
                                    <div style={{ ...styles.gridRow, height: totalHeight }}>
                                        <div style={{ position: "relative" }}>
                                            {hourLines.map((m) => (
                                                <span key={m} style={{ ...styles.timeLabel, top: m === rangeStart ? 2 : (m - rangeStart) * PX_PER_MIN - 7 }}>
                                                    {formatTime(m)}
                                                </span>
                                            ))}
                                        </div>

                                        {columns.map((c) => (
                                            <div
                                                key={c.date.toISOString()}
                                                onClick={() => setSelectedDate(startOfDay(c.date))}
                                                style={{
                                                    ...styles.dayColumn,
                                                    backgroundColor: "#F9FAFB",
                                                    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${60 * PX_PER_MIN - 1}px, #E5E7EB ${60 * PX_PER_MIN - 1}px, #E5E7EB ${60 * PX_PER_MIN}px)`,
                                                }}
                                            >
                                                {c.windows.map((w) => {
                                                    const dur = w.slot_duration_minutes;
                                                    return (
                                                        <div
                                                            key={w.availability_id}
                                                            title={`Available ${formatTime(toMinutes(w.start_time))} – ${formatTime(toMinutes(w.end_time))}`}
                                                            style={{
                                                                ...styles.freeBlock,
                                                                top: (toMinutes(w.start_time) - rangeStart) * PX_PER_MIN,
                                                                height: (toMinutes(w.end_time) - toMinutes(w.start_time)) * PX_PER_MIN,
                                                                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${dur * PX_PER_MIN - 1}px, rgba(76,160,171,0.30) ${dur * PX_PER_MIN - 1}px, rgba(76,160,171,0.30) ${dur * PX_PER_MIN}px)`,
                                                            }}
                                                        />
                                                    );
                                                })}

                                                {c.appts.map((a) => {
                                                    const st = STATUS[a.status] || STATUS.pending;
                                                    const height = Math.max(a.duration * PX_PER_MIN - 2, 22);
                                                    return (
                                                        <button
                                                            type="button"
                                                            key={a.appointment_id}
                                                            onClick={(e) => { e.stopPropagation(); setSelectedDate(startOfDay(c.date)); }}
                                                            title={`${a.patient_name} · ${formatTime(a.startMin)} · ${st.label} · ${modeLabel(a)}${a.reason ? ` · ${a.reason}` : ""}`}
                                                            style={{
                                                                ...styles.apptBlock,
                                                                background: st.solid,
                                                                top: (a.startMin - rangeStart) * PX_PER_MIN + 1,
                                                                height,
                                                            }}
                                                        >
                                                            <strong style={styles.blockName}>{height < 36 ? `${formatTime(a.startMin)} · ` : ""}{a.patient_name}{isOnline(a) ? " (online)" : ""}</strong>
                                                            {height >= 36 && <span style={styles.blockTime}>{formatTime(a.startMin)}</span>}
                                                        </button>
                                                    );
                                                })}

                                                {c.isToday && nowMinutes >= rangeStart && nowMinutes <= rangeEnd && (
                                                    <div style={{ ...styles.nowLine, top: (nowMinutes - rangeStart) * PX_PER_MIN }}>
                                                        <span style={styles.nowDot} />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {windows.length === 0 && (
                            <p style={styles.hint}>You haven't set any weekly hours yet. Add your first hours below and they will appear here in green.</p>
                        )}
                    </div>

                    {/* ---------- Right column ---------- */}
                    <div style={styles.sideColumn}>
                        {pending.length > 0 && (
                            <div style={styles.card}>
                                <div style={styles.cardHeader}>
                                    <h2 style={styles.cardTitle}>Awaiting your response</h2>
                                    <span style={styles.countPill}>{pending.length}</span>
                                </div>
                                <div style={styles.apptList}>
                                    {pending.slice(0, 3).map((a) => renderAppointment(a, true))}
                                </div>
                                {pending.length > 3 && (
                                    <Link to="/doctor-appointments" style={styles.moreLink}>See all {pending.length} requests →</Link>
                                )}
                            </div>
                        )}

                        <div style={styles.card}>
                            <h2 style={styles.cardTitle}>{selectedLabel}</h2>
                            <p style={styles.cardSub}>
                                {selectedAppts.length} booked · {selectedFree.length} free slot{selectedFree.length === 1 ? "" : "s"}
                            </p>

                            <h3 style={styles.subHead}>Appointments</h3>
                            {selectedAppts.length === 0 ? (
                                <p style={styles.emptyText}>No appointments on this day.</p>
                            ) : (
                                <div style={{ ...styles.apptList, ...styles.scrollList }}>{selectedAppts.map((a) => renderAppointment(a, false))}</div>
                            )}

                            <h3 style={styles.subHead}>Free slots</h3>
                            {!selectedHasHours ? (
                                <p style={styles.emptyText}>No hours set for {DAY_NAMES[selectedDate.getDay()]}s. Add them below.</p>
                            ) : selectedIsPast ? (
                                <p style={styles.emptyText}>This day has passed.</p>
                            ) : selectedFree.length === 0 ? (
                                <p style={styles.emptyText}>Fully booked. No free slots left.</p>
                            ) : (
                                <div style={styles.chipRow}>
                                    {selectedFree.map((m) => (
                                        <span key={m} style={styles.slotChip}>{formatTime(m)}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* ---------- Weekly hours ---------- */}
                <div style={styles.card}>
                    <div style={styles.hoursHeader}>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={styles.cardTitle}>Weekly hours</h2>
                            <div style={styles.summaryRow}>
                                {hoursSummary.length === 0 ? (
                                    <span style={styles.emptyText}>No hours set yet</span>
                                ) : (
                                    hoursSummary.map((t) => <span key={t} style={styles.summaryChip}>{t}</span>)
                                )}
                            </div>
                        </div>
                        {windows.length > 0 && (
                            <button type="button" style={styles.toggleBtn} onClick={() => setHoursOpen(!hoursOpen)}>
                                {showHours ? "Hide" : "Edit hours"}
                            </button>
                        )}
                    </div>

                    {showHours && (
                    <>
                    <p style={{ ...styles.cardSub, marginTop: "14px" }}>
                        Patients can only book inside these hours. Slots are created automatically from the slot length you choose.
                    </p>

                    <form onSubmit={handleAdd} style={styles.form}>
                        <div style={styles.field}>
                            <label style={styles.label}>Days (choose one or more)</label>
                            <div style={styles.dayToggles}>
                                {DAY_SHORT.map((name, idx) => {
                                    const on = form.days.includes(String(idx));
                                    return (
                                        <button
                                            type="button"
                                            key={name}
                                            aria-pressed={on}
                                            onClick={() => toggleDay(String(idx))}
                                            style={on ? styles.dayToggleOn : styles.dayToggle}
                                        >
                                            {name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div style={styles.formRow}>
                            <div style={styles.field}>
                                <label style={styles.label}>Start</label>
                                <input type="time" name="start_time" value={form.start_time} onChange={handleChange} style={styles.input} required />
                            </div>
                            <div style={styles.field}>
                                <label style={styles.label}>End</label>
                                <input type="time" name="end_time" value={form.end_time} onChange={handleChange} style={styles.input} required />
                            </div>
                            <div style={styles.field}>
                                <label style={styles.label}>Slot length</label>
                                <select name="slot_duration_minutes" value={form.slot_duration_minutes} onChange={handleChange} style={styles.input}>
                                    {DURATION_OPTIONS.map((d) => (
                                        <option key={d} value={d}>{d} min</option>
                                    ))}
                                </select>
                            </div>
                            <button type="submit" disabled={saving} style={styles.addBtn}>
                                {saving ? "Adding..." : "Add hours"}
                            </button>
                        </div>
                    </form>

                    <div style={styles.weekCards}>
                        {DAY_NAMES.map((day, idx) => {
                            const items = windows
                                .filter((w) => w.day_of_week === idx)
                                .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
                            return (
                                <div key={day} style={{ ...styles.dayCard, ...(items.length === 0 ? styles.dayCardOff : {}) }}>
                                    <span style={styles.dayCardName}>{day}</span>
                                    {items.length === 0 ? (
                                        <span style={styles.dayOff}>Off</span>
                                    ) : (
                                        items.map((w) => (
                                            <span key={w.availability_id} style={styles.pill}>
                                                <span>
                                                    {w.start_time.slice(0, 5)} – {w.end_time.slice(0, 5)}
                                                    <span style={styles.pillMeta}> · {w.slot_duration_minutes}m</span>
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${day} ${w.start_time.slice(0, 5)}`}
                                                    onClick={() => handleDelete(w.availability_id)}
                                                    disabled={deletingId === w.availability_id}
                                                    style={styles.pillRemove}
                                                >
                                                    {deletingId === w.availability_id ? "…" : "×"}
                                                </button>
                                            </span>
                                        ))
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    </>
                    )}
                </div>
            </div>
        </div>
        </DoctorLayout>
    );
}

const ACCENT = "#0B5FA5";
const TEAL = "#4ca0ab";
const BORDER = "#E2E8F0";

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "22px 20px 36px" },
    container: { maxWidth: "1180px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "14px" },
    centerWrap: { maxWidth: "500px", margin: "0 auto", padding: "100px 20px", textAlign: "center", color: "#6B7280" },
    error: { color: "#B3261E", background: "#FDECEC", padding: "10px 14px", borderRadius: "8px", fontSize: "13.5px", margin: 0 },
    success: { color: "#1E7E42", background: "#E9F7EF", padding: "10px 14px", borderRadius: "8px", fontSize: "13.5px", margin: 0 },

    // ---- banner ----
    banner: {
        background: `linear-gradient(135deg, ${ACCENT} 0%, ${TEAL} 100%)`,
        borderRadius: "18px",
        padding: "30px 34px",
        boxShadow: "0 8px 24px rgba(11, 95, 165, 0.18)",
    },
    bannerEyebrow: { color: "rgba(255,255,255,0.75)", fontSize: "12px", fontWeight: 700, letterSpacing: "1px", margin: "0 0 8px" },
    bannerHeading: { color: "#fff", fontFamily: "'Poppins', sans-serif", fontSize: "24px", margin: "0 0 6px" },
    bannerSub: { color: "rgba(255,255,255,0.9)", fontSize: "14px", margin: 0 },

    // ---- stats ----
    statsRow: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" },
    statCard: {
        background: "#fff",
        borderRadius: "14px",
        padding: "18px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        borderTop: "4px solid",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
    },
    statLabel: { fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" },
    statValue: { fontSize: "22px", fontWeight: 700, color: "#1F2937", fontFamily: "'Poppins', sans-serif", lineHeight: 1.15 },
    statSub: { fontSize: "12.5px", color: "#9CA3AF" },

    // ---- layout ----
    mainRow: { display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" },
    sideColumn: { flex: "1 1 320px", display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 },
    card: {
        background: "#fff",
        borderRadius: "16px",
        padding: "16px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    calendarCard: {
        flex: "3 1 640px",
        background: "#fff",
        borderRadius: "16px",
        padding: "16px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        minWidth: 0,
    },
    cardHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "6px" },
    cardTitle: { fontFamily: "'Poppins', sans-serif", fontSize: "17px", color: "#1F2937", margin: 0 },
    cardSub: { color: "#6B7280", fontSize: "13px", margin: "2px 0 10px", lineHeight: "1.5" },
    subHead: { fontSize: "11.5px", fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.6px", margin: "14px 0 8px" },
    countPill: { background: "#FEF3C7", color: "#92400E", fontSize: "12px", fontWeight: 700, padding: "3px 10px", borderRadius: "12px" },
    emptyText: { color: "#9CA3AF", fontSize: "13.5px", margin: 0 },
    hint: { color: "#6B7280", fontSize: "13px", margin: "14px 0 0" },
    moreLink: { display: "inline-block", marginTop: "12px", color: ACCENT, fontWeight: 600, fontSize: "13px", textDecoration: "none" },

    // ---- calendar ----
    weekButtons: { display: "flex", alignItems: "center", gap: "6px" },
    iconBtn: { width: "34px", height: "34px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: "8px", color: "#374151", fontSize: "18px", lineHeight: 1, cursor: "pointer" },
    todayBtn: { height: "34px", padding: "0 16px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: "8px", color: "#374151", fontSize: "13px", fontWeight: 600, cursor: "pointer" },
    legend: { display: "flex", gap: "16px", flexWrap: "wrap", margin: "0 0 14px" },
    legendItem: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#6B7280" },
    legendDot: { width: "10px", height: "10px", borderRadius: "3px", display: "inline-block" },
    calendarFrame: { border: `1px solid ${BORDER}`, borderRadius: "12px", overflow: "hidden", background: "#fff" },
    scroller: { overflowX: "auto" },
    calendarInner: { minWidth: "700px" },
    gridRow: { display: "grid", gridTemplateColumns: "58px repeat(7, minmax(88px, 1fr))" },
    headCell: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        padding: "6px 0 8px",
        background: "#fff",
        border: "none",
        borderBottom: `1px solid ${BORDER}`,
        borderLeft: `1px solid ${BORDER}`,
        cursor: "pointer",
    },
    headName: { fontSize: "11px", fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.8px" },
    headDate: {
        width: "26px",
        height: "26px",
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "15px",
        fontWeight: 600,
        color: "#1F2937",
    },
    headDateToday: { background: ACCENT, color: "#fff" },
    headBar: { position: "absolute", left: "12%", right: "12%", bottom: "-1px", height: "3px", background: ACCENT, borderRadius: "3px 3px 0 0" },
    timeLabel: { position: "absolute", right: "8px", fontSize: "11px", color: "#9CA3AF", whiteSpace: "nowrap" },
    dayColumn: { position: "relative", borderLeft: `1px solid ${BORDER}`, overflow: "hidden", cursor: "pointer" },
    freeBlock: { position: "absolute", left: 0, right: 0, background: "#E3F2F0" },
    apptBlock: {
        position: "absolute",
        left: "3px",
        right: "3px",
        border: "none",
        borderRadius: "5px",
        padding: "3px 7px",
        overflow: "hidden",
        textAlign: "left",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        boxSizing: "border-box",
        cursor: "pointer",
        color: "#fff",
        boxShadow: "0 1px 2px rgba(0,0,0,0.18)",
    },
    blockName: { fontSize: "12px", fontWeight: 600, lineHeight: "15px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
    blockTime: { fontSize: "11px", lineHeight: "14px", opacity: 0.9, whiteSpace: "nowrap" },
    nowLine: { position: "absolute", left: 0, right: 0, height: "2px", background: "#EF4444", pointerEvents: "none", zIndex: 2 },
    nowDot: { position: "absolute", left: "0", top: "-3px", width: "8px", height: "8px", borderRadius: "50%", background: "#EF4444" },

    // ---- appointment cards (day panel) ----
    // ---- compact top bar ----
    topBar: {
        background: "#fff",
        borderRadius: "14px",
        padding: "14px 20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "12px",
        borderLeft: `4px solid ${ACCENT}`,
    },
    pageTitle: { fontFamily: "'Poppins', sans-serif", fontSize: "20px", color: "#1F2937", margin: "0 0 2px" },
    pageSub: { color: "#6B7280", fontSize: "13.5px", margin: 0 },
    statStrip: { display: "flex", alignItems: "stretch" },
    stat: { display: "flex", flexDirection: "column", alignItems: "center", padding: "0 18px", borderLeft: `1px solid ${BORDER}` },
    // ---- weekly hours header ----
    hoursHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" },
    summaryRow: { display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" },
    summaryChip: { background: "#EAF2FB", color: "#075985", fontSize: "12.5px", fontWeight: 600, padding: "4px 11px", borderRadius: "14px" },
    toggleBtn: { background: "#fff", color: ACCENT, border: `1px solid ${ACCENT}`, padding: "7px 16px", borderRadius: "18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" },
    apptList: { display: "flex", flexDirection: "column", gap: "8px" },
    scrollList: { maxHeight: "230px", overflowY: "auto", paddingRight: "2px" },
    apptCard: { border: `1px solid ${BORDER}`, borderLeft: "4px solid", borderRadius: "10px", padding: "9px 12px", background: "#fff" },
    apptTop: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px" },
    apptTimeBig: { fontSize: "13px", fontWeight: 700, color: "#1F2937" },
    badge: { fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.4px", padding: "3px 9px", borderRadius: "10px" },
    apptPatient: { margin: "0 0 2px", fontFamily: "'Poppins', sans-serif", fontSize: "15px", color: "#1F2937" },
    apptMeta: { margin: "0 0 2px", color: TEAL, fontSize: "12.5px", fontWeight: 600 },
    apptReason: { margin: "4px 0 0", color: "#6B7280", fontSize: "12.5px", fontStyle: "italic" },
    apptActions: { display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" },
    primarySmall: { background: ACCENT, color: "#fff", border: "none", padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, cursor: "pointer" },
    dangerSmall: { background: "#fff", color: "#DC2626", border: "1px solid #DC2626", padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, cursor: "pointer" },
    successSmall: { background: "#1E7E42", color: "#fff", border: "none", padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, cursor: "pointer" },
    outlineSmall: { background: "#fff", color: ACCENT, border: `1px solid ${ACCENT}`, padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, textDecoration: "none" },
    chipRow: { display: "flex", flexWrap: "wrap", gap: "8px" },
    slotChip: { background: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0", borderRadius: "8px", padding: "5px 11px", fontSize: "12.5px", fontWeight: 600 },

    // ---- weekly hours ----
    form: { display: "flex", flexDirection: "column", gap: "14px", marginBottom: "22px" },
    formRow: { display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "14px" },
    field: { display: "flex", flexDirection: "column", gap: "6px" },
    label: { fontSize: "12.5px", color: "#374151", fontWeight: 600 },
    input: { height: "40px", padding: "0 10px", borderRadius: "8px", border: `1px solid ${BORDER}`, fontSize: "14px", color: "#1F2937", background: "#fff" },
    dayToggles: { display: "flex", flexWrap: "wrap", gap: "8px" },
    dayToggle: { padding: "8px 14px", borderRadius: "20px", border: `1px solid ${BORDER}`, background: "#fff", color: "#374151", fontSize: "13px", fontWeight: 600, cursor: "pointer" },
    dayToggleOn: { padding: "8px 14px", borderRadius: "20px", border: `1px solid ${ACCENT}`, background: ACCENT, color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer" },
    addBtn: { height: "40px", padding: "0 24px", background: ACCENT, color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: 600, cursor: "pointer" },
    weekCards: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" },
    dayCard: { border: `1px solid ${BORDER}`, borderRadius: "12px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px", background: "#fff" },
    dayCardOff: { background: "#F9FAFB" },
    dayCardName: { fontFamily: "'Poppins', sans-serif", fontSize: "13.5px", fontWeight: 600, color: "#1F2937" },
    dayOff: { color: "#9CA3AF", fontSize: "13px" },
    pill: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", padding: "5px 6px 5px 10px", background: "#EAF2FB", borderRadius: "8px", fontSize: "12.5px", color: "#075985", fontWeight: 600 },
    pillMeta: { color: "#6B8FB3", fontWeight: 500 },
    pillRemove: { width: "20px", height: "20px", border: "none", borderRadius: "50%", background: "#fff", color: "#6B7280", fontSize: "14px", lineHeight: 1, cursor: "pointer", padding: 0, flexShrink: 0 },
};

export default DoctorAvailability;