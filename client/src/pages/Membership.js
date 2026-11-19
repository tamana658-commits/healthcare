// src/pages/Membership.js
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "../config";

const benefits = [
    { icon: "🩺", title: "Free Doctor Consults", text: "Up to 3 free online consultations every month with any general physician." },
    { icon: "💊", title: "Medicine Discounts", text: "Flat 15% off on every medicine order, no minimum purchase required." },
    { icon: "⚡", title: "Priority Booking", text: "Skip the queue — members get first access to newly opened appointment slots." },
    { icon: "🧪", title: "Lab Test Savings", text: "Up to 20% off diagnostic and lab test bookings, once available in your city." },
];

const comparison = [
    { feature: "Doctor consultations", free: "Pay per visit", member: "3 free / month" },
    { feature: "Medicine discount", free: "—", member: "15% off every order" },
    { feature: "Appointment booking", free: "Standard queue", member: "Priority slots" },
    { feature: "Lab test discount", free: "—", member: "Up to 20% off" },
    { feature: "Support response time", free: "24–48 hrs", member: "Same day" },
];

const stats = [
    { number: "10,000+", label: "Active Members" },
    { number: "₹2,500", label: "Avg. Yearly Savings" },
    { number: "4.7", suffix: "★", label: "Member Rating" },
];

const reviews = [
    { name: "Ritu S.", city: "Delhi", rating: 5, text: "The free monthly consults alone have paid for the membership twice over." },
    { name: "Arjun M.", city: "Bengaluru", rating: 5, text: "Medicine discounts add up fast when you're ordering every month for family." },
    { name: "Priya K.", city: "Pune", rating: 4, text: "Booking a doctor used to take days. As a member I get same-week slots easily." },
];

const faqs = [
    { q: "Does membership auto-renew?", a: "No — membership runs for the period you paid for (a month or a year), and you'll pay again to continue once it ends. No surprise charges." },
    { q: "Can I cancel anytime?", a: "Yes, from My Membership. Since it's not auto-renewing, cancelling just means it won't be there to renew — you keep access until the period you already paid for ends." },
    { q: "Do unused free consults carry over?", a: "No, your 3 free consultations reset at the start of each billing period and don't roll over." },
    { q: "Does the discount apply to prescription medicines too?", a: "Yes, the 15% discount applies across your entire medicine order, prescription or otherwise." },
    { q: "When do lab test discounts start?", a: "Lab tests are launching soon on ApolloCare — the 20% member discount will apply automatically once available." },
];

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

// Only a PAID membership counts as live. 'created' (checkout started but never
// paid) used to be included, which trapped people in a loop: this page sent
// them to /my-membership, which offered only "See Membership Plans" — back
// here — so an abandoned checkout meant they could never buy.
const LIVE_STATUSES = ["active"];

