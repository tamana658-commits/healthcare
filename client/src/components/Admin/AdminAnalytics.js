// src/components/Admin/AdminAnalytics.js
import { useState, useEffect } from "react";
import { API_BASE } from "../../config";
import { StackedBarChart, DonutChart } from "./Charts";

const SOURCES = [
    { key: "appointments", name: "Appointments", color: "#0B5FA5" },
    { key: "orders", name: "Medicine orders", color: "#4ca0ab" },
    { key: "labTests", name: "Lab tests", color: "#F59E0B" },
];

const APPT_STATUS = [
    { key: "pending", label: "Pending", color: "#F59E0B" },
    { key: "confirmed", label: "Confirmed", color: "#0B5FA5" },
    { key: "completed", label: "Completed", color: "#10B981" },
    { key: "cancelled", label: "Cancelled", color: "#EF4444" },
];

// Paid money per month (last 12 months), by source. Refunded and unpaid
// bookings are left out, the same rule the totals above follow.
export function buildMonthly({ orders, appointments, labBookings }, now = new Date()) {
    const months = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
            key: `${d.getFullYear()}-${d.getMonth()}`,
            label: d.toLocaleString("en-IN", { month: "short" }),
            month: d.toLocaleString("en-IN", { month: "long", year: "numeric" }),
            appointments: 0,
            orders: 0,
            labTests: 0,
        });
    }
    const add = (date, field, amount) => {
        if (!date) return;
        const d = new Date(date);
        const month = months.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (month) month[field] += Number(amount) || 0;
    };
    appointments.filter((a) => a.payment_status === "paid").forEach((a) => add(a.created_at, "appointments", a.amount_paid));
    orders.filter((o) => o.status === "paid").forEach((o) => add(o.paid_at || o.created_at, "orders", o.total_amount));
    labBookings.filter((b) => b.payment_status === "paid").forEach((b) => add(b.created_at, "labTests", b.price));
    return months;
}

