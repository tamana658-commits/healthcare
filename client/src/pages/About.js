function About() {
    return (
        <div>
            <section style={styles.hero}>
                <h1 style={styles.heading}>About <span style={{ color: "#0B5FA5" }}>Apollo</span>
                    <span style={{ color: "#4ca0ab" }}>Care</span></h1>
                <p style={styles.subtext}>
                    We're on a mission to make quality healthcare accessible, simple,
                    and just a few clicks away — for every patient, in every city.
                </p>
            </section>

            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Our Mission</h2>
                <p style={styles.text}>
                    Finding the right doctor shouldn't mean endless phone calls,
                    long waiting rooms, or confusing paperwork. ApolloCare connects
                    patients with verified doctors across specialties, letting you
                    search, compare, and book appointments — online or in-person —
                    all from one simple platform.
                </p>
            </section>

            <section style={styles.statsSection}>
                <div style={styles.stat}>
                    <h3 style={styles.statNumber}>500+</h3>
                    <p style={styles.statLabel}>Verified Doctors</p>
                </div>
                <div style={styles.stat}>
                    <h3 style={styles.statNumber}>50,000+</h3>
                    <p style={styles.statLabel}>Appointments Booked</p>
                </div>
                <div style={styles.stat}>
                    <h3 style={styles.statNumber}>15+</h3>
                    <p style={styles.statLabel}>Cities Covered</p>
                </div>
                <div style={styles.stat}>
                    <h3 style={styles.statNumber}>4.8★</h3>
                    <p style={styles.statLabel}>Average Rating</p>
                </div>
            </section>

            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>What We Offer</h2>
                <div style={styles.grid}>
                    <div style={styles.card}>
                        <h4 style={styles.cardTitle}>Easy Appointment Booking</h4>
                        <p style={styles.cardText}>
                            Browse doctors by specialty, check real-time availability,
                            and book a slot in under a minute.
                        </p>
                    </div>
                    <div style={styles.card}>
                        <h4 style={styles.cardTitle}>Digital Prescriptions</h4>
                        <p style={styles.cardText}>
                            Get prescriptions from your doctor digitally — no more lost
                            paper slips or hard-to-read handwriting.
                        </p>
                    </div>
                    <div style={styles.card}>
                        <h4 style={styles.cardTitle}>Health Records, Organized</h4>
                        <p style={styles.cardText}>
                            Every visit, prescription, and consultation is saved in one
                            place, so your medical history is always at hand.
                        </p>
                    </div>
                    <div style={styles.card}>
                        <h4 style={styles.cardTitle}>Trusted, Verified Doctors</h4>
                        <p style={styles.cardText}>
                            Every doctor on our platform is verified for credentials and
                            experience before they can accept appointments.
                        </p>
                    </div>
                </div>
            </section>

            <section style={styles.section}>
                <h2 style={styles.sectionTitle}>How It Works</h2>
                <div style={styles.stepsRow}>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>1</div>
                        <h4 style={styles.stepTitle}>Search a Doctor</h4>
                        <p style={styles.cardText}>
                            Filter by specialty, city, or availability to find the
                            right match for your needs.
                        </p>
                    </div>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>2</div>
                        <h4 style={styles.stepTitle}>Book a Slot</h4>
                        <p style={styles.cardText}>
                            Pick a convenient date and time from the doctor's open
                            availability.
                        </p>
                    </div>
                    <div style={styles.step}>
                        <div style={styles.stepNumber}>3</div>
                        <h4 style={styles.stepTitle}>Consult & Get Care</h4>
                        <p style={styles.cardText}>
                            Attend your appointment and receive a digital prescription
                            right after.
                        </p>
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
    heading: {
        fontSize: "34px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "14px",
    },
    subtext: {
        fontSize: "16px",
        color: "#374151",
        maxWidth: "600px",
        margin: "0 auto",
        lineHeight: "1.7",
    },
    section: {
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "60px 40px",
    },
    sectionTitle: {
        fontSize: "26px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "16px",
        textAlign: "center",
    },
    text: {
        fontSize: "15.5px",
        color: "#374151",
        lineHeight: "1.8",
        maxWidth: "750px",
        margin: "0 auto",
        textAlign: "center",
    },
    statsSection: {
        display: "flex",
        justifyContent: "center",
        gap: "60px",
        flexWrap: "wrap",
        padding: "40px",
        background: "#F7F9FC",
    },
    stat: { textAlign: "center" },
    statNumber: {
        fontSize: "28px",
        color: "#7dc6d0",
        fontFamily: "'Poppins', sans-serif",
        margin: "0 0 4px",
    },
    statLabel: { fontSize: "13px", color: "#6B7280", margin: 0 },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: "20px",
        marginTop: "30px",
    },
    card: {
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "24px",
    },
    cardTitle: {
        color: "#7dc6d0",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "17px",
        marginBottom: "8px",
    },
    cardText: {
        color: "#6B7280",
        fontSize: "14.5px",
        lineHeight: "1.7",
    },
    stepsRow: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "24px",
        marginTop: "30px",
    },
    step: {
        textAlign: "center",
        padding: "10px",
    },
    stepNumber: {
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        background: "#7dc6d0",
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
    },
};

export default About;