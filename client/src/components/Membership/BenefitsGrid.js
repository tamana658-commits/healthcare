const benefits = [
    {
        icon: "🩺",
        title: "Free Doctor Consultations",
        text: "Unlimited online consultations with any doctor on ApolloCare, at no extra cost.",
    },
    {
        icon: "💊",
        title: "Extra Medicine Discounts",
        text: "An additional discount on every medicine order, on top of regular pricing.",
    },
    {
        icon: "🚚",
        title: "Free Home Delivery",
        text: "No delivery charges on any medicine order, regardless of order value.",
    },
    {
        icon: "🧪",
        title: "Priority Lab Bookings",
        text: "Skip the queue with priority slots for lab tests and diagnostics.",
    },
];

function BenefitsGrid() {
    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Membership Benefits</h2>
            <div style={styles.grid}>
                {benefits.map((item, i) => (
                    <div key={i} style={styles.card}>
                        <div style={styles.iconBox}>{item.icon}</div>
                        <h3 style={styles.cardTitle}>{item.title}</h3>
                        <p style={styles.cardText}>{item.text}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "50px 40px 20px",
    },
    title: {
        fontSize: "24px",
        fontFamily: "'Poppins', sans-serif",
        textAlign: "center",
        marginBottom: "30px",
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
    iconBox: {
        fontSize: "30px",
        marginBottom: "12px",
    },
    cardTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#0B5FA5",
        marginBottom: "8px",
    },
    cardText: {
        color: "#6B7280",
        fontSize: "13.5px",
        lineHeight: "1.6",
    },
};

export default BenefitsGrid;