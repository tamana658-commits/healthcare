// src/pages/AdminDashboard.js
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminAnalytics from "../components/Admin/AdminAnalytics";
import Pagination, { paginate } from "../components/Pagination";
import { API_BASE } from "../config";
import { clearSession } from "../utils/auth";

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
const fmtDate = (v) =>
    v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const fmtTime = (v) =>
    v ? new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";
const fmtDateTime = (v) => (v ? `${fmtDate(v)}, ${fmtTime(v)}` : "—");
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const TONES = {
    green: { bg: "#E9F7EF", fg: "#1E7E42" },
    amber: { bg: "#FEF3C7", fg: "#92400E" },
    red: { bg: "#FDECEC", fg: "#B3261E" },
    blue: { bg: "#E0F2FE", fg: "#075985" },
    purple: { bg: "#EDE9FE", fg: "#5B21B6" },
    gray: { bg: "#F3F4F6", fg: "#4B5563" },
};

function Badge({ tone = "gray", children }) {
    const t = TONES[tone] || TONES.gray;
    return <span style={{ ...S.badge, background: t.bg, color: t.fg }}>{children}</span>;
}

function Tag({ map, value }) {
    const [tone, label] = map[value] || ["gray", value || "—"];
    return <Badge tone={tone}>{label}</Badge>;
}

const ORDER_PAYMENT = { created: ["amber", "Payment pending"], paid: ["green", "Paid"], failed: ["red", "Failed"] };
const FULFILLMENT = {
    processing: ["blue", "Processing"],
    shipped: ["purple", "Shipped"],
    out_for_delivery: ["amber", "Out for delivery"],
    delivered: ["green", "Delivered"],
};
const FULFILLMENT_ORDER = ["processing", "shipped", "out_for_delivery", "delivered"];
const NEXT_STEPS = {
    processing: [["shipped", "Mark as shipped"]],
    shipped: [["out_for_delivery", "Out for delivery"], ["delivered", "Mark delivered"]],
    out_for_delivery: [["delivered", "Mark delivered"]],
    delivered: [],
};
const APPT_STATUS = {
    pending: ["amber", "Pending"],
    confirmed: ["blue", "Confirmed"],
    completed: ["green", "Completed"],
    cancelled: ["red", "Cancelled"],
};
const APPT_PAYMENT = {
    paid: ["green", "Paid"],
    created: ["amber", "Awaiting payment"],
    pending: ["gray", "No fee"],
    refunded: ["purple", "Refunded"],
};
const LAB_STATUS = {
    assigned: ["amber", "Needs scheduling"],
    confirmed: ["blue", "Confirmed"],
    sample_collected: ["purple", "Sample collected"],
    completed: ["green", "Completed"],
    cancelled: ["red", "Cancelled"],
};

// paid orders are tracked by delivery stage; unpaid ones are just "unpaid"
const stageOf = (o) => (o.status === "paid" ? o.fulfillment_status || "processing" : "unpaid");

const ICONS = {
    overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    doctors: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    medicines: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z M7 7h.01",
    orders: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96L12 12.01l8.73-5.05 M12 22.08V12",
    appointments: "M3 4h18v18H3z M16 2v4 M8 2v4 M3 10h18",
    labs: "M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2 M9 2h6 M8 15h8",
    messages: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6",
    account: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
};

function Icon({ name }) {
    return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={ICONS[name]} />
        </svg>
    );
}

const NAV = [
    ["overview", "Overview"],
    ["doctors", "Doctors"],
    ["medicines", "Medicines"],
    ["orders", "Orders"],
    ["appointments", "Appointments"],
    ["labs", "Lab Bookings"],
    ["messages", "Contact Messages"],
    ["account", "My Account"],
];

