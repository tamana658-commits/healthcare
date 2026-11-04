import { Link } from "react-router-dom";

function Footer() {
    return (
        <footer style={styles.footer}>
            <div style={styles.top}>
                <div>
                    <h3 style={styles.logo}>Apollo<span style={{ color: "#4ca0ab" }}>Care</span></h3>
                    <p style={styles.tagline}>Healthcare that comes to you.</p>
                </div>

                <div style={styles.col}>
                    <h5 style={styles.colTitle}>Quick Links</h5>
                    <Link to="/doctors" style={styles.link}>Find a Doctor</Link>
                    <Link to="/about" style={styles.link}>About Us</Link>
                    <Link to="/contact" style={styles.link}>Contact</Link>
                </div>

                <div style={styles.col}>
                    <h5 style={styles.colTitle}>Account</h5>
                    <Link to="/login" style={styles.link}>Login</Link>
                    <Link to="/signup" style={styles.link}>Signup</Link>
                </div>
            </div>

            <div style={styles.bottom}>
                © {new Date().getFullYear()} ApolloCare. All rights reserved.
            </div>
        </footer>
    );
}

const styles = {

    footer: {
        background: "#4fb2c0",
        color: "#000",
    },

    top: {
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "40px",
        display: "flex",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "30px",
    },

    logo: {
        fontFamily: "'Poppins', sans-serif",
        margin: 0,
    },

    tagline: {
        color: "#000",
        fontSize: "14px",
        marginTop: "8px",
    },

    col: {
        display: "flex",
        flexDirection: "column",
        gap: "8px",
    },

    colTitle: {
        marginBottom: "4px",
        color: "#000",
    },

    link: {
        color: "#000",
        textDecoration: "none",
        fontSize: "14px",
    },

    bottom: {
        textAlign: "center",
        padding: "16px",
        borderTop: "1px solid rgba(23, 23, 23, 0.3)",
        fontSize: "13px",
        color: "#000",
    },
};

export default Footer;