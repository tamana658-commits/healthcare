import { Link } from "react-router-dom";

const features = [
    {
        icon: "📋",
        title: "Receive & Organize Your Health Information",
        text: "ApolloCare Personal Health Records sync all your health records in real time from the entire ApolloCare ecosystem — hospitals, diagnostics, clinics, and more. You can use it to view and share your records anytime.",
    },
    {
        icon: "🩺",
        title: "Track & Monitor",
        text: "ApolloCare Personal Health Records digitizes all your health records and helps track your health parameters through graphs based on your historical values. It helps you understand your organ's health by analysing abnormal values from your lab reports.",
    },
    {
        icon: "🛡️",
        title: "Safe & Secure",
        text: "ApolloCare Personal Health Record stores all your data in a secure environment and gives you complete control over who can access your health records.",
    },
];

function Health() {
    return (
        <div style={styles.wrapper}>
            <div style={styles.container}>
                <h1 style={styles.heading}>
                    <span style={styles.headingBlue}>Sign In</span>{" "}
                    <span style={styles.headingTeal}>to Access Your Health Records</span>
                </h1>

                <div style={styles.featureList}>
                    {features.map((item, i) => (
                        <div key={i} style={styles.featureRow}>
                            <div style={styles.iconCircle}>{item.icon}</div>
                            <div>
                                <h3 style={styles.featureTitle}>{item.title}</h3>
                                <p style={styles.featureText}>{item.text}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <Link to="/login" style={styles.loginBtn}>
                    Login Now
                </Link>

                <div style={styles.helpBlock}>
                    <h3 style={styles.helpTitle}>Not Able To Login?</h3>
                    <p style={styles.helpText}>
                        If you are an international patient or having trouble logging in,
                        please reach out to our support team by emailing your concern to us
                        at{" "}
                        <a href="mailto:helpdesk@apollocare.com" style={styles.helpLink}>
                            helpdesk@apollocare.com
                        </a>
                        .
                    </p>
                </div>
            </div>
        </div>
    );
}

const styles = {
    wrapper: {
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%) ",
        minHeight: "60vh",
        padding: "50px 0 70px",
    },
    container: {
        maxWidth: "900px",
        margin: "0 auto",
        padding: "0 40px",
    },
    heading: {
        fontSize: "24px",
        fontFamily: "'Poppins', sans-serif",
        letterSpacing: "0.5px",
        marginBottom: "36px",
        textTransform: "uppercase",
    },
    headingBlue: {
        color: "#0B5FA5",
    },
    headingTeal: {
        color: "#4ca0ab",
    },
    featureList: {
        display: "flex",
        flexDirection: "column",
        gap: "30px",
        marginBottom: "36px",
    },
    featureRow: {
        display: "flex",
        gap: "20px",
        alignItems: "flex-start",
    },
    iconCircle: {
        width: "56px",
        height: "56px",
        borderRadius: "50%",
        background: "#D9E6F2",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "24px",
        flexShrink: 0,
    },
    featureTitle: {
        margin: "0 0 8px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "17px",
        color: "#1F2937",
    },
    featureText: {
        margin: 0,
        color: "#374151",
        fontSize: "14.5px",
        lineHeight: "1.7",
    },
    loginBtn: {
        display: "inline-block",
        background: "#4ca0ab",
        color: "#fff",
        padding: "14px 32px",
        borderRadius: "6px",
        fontWeight: 700,
        fontSize: "15px",
        textDecoration: "none",
        marginBottom: "44px",
    },
    helpBlock: {
        borderTop: "1px solid #E2E8F0",
        paddingTop: "28px",
    },
    helpTitle: {
        margin: "0 0 10px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "17px",
        color: "#1F2937",
    },
    helpText: {
        margin: 0,
        color: "#374151",
        fontSize: "14.5px",
        lineHeight: "1.7",
    },
    helpLink: {
        color: "#4ca0ab",
        fontWeight: 600,
    },
};

export default Health;