function Membership() {
    const [billing, setBilling] = useState("monthly");
    const [openFaq, setOpenFaq] = useState(null);
    const [membership, setMembership] = useState(null);
    const [checkingStatus, setCheckingStatus] = useState(true);
    const [subscribing, setSubscribing] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const price = billing === "monthly" ? 199 : 1999;
    const priceSuffix = billing === "monthly" ? "/month" : "/year";
    const savingsNote = billing === "annual" ? "Save ₹389 vs monthly billing" : null;

    const isLoggedIn = Boolean(localStorage.getItem("token"));
    const isLiveMember = membership && LIVE_STATUSES.includes(membership.status);

    useEffect(() => {
        async function fetchMembership() {
            if (!isLoggedIn) {
                setCheckingStatus(false);
                return;
            }
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_BASE}/membership/my`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await res.json();
                if (res.ok) {
                    setMembership(data.membership);
                }
            } catch (err) {
                // Status check is a convenience, not critical — the join
                // flow below still safely rejects a duplicate subscribe
                // server-side even if this silently failed.
            } finally {
                setCheckingStatus(false);
            }
        }
        fetchMembership();
    }, [isLoggedIn]);

    const handleJoin = async () => {
        setError("");

        if (!isLoggedIn) {
            navigate("/login");
            return;
        }
        if (isLiveMember) {
            navigate("/my-membership");
            return;
        }

        setSubscribing(true);
        const token = localStorage.getItem("token");
        const name = localStorage.getItem("name");

        try {
            const createRes = await fetch(`${API_BASE}/membership/create-payment-order`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ billing_cycle: billing }),
            });
            const createData = await createRes.json();

            if (!createRes.ok) {
                setError(createData.message || "Could not start your payment.");
                setSubscribing(false);
                return;
            }

            const scriptLoaded = await loadRazorpayScript();
            if (!scriptLoaded) {
                setError("Could not load payment gateway. Check your internet connection.");
                setSubscribing(false);
                return;
            }

            // Plain one-time order checkout — same pattern as
            // Cart.js/BookLabTest.js. Membership renewal is manual: pay
            // again from this page once the current period runs out.
            const razorpayOptions = {
                key: createData.key_id,
                amount: createData.amount,
                currency: createData.currency,
                order_id: createData.razorpay_order_id,
                name: "ApolloCare",
                description: `ApolloCare Membership — ${billing}`,
                prefill: { name: name || "" },
                theme: { color: "#0B5FA5" },
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(`${API_BASE}/membership/verify-payment`, {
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
                            setError(verifyData.message || "Payment succeeded but we couldn't confirm your membership. Contact support.");
                            setSubscribing(false);
                            return;
                        }

                        navigate("/my-membership");
                    } catch (err) {
                        setError("Payment succeeded but we couldn't confirm your membership. Contact support.");
                    } finally {
                        setSubscribing(false);
                    }
                },
                modal: {
                    ondismiss: function () {
                        setSubscribing(false);
                    },
                },
            };

            const razorpayInstance = new window.Razorpay(razorpayOptions);
            razorpayInstance.open();
        } catch (err) {
            setError("Could not connect to server.");
            setSubscribing(false);
        }
    };

    const joinBtnLabel = !isLoggedIn
        ? "Log In to Join"
        : isLiveMember
        ? "Manage Membership"
        : subscribing
        ? "Processing..."
        : "Join Now";

    return (
        <div style={{ paddingBottom: "90px" }}>
            {/* --- Hero --- */}
            <section style={styles.hero}>
                <div style={styles.heroInner}>
                    <span style={styles.badge}>PREMIUM MEMBERSHIP</span>
                    <h1 style={styles.heroTitle}>Healthcare that pays you back</h1>
                    <p style={styles.heroSubtext}>
                        Free consultations, real discounts on medicine, and priority
                        booking — all for less than the price of a single visit.
                    </p>
                </div>
            </section>

            {/* --- Pricing card --- */}
            <section style={styles.pricingSection}>
                <div style={styles.pricingCard}>
                    <div style={styles.toggleRow}>
                        <button
                            onClick={() => setBilling("monthly")}
                            disabled={isLiveMember}
                            style={{ ...styles.toggleBtn, ...(billing === "monthly" ? styles.toggleBtnActive : {}) }}
                        >
                            Monthly
                        </button>
                        <button
                            onClick={() => setBilling("annual")}
                            disabled={isLiveMember}
                            style={{ ...styles.toggleBtn, ...(billing === "annual" ? styles.toggleBtnActive : {}) }}
                        >
                            Annual
                        </button>
                    </div>

                    <div style={styles.priceRow}>
                        <span style={styles.priceCurrency}>₹</span>
                        <span style={styles.priceNumber}>{price}</span>
                        <span style={styles.priceSuffix}>{priceSuffix}</span>
                    </div>
                    {savingsNote && <p style={styles.savingsNote}>{savingsNote}</p>}

                    {error && <p style={styles.errorText}>{error}</p>}

                    <button
                        style={styles.joinBtn}
                        onClick={handleJoin}
                        disabled={subscribing || checkingStatus}
                    >
                        {checkingStatus ? "Loading..." : joinBtnLabel}
                    </button>
                    <p style={styles.cancelNote}>
                        {isLiveMember ? "You're a member — manage billing anytime." : "Cancel anytime, no questions asked"}
                    </p>
                </div>
            </section>

            {/* --- Benefits grid --- */}
            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>What You Get</h2>
                <div style={styles.benefitsGrid}>
                    {benefits.map((b, i) => (
                        <div key={i} style={styles.benefitCard}>
                            <div style={styles.benefitIcon}>{b.icon}</div>
                            <h4 style={styles.benefitTitle}>{b.title}</h4>
                            <p style={styles.benefitText}>{b.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* --- Comparison table --- */}
            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Member vs. Standard</h2>
                <div style={styles.tableWrap}>
                    <table style={styles.table}>
                        <thead>
                            <tr>
                                <th style={styles.thFeature}>Feature</th>
                                <th style={styles.th}>Standard</th>
                                <th style={{ ...styles.th, ...styles.thMember }}>Member</th>
                            </tr>
                        </thead>
                        <tbody>
                            {comparison.map((row, i) => (
                                <tr key={i}>
                                    <td style={styles.tdFeature}>{row.feature}</td>
                                    <td style={styles.td}>{row.free}</td>
                                    <td style={{ ...styles.td, ...styles.tdMember }}>{row.member}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* --- Stats --- */}
            <section style={styles.statsSection}>
                <div style={styles.statsGrid}>
                    {stats.map((s, i) => (
                        <div key={i} style={styles.statItem}>
                            <h3 style={styles.statNumber}>
                                {s.number}
                                {s.suffix && <span style={styles.statSuffix}>{s.suffix}</span>}
                            </h3>
                            <p style={styles.statLabel}>{s.label}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* --- Reviews --- */}
            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>What Members Say</h2>
                <div style={styles.reviewsGrid}>
                    {reviews.map((r, i) => (
                        <div key={i} style={styles.reviewCard}>
                            <div style={styles.stars}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                            <p style={styles.reviewText}>"{r.text}"</p>
                            <p style={styles.reviewAuthor}>{r.name} · {r.city}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* --- FAQ accordion (same interaction pattern as MedicineInfo.js) --- */}
            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Frequently Asked Questions</h2>
                <div style={styles.faqWrap}>
                    {faqs.map((item, i) => (
                        <div key={i} style={styles.faqItem}>
                            <button style={styles.faqQuestion} onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                                <span>{item.q}</span>
                                <span style={styles.chevron}>{openFaq === i ? "▲" : "▼"}</span>
                            </button>
                            {openFaq === i && <p style={styles.faqAnswer}>{item.a}</p>}
                        </div>
                    ))}
                </div>
            </section>

            {/* --- Sticky join bar --- */}
            <div style={styles.stickyBar}>
                <span style={styles.stickyText}>
                    {isLiveMember ? "You're an ApolloCare Member" : `Join ApolloCare Membership — ₹${price}${priceSuffix}`}
                </span>
                <button style={styles.stickyBtn} onClick={handleJoin} disabled={subscribing || checkingStatus}>
                    {joinBtnLabel}
                </button>
            </div>
        </div>
    );
}

const styles = {
    hero: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        padding: "70px 40px 60px",
        textAlign: "center",
    },
    heroInner: { maxWidth: "700px", margin: "0 auto" },
    badge: {
        display: "inline-block",
        background: "rgba(255,255,255,0.18)",
        color: "#fff",
        fontSize: "12px",
        fontWeight: 700,
        letterSpacing: "1px",
        padding: "6px 16px",
        borderRadius: "20px",
        marginBottom: "18px",
    },
    heroTitle: {
        margin: "0 0 14px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "34px",
        color: "#fff",
    },
    heroSubtext: {
        color: "rgba(255,255,255,0.92)",
        fontSize: "15.5px",
        lineHeight: "1.7",
        margin: 0,
    },
    pricingSection: {
        display: "flex",
        justifyContent: "center",
        marginTop: "-40px",
        padding: "0 20px",
    },
    pricingCard: {
        background: "#fff",
        borderRadius: "18px",
        boxShadow: "0 12px 32px rgba(0,0,0,0.12)",
        padding: "28px 32px 24px",
        textAlign: "center",
        maxWidth: "360px",
        width: "100%",
    },
    toggleRow: {
        display: "flex",
        background: "#F3F4F6",
        borderRadius: "24px",
        padding: "4px",
        marginBottom: "20px",
    },
    toggleBtn: {
        flex: 1,
        background: "none",
        border: "none",
        padding: "9px 0",
        borderRadius: "20px",
        fontWeight: 600,
        fontSize: "13.5px",
        color: "#6B7280",
        cursor: "pointer",
    },
    toggleBtnActive: { background: "#0B5FA5", color: "#fff" },
    priceRow: { display: "flex", alignItems: "flex-end", justifyContent: "center", gap: "2px" },
    priceCurrency: { fontSize: "22px", fontWeight: 700, color: "#1F2937", marginBottom: "6px" },
    priceNumber: { fontSize: "48px", fontWeight: 700, color: "#1F2937", fontFamily: "'Poppins', sans-serif", lineHeight: 1 },
    priceSuffix: { fontSize: "15px", color: "#6B7280", marginBottom: "8px" },
    savingsNote: { color: "#1E7E42", fontSize: "13px", fontWeight: 600, marginTop: "6px" },
    errorText: { color: "#DC2626", fontSize: "13px", marginTop: "12px" },
    joinBtn: {
        width: "100%",
        marginTop: "24px",
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "14px",
        borderRadius: "12px",
        fontWeight: 700,
        fontSize: "15px",
        cursor: "pointer",
    },
    cancelNote: { color: "#9CA3AF", fontSize: "12.5px", marginTop: "10px" },

    section: { maxWidth: "1100px", margin: "60px auto", padding: "0 40px" },
    sectionTitle: {
        fontSize: "24px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "24px",
        textAlign: "center",
        color: "#1F2937",
    },

    benefitsGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "20px",
    },
    benefitCard: {
        border: "1px solid #E2E8F0",
        borderRadius: "14px",
        padding: "26px 22px",
        textAlign: "center",
        background: "#fff",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
    },
    benefitIcon: {
        width: "50px",
        height: "50px",
        borderRadius: "50%",
        background: "#e5f5f7",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "22px",
        margin: "0 auto 14px",
    },
    benefitTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#0B5FA5",
        margin: "0 0 8px",
    },
    benefitText: { color: "#6B7280", fontSize: "13.5px", lineHeight: "1.6", margin: 0 },

    tableWrap: {
        overflowX: "auto",
        background: "#fff",
        borderRadius: "14px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    },
    table: { width: "100%", borderCollapse: "collapse" },
    th: {
        padding: "14px 18px",
        fontSize: "13px",
        fontWeight: 700,
        color: "#6B7280",
        textAlign: "center",
        borderBottom: "2px solid #E2E8F0",
    },
    thFeature: {
        padding: "14px 18px",
        fontSize: "13px",
        fontWeight: 700,
        color: "#6B7280",
        textAlign: "left",
        borderBottom: "2px solid #E2E8F0",
    },
    thMember: { color: "#0B5FA5" },
    td: { padding: "14px 18px", fontSize: "13.5px", color: "#374151", textAlign: "center", borderBottom: "1px solid #F0F4F8" },
    tdFeature: { padding: "14px 18px", fontSize: "13.5px", color: "#1F2937", fontWeight: 600, borderBottom: "1px solid #F0F4F8" },
    tdMember: { color: "#0B5FA5", fontWeight: 700, background: "#F7FBFD" },

    statsSection: {
        background: "#F7F9FC",
        padding: "50px 40px",
    },
    statsGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        maxWidth: "700px",
        margin: "0 auto",
    },
    statItem: { textAlign: "center" },
    statNumber: {
        fontSize: "30px",
        color: "#4ca0ab",
        fontFamily: "'Poppins', sans-serif",
        margin: "0 0 4px",
    },
    statSuffix: {
        fontSize: "0.6em",
        verticalAlign: "middle",
        marginLeft: "2px",
    },
    statLabel: { fontSize: "13px", color: "#6B7280", margin: 0 },

    reviewsGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        gap: "18px",
    },
    reviewCard: {
        border: "1px solid #E2E8F0",
        borderRadius: "14px",
        padding: "22px",
        background: "#fff",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
    },
    stars: { color: "#F59E0B", fontSize: "15px", marginBottom: "10px", letterSpacing: "1px" },
    reviewText: {
        color: "#374151",
        fontSize: "14px",
        lineHeight: "1.7",
        margin: "0 0 12px",
        fontStyle: "italic",
    },
    reviewAuthor: { color: "#0B5FA5", fontWeight: 600, fontSize: "13px", margin: 0 },

    faqWrap: { maxWidth: "800px", margin: "0 auto" },
    faqItem: { borderBottom: "1px solid #E2E8F0", padding: "16px 0" },
    faqQuestion: {
        width: "100%",
        background: "none",
        border: "none",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "15px",
        fontWeight: 700,
        color: "#1F2937",
        cursor: "pointer",
        padding: 0,
        textAlign: "left",
    },
    chevron: { fontSize: "12px", color: "#6B7280", flexShrink: 0, marginLeft: "12px" },
    faqAnswer: { color: "#374151", fontSize: "14px", lineHeight: "1.8", marginTop: "10px" },

    stickyBar: {
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "#fff",
        borderTop: "1px solid #E2E8F0",
        boxShadow: "0 -2px 12px rgba(0,0,0,0.08)",
        padding: "16px 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "20px",
        flexWrap: "wrap",
        zIndex: 50,
    },
    stickyText: { fontWeight: 600, color: "#1F2937", fontSize: "14.5px" },
    stickyBtn: {
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "10px 26px",
        borderRadius: "24px",
        fontWeight: 700,
        fontSize: "14px",
        cursor: "pointer",
    },
};

export default Membership;