// src/pages/MyOrders.js
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";

const statusStyles = {
    created: { background: "#FEF3C7", color: "#92400E", label: "Payment pending" },
    paid: { background: "#E9F7EF", color: "#1E7E42", label: "Paid" },
    failed: { background: "#FDECEC", color: "#B3261E", label: "Failed" },
};

const deliveryStyles = {
    processing: { background: "#E0F2FE", color: "#075985", label: "Preparing your order" },
    shipped: { background: "#EDE9FE", color: "#5B21B6", label: "Shipped" },
    out_for_delivery: { background: "#FEF3C7", color: "#92400E", label: "Out for delivery" },
    delivered: { background: "#E9F7EF", color: "#1E7E42", label: "Delivered" },
};

function MyOrders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);

    useEffect(() => {
        async function fetchOrders() {
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_BASE}/orders/my`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                
                const data = await res.json();

                if (res.ok) {
                    const safeOrders = (data.orders || []).map((order) => ({
                        ...order,
                        items: order.items || [],
                    }));
                    setOrders(safeOrders);

                } else {
                    setError(data.message || "Could not load your orders.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }

        fetchOrders();
    }, []);

    if (loading) {
        return (
            <PatientLayout active="orders">
                <div style={styles.centerWrap}>Loading your orders...</div>
            </PatientLayout>
        );
    }

    const view = paginate(orders, page);

    return (
        <PatientLayout active="orders">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>My Orders</h1>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}

                    {!error && orders.length === 0 && (
                        <div style={styles.emptyWrap}>
                            <p style={styles.emptyText}>You haven't placed any orders yet.</p>
                            <Link to="/medicines" style={styles.primaryBtn}>Browse Medicines</Link>
                        </div>
                    )}

                    <div style={styles.list}>
                        {view.pageItems.map((order) => {
                            const when = new Date(order.created_at);
                            const badge = statusStyles[order.status] || statusStyles.created;
                            const items = order.items || [];
                            const delivery = deliveryStyles[order.fulfillment_status] || deliveryStyles.processing;
                            const shortDate = (v) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

                            return (
                                <div key={order.order_id} style={styles.card}>
                                    <div style={styles.cardTop}>
                                        <div>
                                            <h3 style={styles.orderTitle}>Order #{order.order_id}</h3>
                                            <p style={styles.when}>
                                                {when.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
                                                {" · "}
                                                {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                            </p>
                                        </div>
                                        <span style={{ ...styles.badge, ...badge }}>{badge.label}</span>
                                    </div>

                                    {items.length > 0 ? (
                                        <div style={styles.itemsList}>
                                            {items.map((item) => (
                                                <div key={item.order_item_id} style={styles.itemRow}>
                                                    <span style={styles.itemName}>
                                                        {item.name} <span style={styles.itemQty}>× {item.quantity}</span>
                                                    </span>
                                                    <span style={styles.itemPrice}>₹{(item.price * item.quantity).toFixed(2)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div style={styles.itemsList}>
                                            <span style={{ color: "#9CA3AF", fontSize: "13px" }}>No items found for this order.</span>
                                        </div>
                                    )}

                                    {(() => {
                                        const subtotal = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
                                        const saved = subtotal - Number(order.total_amount);
                                        return saved > 0.009 ? (
                                            <div style={styles.savedRow}>
                                                <span>Member discount</span>
                                                <span>−₹{saved.toFixed(2)}</span>
                                            </div>
                                        ) : null;
                                    })()}

                                    {order.status === "paid" && (
                                        <div style={styles.deliveryRow}>
                                            <span style={{ ...styles.deliveryBadge, background: delivery.background, color: delivery.color }}>
                                                {delivery.label}
                                            </span>
                                            <span style={styles.deliveryMeta}>
                                                {order.fulfillment_status === "delivered" && order.delivered_at
                                                    ? `Delivered on ${shortDate(order.delivered_at)}`
                                                    : order.shipped_at
                                                    ? `Shipped on ${shortDate(order.shipped_at)}`
                                                    : ""}
                                                {order.tracking_number
                                                    ? ` · ${order.courier ? order.courier + " " : ""}Tracking: ${order.tracking_number}`
                                                    : ""}
                                            </span>
                                        </div>
                                    )}

                                    <div style={styles.totalRow}>
                                        <span style={styles.totalLabel}>Total</span>
                                        <span style={styles.totalValue}>₹{order.total_amount}</span>
                                    </div>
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
    container: { maxWidth: "700px", margin: "0 auto" },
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
        marginBottom: "24px",
    },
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
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "12px",
        marginBottom: "12px",
    },
    orderTitle: {
        margin: "0 0 4px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
    },
    when: { margin: 0, color: "#6B7280", fontSize: "13px" },
    badge: {
        fontSize: "11px",
        fontWeight: 700,
        textTransform: "uppercase",
        padding: "3px 10px",
        borderRadius: "12px",
        letterSpacing: "0.4px",
        whiteSpace: "nowrap",
    },
    itemsList: {
        borderTop: "1px solid #F0F4F8",
        borderBottom: "1px solid #F0F4F8",
        padding: "10px 0",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
    },
    itemRow: { display: "flex", justifyContent: "space-between", fontSize: "13.5px" },
    itemName: { color: "#374151" },
    itemQty: { color: "#9CA3AF", fontSize: "12.5px" },
    itemPrice: { color: "#374151", fontWeight: 600 },
    savedRow: {
        display: "flex",
        justifyContent: "space-between",
        padding: "8px 0 0",
        fontSize: "13.5px",
        color: "#1E7E42",
        fontWeight: 600,
    },
    deliveryRow: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flexWrap: "wrap",
        padding: "10px 0 0",
    },
    deliveryBadge: {
        fontSize: "11px",
        fontWeight: 700,
        textTransform: "uppercase",
        padding: "3px 10px",
        borderRadius: "12px",
        letterSpacing: "0.4px",
        whiteSpace: "nowrap",
    },
    deliveryMeta: { color: "#6B7280", fontSize: "12.5px" },
    totalRow: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: "10px",
    },
    totalLabel: { fontWeight: 600, fontSize: "14px", color: "#1F2937" },
    totalValue: { fontWeight: 700, fontSize: "16px", color: "#0B5FA5" },
};

export default MyOrders;