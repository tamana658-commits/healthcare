import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import PatientLayout from "../components/PatientLayout";
import Pagination, { paginate } from "../components/Pagination";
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

function Cart() {
    const { items, removeFromCart, updateQty, cartTotal, refreshCart } = useCart();
    const [placing, setPlacing] = useState(false);
    const [error, setError] = useState("");
    const [orderConfirmed, setOrderConfirmed] = useState(null);
    const [page, setPage] = useState(1);
    const [memberDiscount, setMemberDiscount] = useState(0);

    // Active members get a discount; the server applies it at checkout, this
    // only shows it. The percentage comes from the server.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API_BASE}/membership/my`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await res.json();
                if (!res.ok || cancelled) return;
                const m = data.membership;
                if (m && m.status === "active" && m.current_end && new Date(m.current_end) > new Date()) {
                    setMemberDiscount(Number(data.discount_percent) || 0);
                }
            } catch (err) {
                // Discount display is optional; checkout still applies it.
            }
        })();
        return () => { cancelled = true; };
    }, []);
    const navigate = useNavigate();

    const handleCheckout = async () => {
        const token = localStorage.getItem("token");
        const name = localStorage.getItem("name");
        if (!token) {
            navigate("/login");
            return;
        }

        setError("");
        setPlacing(true);

        try {
            const createRes = await fetch(`${API_BASE}/orders/create-payment-order`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({}),
            });

            const createData = await createRes.json();

            if (!createRes.ok) {
                setError(createData.message || "Could not start payment.");
                setPlacing(false);
                return;
            }

            const scriptLoaded = await loadRazorpayScript();
            if (!scriptLoaded) {
                setError("Could not load payment gateway. Check your internet connection.");
                setPlacing(false);
                return;
            }

            const razorpayOptions = {
                key: createData.key_id,
                amount: createData.amount,
                currency: createData.currency,
                name: "ApolloCare",
                description: "Medicine order",
                order_id: createData.razorpay_order_id,
                prefill: { name: name || "" },
                theme: { color: "#4ca0ab" },
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(`${API_BASE}/orders/verify-payment`, {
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
                            setError(verifyData.message || "Payment succeeded but order could not be placed. Contact support.");
                            setPlacing(false);
                            return;
                        }

                        setOrderConfirmed(verifyData);
                        await refreshCart();

                    } catch (err) {
                        setError("Payment succeeded but we could not confirm your order. Contact support.");
                    } finally {
                        setPlacing(false);
                    }
                },
                modal: {
                    ondismiss: function () {
                        setPlacing(false);
                    },
                },
            };

            const razorpayInstance = new window.Razorpay(razorpayOptions);
            razorpayInstance.open();
        } catch (err) {
            setError("Could not connect to server.");
            setPlacing(false);
        }
    };

    if (orderConfirmed) {
        return (
            <PatientLayout active="cart">
                <div style={styles.emptyWrapper}>
                    <h2 style={styles.emptyTitle}>Order Placed Successfully</h2>
                    <p style={styles.emptyText}>
                        Order #{orderConfirmed.order_id} confirmed — total ₹{orderConfirmed.total_amount}
                    </p>
                    <Link to="/medicines" style={styles.shopBtn}>Continue Shopping</Link>
                </div>
            </PatientLayout>
        );
    }

    if (items.length === 0) {
        return (
            <PatientLayout active="cart">
                <div style={styles.emptyWrapper}>
                    <h2 style={styles.emptyTitle}>Your cart is empty</h2>
                    <p style={styles.emptyText}>Add some medicines to get started.</p>
                    <Link to="/medicines" style={styles.shopBtn}>Browse Medicines</Link>
                </div>
            </PatientLayout>
        );
    }

    // Show 10 items at a time. The TOTAL below is still worked out from every
    // item in the cart (cartTotal comes from the cart itself), not just the
    // ten on screen, and checkout always buys the whole cart.
    const view = paginate(items, page);
    const payable = Math.round(cartTotal * (100 - memberDiscount)) / 100;
    const saved = Math.round((cartTotal - payable) * 100) / 100;

    return (
        <PatientLayout active="cart">
            <div style={styles.container}>
                <h1 style={styles.heading}>Your Cart</h1>

                {error && <p style={{ color: "red", marginBottom: "16px" }}>{error}</p>}

                <div style={styles.list}>
                    {view.pageItems.map((item) => (
                        <div key={item.id} style={styles.item}>
                            <div style={styles.imageBox}>💊</div>
                            <div style={{ flex: 1 }}>
                                <h4 style={styles.name}>{item.name}</h4>
                                <p style={styles.price}>₹{item.price}</p>
                            </div>
                            <div style={styles.qtyBox}>
                                <button
                                    style={styles.qtyBtn}
                                    onClick={() => updateQty(item.id, item.qty - 1)}
                                >
                                    −
                                </button>
                                <span style={styles.qtyValue}>{item.qty}</span>
                                <button
                                    style={styles.qtyBtn}
                                    onClick={() => updateQty(item.id, item.qty + 1)}
                                >
                                    +
                                </button>
                            </div>
                            <button
                                style={styles.removeBtn}
                                onClick={() => removeFromCart(item.id)}
                            >
                                Remove
                            </button>
                        </div>
                    ))}
                </div>

                <Pagination
                    page={view.page}
                    totalPages={view.totalPages}
                    total={view.total}
                    onPageChange={setPage}
                />

                <div style={styles.summary}>
                    <div style={styles.summaryCol}>
                        {memberDiscount > 0 && (
                            <>
                                <div style={styles.summaryLine}>
                                    <span>Subtotal</span>
                                    <span>₹{cartTotal}</span>
                                </div>
                                <div style={{ ...styles.summaryLine, color: "#1E7E42" }}>
                                    <span>Member discount ({memberDiscount}%)</span>
                                    <span>−₹{saved.toFixed(2)}</span>
                                </div>
                            </>
                        )}
                        <div style={styles.summaryLine}>
                            <span style={styles.totalLabel}>
                                Total{view.total > 1 ? ` (${view.total} items)` : ""}
                            </span>
                            <span style={styles.totalValue}>
                                ₹{memberDiscount > 0 ? payable.toFixed(2) : cartTotal}
                            </span>
                        </div>
                    </div>
                </div>

                <button
                    style={styles.checkoutBtn}
                    onClick={handleCheckout}
                    disabled={placing}
                >
                    {placing ? "Processing..." : "Proceed to Checkout"}
                </button>
            </div>
        </PatientLayout>
    );
}