function PageTitle({ title, subtitle, action }) {
    return (
        <div style={S.pageHead}>
            <div>
                <p style={S.eyebrow}>ADMIN DASHBOARD</p>
                <h1 style={S.title}>{title}</h1>
                {subtitle && <p style={S.subtitle}>{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

function Field({ label, ...props }) {
    return (
        <label style={S.fieldLabel}>
            {label}
            <input style={{ ...S.input, marginTop: "6px" }} {...props} />
        </label>
    );
}

function StatTiles({ items, active, onPick }) {
    return (
        <div style={S.tiles}>
            {items.map((t) => (
                <button
                    key={t.key}
                    type="button"
                    onClick={onPick ? () => onPick(t.key) : undefined}
                    style={{ ...S.tile, ...(active === t.key ? S.tileActive : {}), cursor: onPick ? "pointer" : "default" }}
                >
                    <span style={S.tileValue}>{t.value}</span>
                    <span style={S.tileLabel}>{t.label}</span>
                </button>
            ))}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */
const ORDER_FILTERS = [
    ["all", "All orders"],
    ["processing", "To ship"],
    ["shipped", "Shipped"],
    ["out_for_delivery", "Out for delivery"],
    ["delivered", "Delivered"],
    ["unpaid", "Unpaid / failed"],
];

function OrderDetail({ order, api, onUpdated, flash }) {
    const [courier, setCourier] = useState(order.courier || "");
    const [tracking, setTracking] = useState(order.tracking_number || "");
    const [busy, setBusy] = useState(false);

    const paid = order.status === "paid";
    const current = paid ? order.fulfillment_status || "processing" : null;
    const idx = paid ? FULFILLMENT_ORDER.indexOf(current) : -1;
    const saved = order.items.reduce((s, i) => s + Number(i.price) * i.quantity, 0) - Number(order.total_amount);

    const update = async (status) => {
        setBusy(true);
        try {
            const { ok, body } = await api(`/admin/orders/${order.order_id}/fulfillment`, {
                method: "PATCH",
                body: JSON.stringify({ status, courier: courier.trim(), tracking_number: tracking.trim() }),
            });
            if (ok) {
                onUpdated({ ...order, ...body.order });
                flash("success", body.message);
            } else {
                flash("error", body.message || "Could not update this order.");
            }
        } catch (err) {
            flash("error", "Could not connect to server.");
        } finally {
            setBusy(false);
        }
    };

    const steps = [
        { label: "Order placed", at: order.created_at, done: true },
        { label: "Payment received", at: order.paid_at, done: paid },
        { label: "Shipped", at: order.shipped_at, done: idx >= 1 },
        { label: "Out for delivery", at: null, done: idx >= 2 },
        { label: "Delivered", at: order.delivered_at, done: idx >= 3 },
    ];

    return (
        <div style={S.detail}>
            <div style={S.timeline}>
                {steps.map((s, i) => (
                    <div key={s.label} style={S.step}>
                        <div style={{ ...S.dot, ...(s.done ? S.dotDone : {}) }}>{s.done ? "✓" : i + 1}</div>
                        <span style={{ ...S.stepLabel, color: s.done ? "#1F2937" : "#9CA3AF" }}>{s.label}</span>
                        <span style={S.stepTime}>{s.done && s.at ? fmtDateTime(s.at) : ""}</span>
                    </div>
                ))}
            </div>

            <div style={S.detailGrid}>
                <div>
                    <p style={S.detailHeading}>Items</p>
                    {order.items.length === 0 && <p style={S.muted}>No items found.</p>}
                    {order.items.map((it) => (
                        <div key={it.order_item_id} style={S.itemRow}>
                            <span>{it.name} <span style={S.muted}>× {it.quantity}</span></span>
                            <span>{money(it.price * it.quantity)}</span>
                        </div>
                    ))}
                    {saved > 0.009 && (
                        <div style={{ ...S.itemRow, color: "#1E7E42" }}>
                            <span>Member discount</span>
                            <span>−{money(saved)}</span>
                        </div>
                    )}
                    <div style={{ ...S.itemRow, fontWeight: 700 }}>
                        <span>Total</span>
                        <span>{money(order.total_amount)}</span>
                    </div>
                    {order.razorpay_payment_id && (
                        <p style={S.muted}>Payment ID: {order.razorpay_payment_id}</p>
                    )}
                </div>

                <div>
                    <p style={S.detailHeading}>Delivery</p>
                    {!paid && <p style={S.muted}>Payment was not completed, so there is nothing to ship.</p>}
                    {paid && (order.courier || order.tracking_number) && (
                        <p style={S.muted}>
                            {order.courier ? `Courier: ${order.courier}` : ""}
                            {order.courier && order.tracking_number ? " · " : ""}
                            {order.tracking_number ? `Tracking: ${order.tracking_number}` : ""}
                        </p>
                    )}
                    {paid && current === "processing" && (
                        <div style={S.formRow}>
                            <input style={S.input} placeholder="Courier (optional)" value={courier} onChange={(e) => setCourier(e.target.value)} maxLength={60} />
                            <input style={S.input} placeholder="Tracking number (optional)" value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={100} />
                        </div>
                    )}
                    {paid && (
                        <div style={S.btnRow}>
                            {NEXT_STEPS[current].map(([status, label]) => (
                                <button key={status} style={S.primaryBtn} disabled={busy} onClick={() => update(status)}>
                                    {busy ? "Saving..." : label}
                                </button>
                            ))}
                            {current === "delivered" && <Badge tone="green">Order complete</Badge>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function OrdersTab({ orders, api, onOrderUpdated, flash }) {
    const [filter, setFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [openId, setOpenId] = useState(null);

    useEffect(() => { setPage(1); }, [filter, search]);

    const counts = useMemo(() => {
        const c = { all: orders.length, processing: 0, shipped: 0, out_for_delivery: 0, delivered: 0, unpaid: 0 };
        orders.forEach((o) => { c[stageOf(o)] += 1; });
        return c;
    }, [orders]);

    const q = search.trim().toLowerCase().replace("#", "");
    const rows = orders.filter(
        (o) =>
            (filter === "all" || stageOf(o) === filter) &&
            (!q ||
                String(o.order_id).includes(q) ||
                (o.customer_name || "").toLowerCase().includes(q) ||
                (o.customer_email || "").toLowerCase().includes(q))
    );
    const view = paginate(rows, page);

    return (
        <>
            <PageTitle title="Orders" subtitle="Track every medicine order from payment to delivery." />
            <StatTiles
                active={filter}
                onPick={setFilter}
                items={ORDER_FILTERS.map(([key, label]) => ({ key, label, value: counts[key] }))}
            />
            <div style={S.card}>
                <div style={S.toolbar}>
                    <input style={{ ...S.input, maxWidth: "320px" }} placeholder="Search order # or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <span style={S.muted}>{rows.length} order{rows.length === 1 ? "" : "s"}</span>
                </div>
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead>
                            <tr>{["Order", "Customer", "Items", "Total", "Payment", "Delivery", "Ordered", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {view.pageItems.map((o) => {
                                const open = openId === o.order_id;
                                return (
                                    <FragmentRow key={o.order_id}>
                                        <tr style={S.rowClickable} onClick={() => setOpenId(open ? null : o.order_id)}>
                                            <td style={S.td}><strong>#{o.order_id}</strong></td>
                                            <td style={S.td}>{o.customer_name}<br /><span style={S.muted}>{o.customer_email}</span></td>
                                            <td style={S.td}>{o.items.length} item{o.items.length === 1 ? "" : "s"}</td>
                                            <td style={S.td}>{money(o.total_amount)}</td>
                                            <td style={S.td}><Tag map={ORDER_PAYMENT} value={o.status} /></td>
                                            <td style={S.td}>{o.status === "paid" ? <Tag map={FULFILLMENT} value={o.fulfillment_status || "processing"} /> : <span style={S.muted}>—</span>}</td>
                                            <td style={S.td}>{fmtDate(o.created_at)}<br /><span style={S.muted}>{fmtTime(o.created_at)}</span></td>
                                            <td style={S.td}><span style={S.chevron}>{open ? "▲" : "▼"}</span></td>
                                        </tr>
                                        {open && (
                                            <tr><td colSpan={8} style={S.detailCell}>
                                                <OrderDetail order={o} api={api} onUpdated={onOrderUpdated} flash={flash} />
                                            </td></tr>
                                        )}
                                    </FragmentRow>
                                );
                            })}
                            {rows.length === 0 && <tr><td colSpan={8} style={S.empty}>No orders match.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
            </div>
        </>
    );
}

// <tr> pairs need a wrapper that adds no DOM element
function FragmentRow({ children }) {
    return <>{children}</>;
}

/* ------------------------------------------------------------------ */
/* Appointments                                                        */
/* ------------------------------------------------------------------ */
function AppointmentsTab({ appointments, api, reload, flash }) {
    const [status, setStatus] = useState("all");
    const [payment, setPayment] = useState("all");
    const [when, setWhen] = useState("all");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [openId, setOpenId] = useState(null);

    useEffect(() => { setPage(1); }, [status, payment, when, search]);

    const now = new Date();
    const stats = [
        { key: "all", label: "Total", value: appointments.length },
        { key: "pending", label: "Pending", value: appointments.filter((a) => a.status === "pending").length },
        { key: "confirmed", label: "Confirmed", value: appointments.filter((a) => a.status === "confirmed").length },
        { key: "completed", label: "Completed", value: appointments.filter((a) => a.status === "completed").length },
        { key: "cancelled", label: "Cancelled", value: appointments.filter((a) => a.status === "cancelled").length },
    ];
    const revenue = appointments
        .filter((a) => a.payment_status === "paid")
        .reduce((sum, a) => sum + Number(a.amount_paid || 0), 0);

    const q = search.trim().toLowerCase();
    const rows = appointments.filter((a) => {
        const t = new Date(a.scheduled_at);
        return (
            (status === "all" || a.status === status) &&
            (payment === "all" || a.payment_status === payment) &&
            (when === "all" || (when === "upcoming" ? t >= now : t < now)) &&
            (!q ||
                (a.patient_name || "").toLowerCase().includes(q) ||
                (a.patient_email || "").toLowerCase().includes(q) ||
                (a.doctor_name || "").toLowerCase().includes(q) ||
                String(a.appointment_id).includes(q))
        );
    });
    const view = paginate(rows, page);
    const [cancelling, setCancelling] = useState(null);

    const cancel = async (a) => {
        const refund = a.payment_status === "paid" ? ` ${money(a.amount_paid)} will be refunded to the patient.` : "";
        if (!window.confirm(`Cancel appointment #${a.appointment_id} for ${a.patient_name} with Dr. ${a.doctor_name}?${refund} The patient and doctor will be emailed.`)) return;
        setCancelling(a.appointment_id);
        try {
            const { ok, body } = await api(`/admin/appointments/${a.appointment_id}/cancel`, { method: "PATCH" });
            flash(ok ? "success" : "error", body.message || (ok ? "Appointment cancelled." : "Could not cancel."));
            if (ok) reload();
        } catch (err) { flash("error", "Could not connect to server."); }
        finally { setCancelling(null); }
    };

    return (
        <>
            <PageTitle title="Appointments" subtitle={`All bookings across every doctor. Collected from paid appointments: ${money(revenue)}.`} />
            <StatTiles items={stats} active={status} onPick={setStatus} />
            <div style={S.card}>
                <div style={S.toolbar}>
                    <input style={{ ...S.input, maxWidth: "280px" }} placeholder="Search patient, doctor or #" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <select style={S.select} value={payment} onChange={(e) => setPayment(e.target.value)}>
                        <option value="all">All payments</option>
                        <option value="paid">Paid</option>
                        <option value="created">Awaiting payment</option>
                        <option value="pending">No fee</option>
                        <option value="refunded">Refunded</option>
                    </select>
                    <select style={S.select} value={when} onChange={(e) => setWhen(e.target.value)}>
                        <option value="all">Any date</option>
                        <option value="upcoming">Upcoming</option>
                        <option value="past">Past</option>
                    </select>
                    <span style={S.muted}>{rows.length} appointment{rows.length === 1 ? "" : "s"}</span>
                </div>
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead>
                            <tr>{["#", "Patient", "Doctor", "Appointment", "Status", "Payment", "Booked on", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {view.pageItems.map((a) => {
                                const open = openId === a.appointment_id;
                                return (
                                    <FragmentRow key={a.appointment_id}>
                                        <tr style={S.rowClickable} onClick={() => setOpenId(open ? null : a.appointment_id)}>
                                            <td style={S.td}><strong>#{a.appointment_id}</strong></td>
                                            <td style={S.td}>{a.patient_name}<br /><span style={S.muted}>{a.patient_email}</span></td>
                                            <td style={S.td}>Dr. {a.doctor_name}<br /><span style={S.muted}>{a.doctor_specialty} · {a.doctor_city}</span></td>
                                            <td style={S.td}>{fmtDate(a.scheduled_at)}<br /><span style={S.muted}>{fmtTime(a.scheduled_at)}</span></td>
                                            <td style={S.td}><Tag map={APPT_STATUS} value={a.status} /></td>
                                            <td style={S.td}>
                                                {a.amount_paid != null ? money(a.amount_paid) : "—"}<br />
                                                <Tag map={APPT_PAYMENT} value={a.payment_status} />
                                            </td>
                                            <td style={S.td}>{fmtDate(a.created_at)}</td>
                                            <td style={S.td}><span style={S.chevron}>{open ? "▲" : "▼"}</span></td>
                                        </tr>
                                        {open && (
                                            <tr><td colSpan={8} style={S.detailCell}>
                                                <div style={S.detailGrid}>
                                                    <div>
                                                        <p style={S.detailHeading}>Patient</p>
                                                        <p style={S.muted}>{a.patient_name} · {a.patient_phone}<br />{a.patient_email}</p>
                                                        <p style={S.detailHeading}>Reason for visit</p>
                                                        <p style={S.muted}>{a.reason || "Not provided"}</p>
                                                        {a.status !== "cancelled" && a.status !== "completed" && (
                                                            <button type="button" style={{ ...S.dangerBtn, marginTop: "10px" }}
                                                                disabled={cancelling === a.appointment_id} onClick={() => cancel(a)}>
                                                                {cancelling === a.appointment_id ? "Cancelling..." : "Cancel appointment"}
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p style={S.detailHeading}>Payment</p>
                                                        <p style={S.muted}>
                                                            Fee: {a.amount_paid != null ? money(a.amount_paid) : "No fee"}<br />
                                                            {a.razorpay_payment_id ? `Payment ID: ${a.razorpay_payment_id}` : "No online payment recorded"}<br />
                                                            Booked: {fmtDateTime(a.created_at)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td></tr>
                                        )}
                                    </FragmentRow>
                                );
                            })}
                            {rows.length === 0 && <tr><td colSpan={8} style={S.empty}>No appointments match.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
            </div>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Lab bookings                                                        */
/* ------------------------------------------------------------------ */
const NEXT_LAB = {
    confirmed: ["sample_collected", "Mark sample collected"],
    sample_collected: ["completed", "Mark completed"],
};

function LabsTab({ bookings, api, onBookingUpdated, flash }) {
    const [status, setStatus] = useState("all");
    const [page, setPage] = useState(1);
    const [busyId, setBusyId] = useState(null);

    const advance = async (b, next) => {
        setBusyId(b.booking_id);
        try {
            const { ok, body } = await api(`/admin/lab-bookings/${b.booking_id}/status`, {
                method: "PATCH",
                body: JSON.stringify({ status: next }),
            });
            if (ok) {
                onBookingUpdated({ ...b, ...body.booking });
                flash("success", body.message);
            } else {
                flash("error", body.message || "Could not update this booking.");
            }
        } catch (err) {
            flash("error", "Could not connect to server.");
        } finally {
            setBusyId(null);
        }
    };
    useEffect(() => { setPage(1); }, [status]);

    const rows = bookings.filter((b) => status === "all" || b.status === status);
    const view = paginate(rows, page);
    const stats = [["all", "Total"], ["assigned", "Needs scheduling"], ["confirmed", "Confirmed"], ["sample_collected", "Sample collected"], ["completed", "Completed"], ["cancelled", "Cancelled"]]
        .map(([key, label]) => ({ key, label, value: key === "all" ? bookings.length : bookings.filter((b) => b.status === key).length }));

    return (
        <>
            <PageTitle title="Lab Bookings" subtitle="Tests assigned by doctors and scheduled by patients." />
            <StatTiles items={stats} active={status} onPick={setStatus} />
            <div style={S.card}>
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead>
                            <tr>{["#", "Patient", "Test", "Assigned by", "Collection", "Status", "Payment", "Action"].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {view.pageItems.map((b) => (
                                <tr key={b.booking_id}>
                                    <td style={S.td}><strong>#{b.booking_id}</strong></td>
                                    <td style={S.td}>{b.patient_name}<br /><span style={S.muted}>{b.patient_email}</span></td>
                                    <td style={S.td}>{b.test_name}<br /><span style={S.muted}>{money(b.price)}</span></td>
                                    <td style={S.td}>{b.doctor_name ? `Dr. ${b.doctor_name}` : "—"}</td>
                                    <td style={S.td}>{b.preferred_date ? fmtDate(b.preferred_date) : "Not scheduled"}{b.address && <><br /><span style={S.muted}>{b.address}</span></>}</td>
                                    <td style={S.td}><Tag map={LAB_STATUS} value={b.status} /></td>
                                    <td style={S.td}><Tag map={APPT_PAYMENT} value={b.payment_status} /></td>
                                    <td style={S.td}>
                                        {NEXT_LAB[b.status] ? (
                                            <button
                                                style={S.primaryBtn}
                                                disabled={busyId === b.booking_id}
                                                onClick={() => advance(b, NEXT_LAB[b.status][0])}
                                            >
                                                {busyId === b.booking_id ? "Saving..." : NEXT_LAB[b.status][1]}
                                            </button>
                                        ) : (
                                            <span style={S.muted}>—</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && <tr><td colSpan={8} style={S.empty}>No lab bookings yet.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
            </div>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Doctors                                                             */
/* ------------------------------------------------------------------ */
function DoctorsTab({ doctors, api, reload, flash }) {
    const empty = { name: "", email: "", phone: "", password: "", specialty: "", city: "", consultation_fee: "" };
    const [form, setForm] = useState(null); // null = closed; has user_id when editing
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [page, setPage] = useState(1);
    useEffect(() => { setPage(1); }, [search, filter]);

    const active = doctors.filter((d) => d.is_active);
    const q = search.trim().toLowerCase();
    const rows = doctors.filter((d) =>
        (filter === "all" || (filter === "active") === Boolean(d.is_active)) &&
        (!q || [d.name, d.email, d.phone, d.specialty, d.city].some((v) => (v || "").toLowerCase().includes(q))));
    const view = paginate(rows, page);
    const editing = Boolean(form?.user_id);
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    // Sends a request, shows the result and refreshes the list.
    const send = async (path, options) => {
        try {
            const { ok, body } = await api(path, options);
            flash(ok ? "success" : "error", body.message || (ok ? "Done." : "Something went wrong."));
            if (ok) reload();
            return ok;
        } catch (err) {
            flash("error", "Could not connect to server.");
            return false;
        }
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        const ok = await send(editing ? `/admin/doctors/${form.user_id}` : "/admin/doctors",
            { method: editing ? "PUT" : "POST", body: JSON.stringify(form) });
        setSaving(false);
        if (ok) setForm(null);
    };

    const startEdit = (d) => {
        setForm({
            user_id: d.user_id, name: d.name, email: d.email, phone: d.phone,
            specialty: d.specialty || "", city: d.city || "", consultation_fee: d.consultation_fee ?? "",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const toggle = (d) => {
        const booked = d.upcoming_count > 0
            ? `\n\nThey have ${d.upcoming_count} upcoming appointment(s). These stay booked and patients are NOT told automatically.`
            : "";
        if (d.is_active && !window.confirm(`Disable Dr. ${d.name}? They won't be able to log in or be booked.${booked}`)) return;
        send(`/admin/doctors/${d.user_id}/status`, { method: "PATCH", body: JSON.stringify({ active: !d.is_active }) });
    };

    const remove = (d) => {
        if (!window.confirm(`Delete Dr. ${d.name}? This cannot be undone.`)) return;
        send(`/admin/doctors/${d.user_id}`, { method: "DELETE" });
    };

    return (
        <>
            <PageTitle title="Doctors" subtitle="Add, edit and manage doctor accounts."
                action={<button type="button" style={S.primaryBtn} onClick={() => setForm(empty)}>+ Add doctor</button>} />

            {form && (
                <form style={{ ...S.card, marginBottom: "20px" }} onSubmit={save}>
                    <p style={S.detailHeading}>{editing ? "Edit doctor" : "Add a doctor account"}</p>
                    <div style={S.formGrid}>
                        <Field label="Full name" name="name" value={form.name} onChange={change} required />
                        <Field label="Email" type="email" name="email" value={form.email} onChange={change} required />
                        <Field label="Phone (10 digits)" name="phone" value={form.phone} onChange={change} required pattern="\d{10}" />
                        {!editing && <Field label="Temporary password (min 6)" type="password" name="password" value={form.password} onChange={change} required minLength={6} autoComplete="new-password" />}
                        <Field label="Specialty" name="specialty" value={form.specialty} onChange={change} />
                        <Field label="City" name="city" value={form.city} onChange={change} />
                        {editing && <Field label="Consultation fee (₹)" type="number" min="0" step="0.01" name="consultation_fee" value={form.consultation_fee} onChange={change} />}
                    </div>
                    <div style={S.btnRow}>
                        <button style={S.primaryBtn} disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Create doctor"}</button>
                        <button type="button" style={S.ghostBtn} onClick={() => setForm(null)}>Cancel</button>
                    </div>
                </form>
            )}

            <StatTiles active={filter} onPick={setFilter} items={[
                { key: "all", label: "All doctors", value: doctors.length },
                { key: "active", label: "Active", value: active.length },
                { key: "disabled", label: "Disabled", value: doctors.length - active.length },
            ]} />

            <div style={S.card}>
                <div style={S.toolbar}>
                    <input style={{ ...S.input, maxWidth: "320px" }} placeholder="Search name, contact, specialty or city" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead><tr>{["Doctor", "Contact", "Specialty", "Fee", "Status", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr></thead>
                        <tbody>
                            {view.pageItems.map((d) => (
                                <tr key={d.user_id}>
                                    <td style={S.td}>
                                        <div style={S.nameCell}>
                                            <div style={S.avatar}>{d.name.charAt(0).toUpperCase()}</div>
                                            <div><strong>Dr. {d.name}</strong><br /><span style={S.muted}>Joined {fmtDate(d.created_at)}</span></div>
                                        </div>
                                    </td>
                                    <td style={S.td}>{d.email}<br /><span style={S.muted}>{d.phone}</span></td>
                                    <td style={S.td}>{d.specialty || <span style={S.muted}>Not set</span>}<br /><span style={S.muted}>{d.city || "City not set"}</span></td>
                                    <td style={S.td}>{d.consultation_fee != null ? money(d.consultation_fee) : "—"}</td>
                                    <td style={S.td}><Badge tone={d.is_active ? "green" : "red"}>{d.is_active ? "Active" : "Disabled"}</Badge></td>
                                    <td style={S.td}>
                                        <div style={S.actions}>
                                            <button type="button" style={S.ghostBtn} onClick={() => startEdit(d)}>Edit</button>
                                            <button type="button" style={S.ghostBtn} onClick={() => toggle(d)}>{d.is_active ? "Disable" : "Enable"}</button>
                                            <button type="button" style={S.dangerBtn} onClick={() => remove(d)}>Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && <tr><td colSpan={6} style={S.empty}>No doctors found.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
            </div>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Medicines                                                           */
/* ------------------------------------------------------------------ */
function MedicinesTab({ medicines, api, reload, flash }) {
    const empty = { name: "", category: "", pack: "", price: "" };
    const [form, setForm] = useState(null); // null = closed; has medicine_id when editing
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    useEffect(() => { setPage(1); }, [search]);

    const q = search.trim().toLowerCase();
    const rows = medicines.filter((m) => !q || m.name.toLowerCase().includes(q) || (m.category || "").toLowerCase().includes(q));
    const view = paginate(rows, page);
    const editing = Boolean(form?.medicine_id);
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const send = async (path, options) => {
        try {
            const { ok, body } = await api(path, options);
            flash(ok ? "success" : "error", body.message || (ok ? "Done." : "Something went wrong."));
            if (ok) reload();
            return ok;
        } catch (err) {
            flash("error", "Could not connect to server.");
            return false;
        }
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        const ok = await send(editing ? `/admin/medicines/${form.medicine_id}` : "/admin/medicines",
            { method: editing ? "PUT" : "POST", body: JSON.stringify(form) });
        setSaving(false);
        if (ok) setForm(null);
    };

    const startEdit = (m) => {
        setForm({ medicine_id: m.medicine_id, name: m.name, category: m.category || "", pack: m.pack || "", price: m.price });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const remove = (m) => {
        if (!window.confirm(`Delete "${m.name}" from the shop?`)) return;
        send(`/medicines/${m.medicine_id}`, { method: "DELETE" });
    };

    return (
        <>
            <PageTitle title="Medicines" subtitle={`${medicines.length} product${medicines.length === 1 ? "" : "s"} in the shop.`}
                action={<button type="button" style={S.primaryBtn} onClick={() => setForm(empty)}>+ Add medicine</button>} />

            {form && (
                <form style={{ ...S.card, marginBottom: "20px" }} onSubmit={save}>
                    <p style={S.detailHeading}>{editing ? "Edit medicine" : "Add a medicine"}</p>
                    <div style={S.formGrid}>
                        <Field label="Name" name="name" value={form.name} onChange={change} required />
                        <Field label="Category" name="category" value={form.category} onChange={change} required />
                        <Field label="Pack (e.g. 10 tablets)" name="pack" value={form.pack} onChange={change} required />
                        <Field label="Price (₹)" type="number" min="0.01" step="0.01" name="price" value={form.price} onChange={change} required />
                    </div>
                    <div style={S.btnRow}>
                        <button style={S.primaryBtn} disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Add medicine"}</button>
                        <button type="button" style={S.ghostBtn} onClick={() => setForm(null)}>Cancel</button>
                    </div>
                </form>
            )}

            <div style={S.card}>
                <div style={S.toolbar}>
                    <input style={{ ...S.input, maxWidth: "300px" }} placeholder="Search medicines" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div style={S.tableWrap}>
                    <table style={S.table}>
                        <thead><tr>{["Name", "Category", "Pack", "Price", "Added", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr></thead>
                        <tbody>
                            {view.pageItems.map((m) => (
                                <tr key={m.medicine_id}>
                                    <td style={S.td}><strong>{m.name}</strong></td>
                                    <td style={S.td}><Badge tone="blue">{m.category}</Badge></td>
                                    <td style={S.td}>{m.pack}</td>
                                    <td style={S.td}>{money(m.price)}</td>
                                    <td style={S.td}>{fmtDate(m.created_at)}</td>
                                    <td style={S.td}>
                                        <div style={S.actions}>
                                            <button type="button" style={S.ghostBtn} onClick={() => startEdit(m)}>Edit</button>
                                            <button type="button" style={S.dangerBtn} onClick={() => remove(m)}>Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && <tr><td colSpan={6} style={S.empty}>No medicines found.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
            </div>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* My account                                                          */
/* ------------------------------------------------------------------ */
function AccountTab({ api, flash }) {
    const empty = { current_password: "", new_password: "", confirm: "" };
    const [me, setMe] = useState(null);
    const [form, setForm] = useState(empty);
    const [saving, setSaving] = useState(false);
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    useEffect(() => {
        api("/me").then(({ ok, body }) => { if (ok) setMe(body.user); }).catch(() => {});
    }, [api]);

    const save = async (e) => {
        e.preventDefault();
        if (form.new_password !== form.confirm) return flash("error", "The new passwords don't match.");
        setSaving(true);
        try {
            const { ok, body } = await api("/change-password", { method: "POST", body: JSON.stringify(form) });
            flash(ok ? "success" : "error", body.message || "Could not change the password.");
            if (ok) setForm(empty);
        } catch (err) { flash("error", "Could not connect to server."); }
        finally { setSaving(false); }
    };

    return (
        <>
            <PageTitle title="My Account" subtitle="Your sign-in details." />
            <div style={S.accountGrid}>
                <div style={S.card}>
                    <p style={S.detailHeading}>Profile</p>
                    {me ? (
                        [["Name", me.name], ["Email", me.email], ["Phone", me.phone], ["Role", "Administrator"], ["Member since", fmtDate(me.created_at)]].map(([label, value]) => (
                            <div key={label} style={S.profileRow}><span style={S.muted}>{label}</span><strong>{value}</strong></div>
                        ))
                    ) : <p style={S.muted}>Loading...</p>}
                </div>
                <form style={S.card} onSubmit={save}>
                    <p style={S.detailHeading}>Change password</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        <Field label="Current password" type="password" name="current_password" value={form.current_password} onChange={change} required autoComplete="current-password" />
                        <Field label="New password (min 6)" type="password" name="new_password" value={form.new_password} onChange={change} required minLength={6} autoComplete="new-password" />
                        <Field label="Confirm new password" type="password" name="confirm" value={form.confirm} onChange={change} required minLength={6} autoComplete="new-password" />
                    </div>
                    <button style={{ ...S.primaryBtn, marginTop: "14px" }} disabled={saving}>{saving ? "Saving..." : "Change password"}</button>
                </form>
            </div>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Contact messages                                                    */
/* ------------------------------------------------------------------ */
function MessagesTab({ messages }) {
    const [page, setPage] = useState(1);
    const view = paginate(messages, page);
    return (
        <>
            <PageTitle title="Contact Messages" subtitle="Messages sent through the public Contact page." />
            {messages.length === 0 && <div style={S.card}><p style={S.empty}>No messages yet.</p></div>}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {view.pageItems.map((m) => (
                    <div key={m.message_id} style={S.card}>
                        <div style={S.msgTop}>
                            <div>
                                <strong>{m.name}</strong><br />
                                <a href={`mailto:${m.email}`} style={S.link}>{m.email}</a>
                            </div>
                            <span style={S.muted}>{fmtDateTime(m.created_at)}</span>
                        </div>
                        <p style={S.msgBody}>{m.message}</p>
                    </div>
                ))}
            </div>
            <Pagination page={view.page} totalPages={view.totalPages} total={view.total} onPageChange={setPage} scroll={false} />
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */
function OverviewTab({ attention, goTo }) {
    return (
        <>
            <PageTitle title="Overview" subtitle="Revenue, totals and what needs your attention today." />
            <div style={S.attentionRow}>
                {attention.map((a) => (
                    <button key={a.label} style={S.attention} onClick={() => goTo(a.tab)}>
                        <span style={{ ...S.attentionValue, color: a.value > 0 ? a.color : "#9CA3AF" }}>{a.value}</span>
                        <span style={S.attentionLabel}>{a.label}</span>
                    </button>
                ))}
            </div>
            <AdminAnalytics />
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Page shell                                                          */
/* ------------------------------------------------------------------ */
function AdminDashboard() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const requested = params.get("tab");
    const tab = NAV.some(([k]) => k === requested) ? requested : "overview";
    const adminName = localStorage.getItem("name") || "Admin";

    const [data, setData] = useState({ orders: [], appointments: [], doctors: [], medicines: [], labBookings: [], messages: [] });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [notice, setNotice] = useState(null);
    const noticeTimer = useRef(null);

    const flash = useCallback((type, text) => {
        setNotice({ type, text });
        clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 5000);
    }, []);
    useEffect(() => () => clearTimeout(noticeTimer.current), []);

    // One helper for every request: adds the token and ends the session on 401.
    const api = useCallback(async (path, options = {}) => {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) },
        });
        if (res.status === 401) {
            clearSession();
            navigate("/admin-login");
            throw new Error("Session expired");
        }
        const body = await res.json().catch(() => ({}));
        return { ok: res.ok, body };
    }, [navigate]);

    const loadAll = useCallback(async () => {
        const sources = {
            orders: ["/admin/orders", "orders"],
            appointments: ["/admin/appointments", "appointments"],
            doctors: ["/admin/doctors", "doctors"],
            medicines: ["/medicines", "medicines"],
            labBookings: ["/admin/lab-bookings", "bookings"],
            messages: ["/admin/contact-messages", "messages"],
        };
        const failed = [];
        const results = await Promise.all(
            Object.entries(sources).map(async ([key, [path, field]]) => {
                try {
                    const { ok, body } = await api(path);
                    if (!ok) { failed.push(key); return [key, null]; }
                    return [key, body[field] || []];
                } catch (err) { failed.push(key); return [key, null]; }
            })
        );
        setData((prev) => {
            const next = { ...prev };
            results.forEach(([k, v]) => { if (v) next[k] = v; });
            return next;
        });
        setLoadError(failed.length ? `Could not load: ${failed.join(", ")}.` : "");
        setLoading(false);
    }, [api]);

    useEffect(() => { loadAll(); }, [loadAll]);

    const patchOrder = (updated) =>
        setData((prev) => ({ ...prev, orders: prev.orders.map((o) => (o.order_id === updated.order_id ? updated : o)) }));

    const patchLab = (updated) =>
        setData((prev) => ({ ...prev, labBookings: prev.labBookings.map((b) => (b.booking_id === updated.booking_id ? updated : b)) }));

    const toShip = data.orders.filter((o) => o.status === "paid" && (o.fulfillment_status || "processing") === "processing").length;
    const inTransit = data.orders.filter((o) => ["shipped", "out_for_delivery"].includes(o.fulfillment_status) && o.status === "paid").length;
    const pendingAppts = data.appointments.filter((a) => a.status === "pending" && a.payment_status !== "created").length;
    const needsScheduling = data.labBookings.filter((b) => b.status === "assigned").length;

    const navBadge = { orders: toShip, appointments: pendingAppts };
    const goTo = (key) => setParams({ tab: key });

    const handleLogout = () => {
        clearSession();
        navigate("/admin-login");
    };

    return (
        <div className="app-shell" style={S.shell}>
            <aside className="app-sidebar" style={S.sidebar}>
                <div style={S.sidebarTop}>
                    <div style={S.avatar}>{adminName.charAt(0).toUpperCase()}</div>
                    <div style={{ minWidth: 0 }}>
                        <p style={S.sideName}>{adminName}</p>
                        <p style={S.sideSub}>Administrator</p>
                    </div>
                </div>
                <nav className="app-nav" style={S.nav}>
                    {NAV.map(([key, label]) => (
                        <button key={key} style={{ ...S.navItem, ...(tab === key ? S.navItemActive : {}) }} onClick={() => goTo(key)}>
                            <Icon name={key} />
                            <span style={{ flex: 1, textAlign: "left" }}>{label}</span>
                            {navBadge[key] > 0 && <span style={{ ...S.navBadge, ...(tab === key ? S.navBadgeActive : {}) }}>{navBadge[key]}</span>}
                        </button>
                    ))}
                </nav>
                <button style={S.logoutBtn} onClick={handleLogout}>
                    <Icon name="logout" />
                    <span>Logout</span>
                </button>
            </aside>

            <main className="app-main" style={S.main}>
                <div style={S.container}>
                    {notice && <div style={{ ...S.notice, ...(notice.type === "error" ? S.noticeError : S.noticeOk) }}>{notice.text}</div>}
                    {loadError && <div style={{ ...S.notice, ...S.noticeError }}>{loadError}</div>}

                    {loading ? (
                        <p style={S.muted}>Loading dashboard...</p>
                    ) : (
                        <>
                            {tab === "overview" && (
                                <OverviewTab
                                    goTo={goTo}
                                    attention={[
                                        { label: "Orders to ship", value: toShip, tab: "orders", color: "#DC2626" },
                                        { label: "Orders in transit", value: inTransit, tab: "orders", color: "#5B21B6" },
                                        { label: "Appointments awaiting doctor", value: pendingAppts, tab: "appointments", color: "#92400E" },
                                        { label: "Lab tests to schedule", value: needsScheduling, tab: "labs", color: "#075985" },
                                        { label: "Contact messages", value: data.messages.length, tab: "messages", color: "#0B5FA5" },
                                    ]}
                                />
                            )}
                            {tab === "doctors" && <DoctorsTab doctors={data.doctors} api={api} reload={loadAll} flash={flash} />}
                            {tab === "medicines" && <MedicinesTab medicines={data.medicines} api={api} reload={loadAll} flash={flash} />}
                            {tab === "orders" && <OrdersTab orders={data.orders} api={api} onOrderUpdated={patchOrder} flash={flash} />}
                            {tab === "appointments" && <AppointmentsTab appointments={data.appointments} api={api} reload={loadAll} flash={flash} />}
                            {tab === "labs" && <LabsTab bookings={data.labBookings} api={api} onBookingUpdated={patchLab} flash={flash} />}
                            {tab === "messages" && <MessagesTab messages={data.messages} />}
                            {tab === "account" && <AccountTab api={api} flash={flash} />}
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const S = {
    shell: { display: "flex", minHeight: "700px" },
    sidebar: { width: "230px", flexShrink: 0, background: "#fff", borderRight: "1px solid #E2E8F0", display: "flex", flexDirection: "column", padding: "18px 14px" },
    sidebarTop: { display: "flex", alignItems: "center", gap: "10px", padding: "10px", marginBottom: "18px" },
    avatar: { width: "38px", height: "38px", borderRadius: "50%", background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "15px", flexShrink: 0 },
    sideName: { margin: 0, fontWeight: 700, fontSize: "13.5px", color: "#1F2937" },
    sideSub: { margin: 0, fontSize: "11.5px", color: "#9CA3AF" },
    nav: { display: "flex", flexDirection: "column", gap: "4px", flex: 1 },
    navItem: { display: "flex", alignItems: "center", gap: "12px", padding: "11px 12px", borderRadius: "10px", color: "#374151", background: "none", border: "none", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
    navItemActive: { background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)", color: "#fff", boxShadow: "0 4px 10px rgba(11, 95, 165, 0.25)" },
    navBadge: { background: "#DC2626", color: "#fff", fontSize: "11px", fontWeight: 700, borderRadius: "10px", padding: "1px 7px", minWidth: "18px", textAlign: "center" },
    navBadgeActive: { background: "rgba(255,255,255,0.3)" },
    logoutBtn: { display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: "16px 12px 11px", color: "#DC2626", fontWeight: 600, fontSize: "13.5px", cursor: "pointer", marginTop: "12px", borderTop: "1px solid #F0F4F8", fontFamily: "inherit" },
    main: { flex: 1, minWidth: 0, background: "#F7F9FC" },
    container: { maxWidth: "1150px", margin: "0 auto", padding: "36px 28px 60px" },

    eyebrow: { margin: "0 0 6px", fontSize: "12px", fontWeight: 700, letterSpacing: "1px", color: "#4ca0ab" },
    title: { margin: 0, fontFamily: "'Poppins', sans-serif", fontSize: "28px", color: "#1F2937" },
    subtitle: { margin: "6px 0 0", fontSize: "14px", color: "#6B7280" },

    card: { background: "#fff", borderRadius: "16px", padding: "22px 24px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    toolbar: { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" },
    tableWrap: { overflowX: "auto" },
    table: { width: "100%", borderCollapse: "collapse", fontSize: "13.5px" },
    th: { textAlign: "left", padding: "10px 12px", fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "#6B7280", borderBottom: "2px solid #E2E8F0", whiteSpace: "nowrap" },
    td: { padding: "13px 12px", borderBottom: "1px solid #F0F4F8", color: "#1F2937", verticalAlign: "top", lineHeight: 1.5 },
    rowClickable: { cursor: "pointer" },
    detailCell: { padding: 0, borderBottom: "1px solid #E2E8F0", background: "#FAFBFD" },
    chevron: { color: "#9CA3AF", fontSize: "11px" },
    empty: { padding: "36px 12px", textAlign: "center", color: "#9CA3AF", fontSize: "14px" },
    muted: { color: "#6B7280", fontSize: "12.5px", margin: "4px 0" },
    link: { color: "#0B5FA5", fontSize: "13px", textDecoration: "none" },

    badge: { display: "inline-block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.4px", padding: "3px 10px", borderRadius: "12px", whiteSpace: "nowrap" },

    tiles: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "12px", marginBottom: "20px" },
    tile: { display: "flex", flexDirection: "column", gap: "4px", textAlign: "left", background: "#fff", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "14px 16px", fontFamily: "inherit" },
    tileActive: { borderColor: "#0B5FA5", boxShadow: "0 0 0 2px rgba(11, 95, 165, 0.15)" },
    tileValue: { fontSize: "22px", fontWeight: 700, color: "#1F2937", fontFamily: "'Poppins', sans-serif" },
    tileLabel: { fontSize: "12px", fontWeight: 600, color: "#6B7280" },

    attentionRow: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px", marginBottom: "26px" },
    attention: { display: "flex", flexDirection: "column", gap: "4px", textAlign: "left", background: "#fff", border: "1px solid #E2E8F0", borderRadius: "14px", padding: "16px 18px", cursor: "pointer", fontFamily: "inherit" },
    attentionValue: { fontSize: "26px", fontWeight: 700, fontFamily: "'Poppins', sans-serif" },
    attentionLabel: { fontSize: "12.5px", fontWeight: 600, color: "#6B7280" },

    detail: { padding: "20px 24px 24px" },
    timeline: { display: "flex", flexWrap: "wrap", gap: "10px 28px", marginBottom: "22px" },
    step: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "4px", minWidth: "110px" },
    dot: { width: "26px", height: "26px", borderRadius: "50%", background: "#E5E7EB", color: "#9CA3AF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 700 },
    dotDone: { background: "#1E7E42", color: "#fff" },
    stepLabel: { fontSize: "12.5px", fontWeight: 700 },
    stepTime: { fontSize: "11.5px", color: "#6B7280" },
    detailGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "28px" },
    detailHeading: { margin: "0 0 8px", fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "#4ca0ab" },
    itemRow: { display: "flex", justifyContent: "space-between", gap: "12px", padding: "5px 0", fontSize: "13.5px", borderBottom: "1px dashed #E5E7EB" },
    formRow: { display: "flex", gap: "10px", flexWrap: "wrap", margin: "10px 0" },
    formGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" },
    btnRow: { display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", marginTop: "10px" },

    input: { padding: "10px 12px", border: "1px solid #E2E8F0", borderRadius: "8px", fontSize: "13.5px", fontFamily: "inherit", boxSizing: "border-box", width: "100%", background: "#fff" },
    select: { padding: "10px 12px", border: "1px solid #E2E8F0", borderRadius: "8px", fontSize: "13.5px", fontFamily: "inherit", background: "#fff" },
    primaryBtn: { background: "#0B5FA5", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "20px", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
    dangerBtn: { background: "none", border: "1px solid #DC2626", color: "#DC2626", padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },

    pageHead: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "14px", marginBottom: "22px" },
    fieldLabel: { display: "block", fontSize: "12.5px", fontWeight: 600, color: "#374151" },
    actions: { display: "flex", gap: "8px", justifyContent: "flex-end", whiteSpace: "nowrap" },
    ghostBtn: { background: "#fff", border: "1px solid #CBD5E1", color: "#374151", padding: "6px 14px", borderRadius: "16px", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
    nameCell: { display: "flex", alignItems: "center", gap: "10px" },
    accountGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "20px", alignItems: "start" },
    profileRow: { display: "flex", justifyContent: "space-between", gap: "12px", padding: "10px 0", borderBottom: "1px solid #F0F4F8", fontSize: "13.5px", overflowWrap: "anywhere" },

    msgTop: { display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginBottom: "10px" },
    msgBody: { margin: 0, whiteSpace: "pre-wrap", color: "#374151", fontSize: "14px", lineHeight: 1.7 },

    notice: { padding: "12px 16px", borderRadius: "10px", fontSize: "13.5px", fontWeight: 600, marginBottom: "18px" },
    noticeOk: { background: "#E9F7EF", color: "#1E7E42" },
    noticeError: { background: "#FDECEC", color: "#B3261E" },
};

export default AdminDashboard;