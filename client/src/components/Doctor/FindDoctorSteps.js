import { useState } from "react";

function FindDoctorSteps({ onSubmit, initialSpecialty = "" }) {
    const [speciality, setSpeciality] = useState(initialSpecialty);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit && onSubmit({ speciality });
    };

    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Find a Doctor by Speciality</h2>
            <form onSubmit={handleSubmit} style={styles.form}>
                <div style={styles.fieldsRow}>
                    <div style={styles.field}>
                        <label style={styles.label}>
                            Select Speciality<span style={styles.required}>*</span>
                        </label>
                        <select
                            value={speciality}
                            onChange={(e) => setSpeciality(e.target.value)}
                            style={styles.input}
                            required
                        >
                            <option value="">Enter Speciality</option>
                            <option value="General Physician">General Physician</option>
                            <option value="Dermatology">Dermatology</option>
                            {/* Option text stays short ("Gynaecology") but the submitted
                                value matches the exact specialty string stored in the
                                database ("Obstetrics & Gynaecology") */}
                            <option value="Obstetrics & Gynaecology">Gynaecology</option>
                            <option value="Orthopaedics">Orthopaedics</option>
                            <option value="ENT">ENT</option>
                            <option value="Neurology">Neurology</option>
                            <option value="Cardiology">Cardiology</option>
                            <option value="Urology">Urology</option>
                            <option value="Gastroenterology">Gastroenterology</option>
                            <option value="Psychiatry">Psychiatry</option>
                            <option value="Paediatrics">Paediatrics</option>
                            <option value="Pulmonology">Pulmonology</option>
                            <option value="Endocrinology">Endocrinology</option>
                            <option value="Nephrology">Nephrology</option>
                            <option value="Neurosurgery">Neurosurgery</option>
                            <option value="Rheumatology">Rheumatology</option>
                            <option value="Ophthalmology">Ophthalmology</option>
                            <option value="Surgical Gastroenterology">Surgical Gastroenterology</option>
                            <option value="Infectious Disease">Infectious Disease</option>
                            <option value="General & Laparoscopic Surgery">General & Laparoscopic Surgery</option>
                            <option value="Psychology">Psychology</option>
                            <option value="Medical Oncology">Medical Oncology</option>
                            <option value="Diabetology">Diabetology</option>
                            <option value="Dentist">Dentist</option>
                        </select>
                    </div>

                    </div>

                <button type="submit" style={styles.submitBtn}>
                    Submit
                </button>
            </form>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1300px",
        margin: "40px auto",
        padding: "30px 0",
        background: "transparent",
        boxSizing: "border-box",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "20px",
        color: "#1F2937",
    },
    form: {
        display: "flex",
        gap: "16px",
        flexWrap: "wrap",
        alignItems: "end",
    },
    fieldsRow: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "16px",
        flex: "1 1 600px",
        minWidth: 0,
    },
    field: {
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        minWidth: 0,
    },
    label: {
        fontSize: "13px",
        fontWeight: 600,
        color: "#1F2937",
    },
    required: {
        color: "#DC2626",
        marginLeft: "2px",
    },
    input: {
        padding: "12px 14px",
        borderRadius: "8px",
        border: "1px solid #E2E8F0",
        fontSize: "14px",
        background: "#fff",
        width: "100%",
        boxSizing: "border-box",
    },
    submitBtn: {
        background: "#4ca0ab",
        color: "#fff",
        border: "none",
        padding: "13px 40px",
        borderRadius: "8px",
        fontWeight: 600,
        fontSize: "14px",
        flex: "0 0 auto",
        whiteSpace: "nowrap",
        cursor: "pointer",
    },
};

export default FindDoctorSteps;