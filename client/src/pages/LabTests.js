// src/pages/LabTests.js
//
// Public, informational only — this is NOT the doctor's real test
// catalog (that stays private, only visible to doctors for assigning
// and to patients for their own bookings). This page exists just so any
// visitor understands the service exists, without showing real test
// names, prices, or anyone's data.
import { Link } from "react-router-dom";

const categories = [
    { icon: "🩸", name: "Blood Tests", text: "CBC, sugar, cholesterol, thyroid, vitamins, and more." },
    { icon: "🧪", name: "Urine & Stool Tests", text: "Routine screening for infections and organ health." },
    { icon: "❤️", name: "Heart Health", text: "Lipid profiles and cardiac risk screening." },
    { icon: "🍬", name: "Diabetes Screening", text: "Fasting sugar, HbA1c, and related panels." },
];

function LabTests() {
    return (
        <div>
            <section style={styles.hero}>
                <div style={styles.heroInner}>
                    <h1 style={styles.heading}>Lab Tests at Home</h1>
                    <p style={styles.subtext}>
                        Certified diagnostic tests with sample pickup at your doorstep —
                        no clinic visit needed.
                    </p>
                    <p style={styles.subtextSmall}>
                        Test availability and pricing are set by your doctor based on
                        your consultation. Book an appointment to get started, and your
                        doctor will assign the right test for you.
                    </p>
                    <Link to="/doctors" style={styles.ctaBtn}>Find a Doctor</Link>
                </div>
            </section>

            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>What We Cover</h2>
                <div style={styles.grid}>
                    {categories.map((c) => (
                        <div key={c.name} style={styles.card}>
                            <div style={styles.iconCircle}>{c.icon}</div>
                            <h3 style={styles.cardTitle}>{c.name}</h3>
                            <p style={styles.cardText}>{c.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section style={styles.stepsSection}>
                <h2 style={styles.sectionTitle}>How It Works</h2>
                <div style={styles.stepsRow}>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>1</div>
                        <h4 style={styles.stepTitle}>Consult a Doctor</h4>
                        <p style={styles.cardText}>Book an appointment, online or in person.</p>
                    </div>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>2</div>
                        <h4 style={styles.stepTitle}>Get a Test Assigned</h4>
                        <p style={styles.cardText}>Your doctor picks the right test for your needs.</p>
                    </div>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>3</div>
                        <h4 style={styles.stepTitle}>Schedule & Pay</h4>
                        <p style={styles.cardText}>Pick a pickup date from your bookings and pay online.</p>
                    </div>
                </div>
            </section>
        </div>
    );
}

const styles = {
    hero: {
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%) ",
        padding: "60px 40px",
        textAlign: "center",
    },
    heroInner: { maxWidth: "700px", margin: "0 auto" },
    heading: {
        fontSize: "32px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "14px",
        color: "#1F2937",
    },
    subtext: {
        fontSize: "15.5px",
        color: "#374151",
        lineHeight: "1.7",
        marginBottom: "10px",
    },
    subtextSmall: {
        fontSize: "13.5px",
        color: "#6B7280",
        lineHeight: "1.6",
        marginBottom: "24px",
        maxWidth: "520px",
        marginLeft: "auto",
        marginRight: "auto",
    },
    ctaBtn: {
        display: "inline-block",
        background: "#0B5FA5",
        color: "#fff",
        padding: "13px 32px",
        borderRadius: "8px",
        fontWeight: 600,
        fontSize: "14.5px",
        textDecoration: "none",
    },
    section: { maxWidth: "1100px", margin: "50px auto", padding: "0 40px" },
    sectionTitle: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        textAlign: "center",
        marginBottom: "30px",
        color: "#1F2937",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "20px",
    },
    card: {
        border: "1px solid #E2E8F0",
        borderRadius: "14px",
        padding: "26px 22px",
        textAlign: "center",
        background: "#fff",
    },
    iconCircle: { fontSize: "30px", marginBottom: "12px" },
    cardTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#0B5FA5",
        marginBottom: "8px",
    },
    cardText: { color: "#6B7280", fontSize: "13.5px", lineHeight: "1.6" },
    stepsSection: {
        maxWidth: "1100px",
        margin: "0 auto 60px",
        padding: "0 40px",
    },
    stepsRow: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "24px",
        marginTop: "10px",
    },
    step: { textAlign: "center", padding: "10px" },
    stepNumber: {
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        background: "#4ca0ab",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        margin: "0 auto 14px",
    },
    stepTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        marginBottom: "8px",
        color: "#1F2937",
    },
};

export default LabTests;