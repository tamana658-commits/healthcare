// src/pages/BookLabTest.js
import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import PatientLayout from "../components/PatientLayout";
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

function BookLabTest() {
    const { testId } = useParams();
    const navigate = useNavigate();

    const [test, setTest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [placing, setPlacing] = useState(false);
    const [confirmed, setConfirmed] = useState(null);

    const [form, setForm] = useState({
        preferred_date: "",
        address: "",
        phone: "",
    });

    // The catalog endpoint returns every test, so we find this one by id
    // rather than needing a separate "get one test" route.
    useEffect(() => {
        async function fetchTest() {
            try {
                const res = await fetch(`${API_BASE}/lab-tests`);
                const data = await res.json();
                if (res.ok) {
                    const found = data.tests.find((t) => String(t.test_id) === String(testId));
                    if (found) {
                        setTest(found);
                    } else {
                        setError("This lab test could not be found.");
                    }
                } else {
                    setError(data.message || "Could not load this lab test.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }
        fetchTest();
    }, [testId]);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleBook = async (e) => {
        e.preventDefault();
        setError("");

        if (form.phone && !/^\d{10}$/.test(form.phone)) {
            setError("Phone number must be exactly 10 digits.");
            return;
        }

        setPlacing(true);
        const token = localStorage.getItem("token");
        const name = localStorage.getItem("name");

        try {
            const createRes = await fetch(`${API_BASE}/lab-bookings/create-payment-order`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    test_id: testId,
                    preferred_date: form.preferred_date,
                    address: form.address,
                    phone: form.phone,
                }),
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
                description: test ? `${test.name} — home sample collection` : "Lab test booking",
                order_id: createData.razorpay_order_id,
                prefill: { name: name || "", contact: form.phone },
                theme: { color: "#4ca0ab" },
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(`${API_BASE}/lab-bookings/verify-payment`, {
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
                            setPlacing(false);
                            return;
                        }

                        setConfirmed(verifyData.booking);
                    } catch (err) {
                        setError("Payment succeeded but we could not confirm your booking. Contact support.");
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

    if (loading) {
        return (
            <PatientLayout active="">
                <div style={styles.centerWrap}>Loading...</div>
            </PatientLayout>
        );
    }

    if (confirmed) {
        return (
            <PatientLayout active="">
                <div style={styles.centerWrap}>
                    <h2 style={styles.confirmTitle}>Booking Confirmed</h2>
                    <p style={styles.confirmText}>
                        {confirmed.test_name} — sample collection on{" "}
                        {new Date(confirmed.preferred_date).toLocaleDateString(undefined, {
                            weekday: "long", year: "numeric", month: "long", day: "numeric",
                        })}
                    </p>
                    <p style={styles.confirmSub}>
                        Our team will call you at {confirmed.phone} to confirm a pickup time.
                    </p>
                    <Link to="/my-lab-bookings" style={styles.primaryBtn}>View My Bookings</Link>
                </div>
            </PatientLayout>
        );
    }

    if (error && !test) {
        return (
            <PatientLayout active="">
                <div style={styles.centerWrap}>
                    <p style={{ color: "#DC2626" }}>{error}</p>
                    <Link to="/lab-tests" style={styles.backLink}>← Back to Lab Tests</Link>
                </div>
            </PatientLayout>
        );
    }

    // Earliest bookable date is tomorrow — same-day collection isn't
    // realistic to promise, and the backend already rejects a date in
    // the past, so this just keeps the date picker consistent with that.
    const minDate = new Date();
    minDate.setDate(minDate.getDate() + 1);
    const minDateStr = minDate.toISOString().slice(0, 10);

    return (
        <PatientLayout active="">
            <div style={styles.page}>
                <div style={styles.container}>
                    <Link to="/lab-tests" style={styles.backLink}>← Back to Lab Tests</Link>

                    <div style={styles.testCard}>
                        <h1 style={styles.testName}>{test.name}</h1>
                        <p style={styles.testMeta}>{test.category} · {test.sample_type} sample · {test.report_time}</p>
                        {test.description && <p style={styles.testDesc}>{test.description}</p>}
                        <p style={styles.priceTag}>₹{test.price}</p>
                    </div>

                    {error && <p style={{ color: "#DC2626" }}>{error}</p>}

                    <form onSubmit={handleBook} style={styles.formCard}>
                        <h3 style={styles.formTitle}>Schedule Home Collection</h3>

                        <label style={styles.label}>Preferred Date</label>
                        <input
                            type="date"
                            name="preferred_date"
                            value={form.preferred_date}
                            onChange={handleChange}
                            min={minDateStr}
                            required
                            style={styles.input}
                        />

                        <label style={styles.label}>Collection Address</label>
                        <textarea
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            placeholder="House/flat no., street, area, city, pincode"
                            rows={3}
                            required
                            style={styles.textarea}
                        />

                        <label style={styles.label}>Contact Phone</label>
                        <input
                            type="text"
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="10-digit mobile number"
                            required
                            style={styles.input}
                        />

                        <button type="submit" disabled={placing} style={styles.payBtn}>
                            {placing ? "Processing..." : `Pay ₹${test.price} & Confirm Booking`}
                        </button>
                    </form>
                </div>
            </div>
        </PatientLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 20px" },
    container: { maxWidth: "560px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    backLink: {
        display: "inline-block",
        color: "#0B5FA5",
        fontSize: "14px",
        fontWeight: 600,
        textDecoration: "none",
        marginBottom: "20px",
    },
    testCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "20px 24px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        marginBottom: "20px",
    },
    testName: {
        margin: "0 0 6px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "20px",
        color: "#1F2937",
    },
    testMeta: { margin: "0 0 10px", color: "#4ca0ab", fontSize: "13px", fontWeight: 600 },
    testDesc: { margin: "0 0 12px", color: "#6B7280", fontSize: "13.5px", lineHeight: "1.6" },
    priceTag: { margin: 0, color: "#0B5FA5", fontWeight: 700, fontSize: "20px" },
    formCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "24px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        display: "flex",
        flexDirection: "column",
    },
    formTitle: {
        margin: "0 0 16px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
    },
    label: { fontSize: "13px", fontWeight: 600, color: "#1F2937", marginBottom: "6px", marginTop: "14px" },
    input: {
        width: "100%",
        padding: "10px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        boxSizing: "border-box",
        fontFamily: "inherit",
    },
    textarea: {
        width: "100%",
        padding: "10px 12px",
        border: "1px solid #E2E8F0",
        borderRadius: "8px",
        fontSize: "14px",
        boxSizing: "border-box",
        fontFamily: "inherit",
        resize: "vertical",
    },
    payBtn: {
        marginTop: "24px",
        padding: "13px",
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "15px",
        cursor: "pointer",
    },
    confirmTitle: { fontFamily: "'Poppins', sans-serif", fontSize: "22px", color: "#1F2937", marginBottom: "10px" },
    confirmText: { color: "#374151", fontSize: "15px", marginBottom: "6px" },
    confirmSub: { color: "#6B7280", fontSize: "13.5px", marginBottom: "24px" },
    primaryBtn: {
        display: "inline-block",
        background: "#0B5FA5",
        color: "#fff",
        padding: "12px 28px",
        borderRadius: "8px",
        fontWeight: 600,
        textDecoration: "none",
    },
};

export default BookLabTest;