import { useState } from "react";
import { Link } from "react-router-dom";

const cityData = {
    Delhi: [
        "Dermatologist", "General Physician", "Urologist", "ENT Specialist",
        "Obstetrician", "Neurologist", "Orthopaedician", "Sexologist",
        "Cardiologist", "Psychiatrist",
    ],
    Bengaluru: [
        "Dermatologist", "General Physician", "Cardiologist", "Neurologist",
        "Orthopaedician", "Psychiatrist",
    ],
    Gurgaon: [
        "Dermatologist", "General Physician", "Cardiologist", "ENT Specialist",
        "Paediatrician", "Gynaecologist",
    ],
    Hyderabad: [
        "Dermatologist", "General Physician", "Cardiologist", "Orthopaedician",
    ],
    Kolkata: [
        "Dermatologist", "General Physician", "Neurologist", "Psychiatrist",
    ],
    Chennai: [
        "Dermatologist", "General Physician", "Cardiologist", "ENT Specialist",
    ],
    Noida: [
        "Dermatologist", "General Physician", "Orthopaedician", "Sexologist",
    ],
    Mumbai: [
        "Dermatologist", "General Physician", "Cardiologist", "Gynaecologist",
    ],
    Pune: [
        "Dermatologist", "General Physician", "Neurologist", "Paediatrician",
    ],
    Vellore: [
        "Dermatologist", "General Physician", "Cardiologist",
    ],
    Ghaziabad: [
        "Dermatologist", "General Physician", "Orthopaedician",
    ],
    Guwahati: [
        "Dermatologist", "General Physician", "ENT Specialist",
    ],
};

// The city list shows friendly job titles ("Dermatologist"), but the doctors
// table stores specialty names ("Dermatology"). The search page filters by an
// exact match, so each title is translated here. "Sexologist" maps to Urology,
// the same choice Doctors.js already makes for "Sexual Health".
const SPECIALTY_VALUE = {
    "Dermatologist": "Dermatology",
    "General Physician": "General Physician",
    "Urologist": "Urology",
    "ENT Specialist": "ENT",
    "Obstetrician": "Obstetrics & Gynaecology",
    "Gynaecologist": "Obstetrics & Gynaecology",
    "Neurologist": "Neurology",
    "Orthopaedician": "Orthopaedics",
    "Sexologist": "Urology",
    "Cardiologist": "Cardiology",
    "Psychiatrist": "Psychiatry",
    "Paediatrician": "Paediatrics",
};

function CityDoctors() {
    const [openCity, setOpenCity] = useState("");

    const toggleCity = (city) => {
        setOpenCity(openCity === city ? "" : city);
    };

    const cities = Object.keys(cityData);

    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Find Doctors by City</h2>
            <div style={styles.grid}>
                {cities.map((city) => (
                    <div key={city} style={styles.cityBlock}>
                        <button
                            style={styles.cityHeader}
                            onClick={() => toggleCity(city)}
                        >
                            <span>{city}</span>
                            <span style={styles.chevron}>
                                {openCity === city ? "▲" : "▼"}
                            </span>
                        </button>

                        {openCity === city && (
                            <ul style={styles.list}>
                                {cityData[city].map((specialist, i) => (
                                    <li key={i} style={styles.listItem}>
                                        {/* FIXED — was linking to /doctors (the marketing/browse
                                            page, which ignores these query params entirely).
                                            Now points to /doctors/search, the actual results
                                            page, which reads and applies specialty + city. */}
                                        <Link
                                            to={`/doctors/search?specialty=${encodeURIComponent(SPECIALTY_VALUE[specialist] || specialist)}&city=${encodeURIComponent(city)}`}
                                            style={styles.link}
                                        >
                                            {specialist} in {city} <span style={styles.arrow}>›</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1300px",
        margin: "40px auto",
        padding: "0 40px",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "20px",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "16px 40px",
        alignItems: "start",
    },
    cityBlock: {
        borderBottom: "1px solid #E2E8F0",
        paddingBottom: "8px",
    },
    cityHeader: {
        width: "100%",
        background: "none",
        border: "none",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "10px 0",
        fontSize: "17px",
        fontWeight: 700,
        fontFamily: "'Poppins', sans-serif",
        color: "#1F2937",
        cursor: "pointer",
    },
    chevron: {
        fontSize: "12px",
        color: "#6B7280",
    },
    list: {
        listStyle: "none",
        margin: 0,
        padding: "0 0 8px",
    },
    listItem: {
        padding: "6px 0",
    },
    link: {
        color: "#0B5FA5",
        fontSize: "14.5px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
    },
    arrow: {
        color: "#9CA3AF",
    },
};

export default CityDoctors;