const styles = {
    container: {
        maxWidth: "800px",
        margin: "40px auto",
        padding: "0 40px",
        minHeight: "45vh",
    },
    heading: { fontSize: "26px", fontFamily: "'Poppins', sans-serif", marginBottom: "24px" },
    list: { display: "flex", flexDirection: "column", gap: "14px", marginBottom: "24px" },
    item: {
        display: "flex",
        alignItems: "center",
        gap: "16px",
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "16px",
    },
    imageBox: {
        width: "50px",
        height: "50px",
        borderRadius: "8px",
        background: "#F0F4F8",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "22px",
        flexShrink: 0,
    },
    name: { margin: "0 0 4px", fontFamily: "'Poppins', sans-serif", fontSize: "15px" },
    price: { margin: 0, color: "#4ca0ab", fontWeight: 700, fontSize: "14px" },
    qtyBox: { display: "flex", alignItems: "center", gap: "10px" },
    qtyBtn: {
        width: "28px",
        height: "28px",
        borderRadius: "6px",
        border: "1px solid #E2E8F0",
        background: "#F7F9FC",
        fontWeight: 700,
        cursor: "pointer",
    },
    qtyValue: { fontWeight: 600, minWidth: "16px", textAlign: "center" },
    removeBtn: {
        background: "none",
        border: "none",
        color: "#DC2626",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    summary: {
        display: "flex",
        justifyContent: "space-between",
        padding: "16px 0",
        borderTop: "1px solid #E2E8F0",
        marginTop: "24px",
        marginBottom: "20px",
    },
    summaryCol: { display: "flex", flexDirection: "column", gap: "8px", width: "100%" },
    summaryLine: { display: "flex", justifyContent: "space-between", fontSize: "14px" },
    totalLabel: { fontWeight: 600, fontSize: "16px" },
    totalValue: { fontWeight: 700, fontSize: "18px", color: "#1F2937" },
    checkoutBtn: {
        width: "100%",
        background: "#4ca0ab",
        color: "#fff",
        border: "none",
        padding: "14px",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "15px",
        cursor: "pointer",
    },
    emptyWrapper: {
        textAlign: "center",
        padding: "60px 40px",
        minHeight: "50vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
    },
    emptyTitle: { fontFamily: "'Poppins', sans-serif", fontSize: "22px", marginBottom: "8px" },
    emptyText: { color: "#6B7280", marginBottom: "20px" },
    shopBtn: {
        display: "inline-block",
        background: "#4ca0ab",
        color: "#fff",
        padding: "12px 28px",
        borderRadius: "8px",
        fontWeight: 600,
        textDecoration: "none",
    },
};

export default Cart;