function AdminAnalytics() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    // The detailed lists behind the charts.
    const [lists, setLists] = useState({ orders: [], appointments: [], labBookings: [], loaded: false, failed: false });

    // Loads the three admin lists once, for the charts and reports below.
    useEffect(() => {
        async function loadLists() {
            const token = localStorage.getItem("token");
            const get = async (path, key) => {
                const res = await fetch(`${API_BASE}/admin/${path}`, { headers: { Authorization: `Bearer ${token}` } });
                if (!res.ok) throw new Error("failed");
                return (await res.json())[key] || [];
            };
            try {
                const [orders, appointments, labBookings] = await Promise.all([
                    get("orders", "orders"),
                    get("appointments", "appointments"),
                    get("lab-bookings", "bookings"),
                ]);
                setLists({ orders, appointments, labBookings, loaded: true, failed: false });
            } catch (err) {
                setLists((prev) => ({ ...prev, loaded: true, failed: true }));
            }
        }
        loadLists();
    }, []);

    useEffect(() => {
        async function fetchAnalytics() {
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_BASE}/admin/analytics`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const result = await res.json();

                if (res.ok) {
                    setData(result);
                } else {
                    setError(result.message || "Could not load analytics.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }
        fetchAnalytics();
    }, []);

    if (loading) {
        return <p style={styles.centerText}>Loading analytics...</p>;
    }
    if (error) {
        return <p style={{ ...styles.centerText, color: "#DC2626" }}>{error}</p>;
    }
    if (!data) return null;

    if (!data.revenue || !data.counts) {
        return (
            <p style={{ ...styles.centerText, color: "#DC2626" }}>
                Analytics data came back in an unexpected format. Try restarting
                the backend server, then refresh this page.
            </p>
        );
    }

    const { revenue, counts } = data;
    const formatMoney = (n) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

    // ---- numbers behind the charts and reports ----
    const monthlyAll = buildMonthly(lists);
    const monthly = monthlyAll.slice(-6).map((m) => ({
        label: m.label,
        parts: SOURCES.map((src) => ({ name: src.name, color: src.color, value: m[src.key] })),
    }));
    const sourceTotals = [
        { label: "Appointments", value: revenue.appointments || 0, color: SOURCES[0].color },
        { label: "Medicine orders", value: revenue.orders || 0, color: SOURCES[1].color },
        { label: "Lab tests", value: revenue.labTests || 0, color: SOURCES[2].color },
    ];
    const statusData = APPT_STATUS.map((st) => ({
        label: st.label,
        color: st.color,
        value: lists.appointments.filter((a) => a.status === st.key).length,
    }));

    return (
        <div>
            {/* CHANGED — Total Revenue is now a single full-width banner
                instead of a 4th card squeezed into the same row as the
                three category breakdowns. Reads as "the headline number,
                then the breakdown," rather than four same-sized boxes
                competing for attention. */}
            <div style={styles.totalBanner}>
                <span style={styles.totalLabel}>Total Revenue</span>
                <span style={styles.totalValue}>{formatMoney(revenue.total)}</span>
                <span style={styles.totalSub}>Appointments + medicine orders + lab tests, combined</span>
            </div>

            <div style={styles.revenueGrid}>
                <div style={styles.revenueCard}>
                    <span style={styles.revenueLabel}>Appointment Revenue</span>
                    <span style={styles.revenueValue}>{formatMoney(revenue.appointments)}</span>
                    <span style={styles.revenueSub}>{counts.paidAppointments ?? 0} paid appointments</span>
                </div>
                <div style={styles.revenueCard}>
                    <span style={styles.revenueLabel}>Medicine Order Revenue</span>
                    <span style={styles.revenueValue}>{formatMoney(revenue.orders)}</span>
                    <span style={styles.revenueSub}>{counts.paidOrders ?? 0} paid orders</span>
                </div>
                <div style={styles.revenueCard}>
                    <span style={styles.revenueLabel}>Lab Test Revenue</span>
                    <span style={styles.revenueValue}>{formatMoney(revenue.labTests)}</span>
                    <span style={styles.revenueSub}>{counts.paidLabBookings ?? 0} paid bookings</span>
                </div>
            </div>

            <div style={styles.divider} />

            <h3 style={styles.sectionTitle}>At a Glance</h3>
            <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Total Orders</span>
                    <span style={styles.statValue}>{counts.totalOrders ?? 0}</span>
                </div>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Total Appointments</span>
                    <span style={styles.statValue}>{counts.totalAppointments ?? 0}</span>
                </div>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Total Lab Tests</span>
                    <span style={styles.statValue}>{counts.totalLabTests ?? 0}</span>
                </div>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Total Doctors</span>
                    <span style={styles.statValue}>{counts.totalDoctors ?? 0}</span>
                </div>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Total Patients</span>
                    <span style={styles.statValue}>{counts.totalPatients ?? 0}</span>
                </div>
                <div style={styles.statCard}>
                    <span style={styles.statLabel}>Medicines Listed</span>
                    <span style={styles.statValue}>{counts.totalMedicines ?? 0}</span>
                </div>
            </div>

            <div style={styles.divider} />

            <h3 style={styles.sectionTitle}>Charts</h3>
            {lists.failed && <p style={styles.note}>Some chart data could not be loaded. Refresh the page to try again.</p>}
            <div style={styles.chartGrid}>
                <div style={{ ...styles.chartCard, gridColumn: "1 / -1" }}>
                    <h4 style={styles.chartTitle}>Revenue, last 6 months</h4>
                    <p style={styles.chartSub}>Paid appointments, medicine orders and lab tests (refunds not counted)</p>
                    <StackedBarChart data={monthly} ariaLabel="Monthly revenue by source for the last six months" />
                    <div style={styles.legendRow}>
                        {SOURCES.map((src) => (
                            <span key={src.key} style={styles.legendItem}>
                                <span style={{ ...styles.legendDot, background: src.color }} /> {src.name}
                            </span>
                        ))}
                    </div>
                </div>
                <div style={styles.chartCard}>
                    <h4 style={styles.chartTitle}>Revenue by source</h4>
                    <p style={styles.chartSub}>All time</p>
                    <DonutChart
                        data={sourceTotals}
                        centerValue={formatMoney(revenue.total)}
                        centerLabel="total"
                        ariaLabel="Revenue split between appointments, orders and lab tests"
                        format={formatMoney}
                    />
                </div>
                <div style={styles.chartCard}>
                    <h4 style={styles.chartTitle}>Appointments by status</h4>
                    <p style={styles.chartSub}>{lists.appointments.length} in total</p>
                    <DonutChart
                        data={statusData}
                        centerValue={lists.appointments.length}
                        centerLabel="appointments"
                        ariaLabel="Appointments grouped by status"
                    />
                </div>
            </div>

            <div style={styles.divider} />

            <div className="no-print">
                <h3 style={styles.sectionTitle}>Report</h3>
                <p style={styles.note}>Print this page to keep a copy of the charts and numbers.</p>
                <button type="button" style={styles.printBtn} onClick={() => window.print()}>Print report</button>
            </div>
        </div>
    );
}

const styles = {
    centerText: { color: "#6B7280", fontSize: "14px", padding: "20px 0" },

    // NEW — full-width hero banner for the total figure.
    totalBanner: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        borderRadius: "18px",
        padding: "32px 36px",
        boxShadow: "0 10px 28px rgba(11, 95, 165, 0.22)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        marginBottom: "28px",
    },
    totalLabel: {
        fontSize: "13.5px",
        color: "rgba(255,255,255,0.85)",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.6px",
    },
    totalValue: {
        fontSize: "38px",
        fontWeight: 700,
        color: "#fff",
        fontFamily: "'Poppins', sans-serif",
        lineHeight: 1.15,
    },
    totalSub: { fontSize: "13px", color: "rgba(255,255,255,0.8)" },

    // CHANGED — was minmax(220px,1fr) with 4 items; now exactly 3
    // category cards with more room to breathe, larger gap.
    revenueGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        gap: "20px",
        marginBottom: "8px",
    },
    revenueCard: {
        background: "#fff",
        borderRadius: "16px",
        padding: "24px 26px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
    },
    revenueLabel: { fontSize: "13px", color: "#6B7280", fontWeight: 600 },
    revenueValue: {
        fontSize: "27px",
        fontWeight: 700,
        color: "#1F2937",
        fontFamily: "'Poppins', sans-serif",
    },
    revenueSub: { fontSize: "12.5px", color: "#9CA3AF" },

    divider: {
        borderTop: "1px solid #E2E8F0",
        margin: "32px 0 28px",
    },

    sectionTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
        margin: "0 0 16px",
    },
    // CHANGED — wider minimum (180px vs 160px) so 6 stat cards don't
    // squeeze into a cramped 5-6 per row on medium screens; more gap.
    statsGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
        gap: "18px",
    },
    statCard: {
        background: "#fff",
        borderRadius: "14px",
        padding: "20px 22px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
    },
    statLabel: {
        fontSize: "12.5px",
        color: "#6B7280",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.4px",
    },
    statValue: {
        fontSize: "24px",
        fontWeight: 700,
        color: "#1F2937",
        fontFamily: "'Poppins', sans-serif",
    },

    // ---- charts and reports ----
    note: { color: "#6B7280", fontSize: "13px", margin: "0 0 14px" },
    chartGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px" },
    chartCard: { background: "#fff", borderRadius: "16px", padding: "20px 22px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)", minWidth: 0 },
    chartTitle: { margin: "0 0 2px", fontFamily: "'Poppins', sans-serif", fontSize: "15px", color: "#1F2937" },
    chartSub: { margin: "0 0 14px", color: "#9CA3AF", fontSize: "12.5px" },
    legendRow: { display: "flex", gap: "18px", flexWrap: "wrap", marginTop: "10px" },
    legendItem: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#6B7280" },
    legendDot: { width: "10px", height: "10px", borderRadius: "3px", display: "inline-block" },
    printBtn: { background: "#0B5FA5", color: "#fff", border: "1px solid #0B5FA5", padding: "9px 18px", borderRadius: "20px", fontSize: "13px", fontWeight: 600, cursor: "pointer" },
};

export default AdminAnalytics;