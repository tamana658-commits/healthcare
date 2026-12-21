// src/components/MedicalRecords/PatientRecords.js
// Read-only view of a patient's health records, for their doctor.
import { useState } from "react";
import { API_BASE } from "../../config";
import { RecordList, styles } from "./recordParts";

function PatientRecords({ patientId }) {
    const [open, setOpen] = useState(false);
    const [records, setRecords] = useState(null);
    const [error, setError] = useState("");

    const toggle = async () => {
        if (open) return setOpen(false);
        setOpen(true);
        setRecords(null);
        setError("");
        try {
            const res = await fetch(`${API_BASE}/medical-records/patient/${patientId}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            const data = await res.json();
            if (res.ok) setRecords(data.records);
            else setError(data.message || "Could not load records.");
        } catch (err) {
            setError("Could not connect to server.");
        }
    };

    return (
        <div style={{ margin: "0 0 16px" }}>
            <button type="button" onClick={toggle} style={{ ...styles.linkBtn, paddingLeft: 0 }}>
                {open ? "Hide health records" : "View health records"}
            </button>
            {open && error && <p style={{ color: "#DC2626" }}>{error}</p>}
            {open && !error && !records && <p style={styles.note}>Loading...</p>}
            {open && records && <RecordList records={records} emptyText="This patient hasn't added any health records." />}
        </div>
    );
}

export default PatientRecords;