import Cards from "../components/Cards";

function Home() {
    return (
        <div>
            <section style={styles.hero}>
                <div style={styles.pattern}></div>
                <div style={styles.heroContent}>
                    <h1 style={styles.heading}>
                        Welcome to <span style={{ color: "#0B5FA5" }}>Apollo</span>
                        <span style={{ color: "#4ca0ab" }}>Care</span> — Your Trusted
                        Health Companion
                    </h1>
                    <p style={styles.subtext}>
                        Your health matters, and finding the right doctor should be
                        easy. ApolloCare connects you with certified doctors across
                        multiple specialties and lets you book appointments from the
                        comfort of your home.
                    </p>

                    

                    <p style={styles.platformTag}>
                        ONLINE APPOINTMENT SCHEDULING PLATFORM
                    </p>
                    <p style={styles.platformSub}>
                        Online Appointment · Phone-in Appointment · Walk-in Appointment with Token
                    </p>
                </div>
            </section>

            <section style={styles.featureRow}>
                <div style={styles.featureCard}>
                    <h3 style={styles.featureTitle}>Doctor Near Me</h3>
                    <p style={styles.featureText}>
                        Search by doctor, hospital, or specialization to match your
                        consultation needs. Find confirmed appointment slots and
                        practice locations near you.
                    </p>
                </div>

                <div style={styles.featureCard}>
                    <h3 style={styles.featureTitle}>Know Your Doctor</h3>
                    <p style={styles.featureText}>
                        View doctor profiles, available slots, and consultation
                        details before booking — so you always know who you're
                        meeting and when.
                    </p>
                </div>

                <div style={styles.featureCard}>
                    <h3 style={styles.featureTitle}>Book Confirmed Appointment</h3>
                    <p style={styles.featureText}>
                        Skip the back-and-forth calls. Get instant confirmation with
                        email notifications the moment your appointment is booked.
                    </p>
                </div>
            </section>

            <Cards />
        </div>
    );
}       

const styles = {
    hero: {
        position: "relative",
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%)",
        padding: "60px 40px 70px",
        textAlign: "center",
        color: "#000",
        overflow: "hidden",
    },
    pattern: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundImage:
            "linear-gradient(#dce9f7 1px, transparent 1px), linear-gradient(90deg, #dce9f7 1px, transparent 1px)",
        backgroundSize: "60px 60px",
        opacity: 0.4,
        maskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
        WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
    },
    heroContent: {
        position: "relative",
        zIndex: 1,
        maxWidth: "900px",
        margin: "0 auto",
    },
    heading: {
        fontSize: "34px",
        color: "#000",
        marginBottom: "16px",
        fontFamily: "'Poppins', sans-serif",
        lineHeight: "1.3",
    },
    subtext: {
        fontSize: "16px",
        color: "#374151",
        maxWidth: "650px",
        margin: "0 auto 32px",
        lineHeight: "1.7",
    },
    
   
    platformTag: {
        fontSize: "15px",
        fontWeight: 700,
        color: "#1F2937",
        letterSpacing: "0.5px",
        marginBottom: "4px",
    },
    platformSub: {
        fontSize: "14px",
        color: "#6B7280",
        margin: 0,
    },
    featureRow: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "24px",
        maxWidth: "1300px",
        margin: "50px auto",
        padding: "0 40px",
    },
    featureCard: {
        border: "1px solid #E2E8F0",
        borderRadius: "12px",
        padding: "28px",
        textAlign: "center",
    },
    featureTitle: {
        color: "#0B5FA5",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "20px",
        marginBottom: "12px",
    },
    featureText: {
        color: "#6B7280",
        fontSize: "14.5px",
        lineHeight: "1.7",
    },
};

export default Home;