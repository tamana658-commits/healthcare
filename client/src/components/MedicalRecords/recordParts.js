// src/components/MedicalRecords/recordParts.js
export const RECORD_TYPES = {
    condition: "Condition",
    allergy: "Allergy",
    medication: "Current medicine",
    surgery: "Surgery",
    vaccination: "Vaccination",
    other: "Other",
};

// "2026-03-05" shown without any timezone shifting.
const showDate = (value) =>
    new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export function RecordList({ records, emptyText, actions }) {
    if (records.length === 0) return <p style={styles.note}>{emptyText}</p>;
    return (
        <div>
            {records.map((r) => (
                <div key={r.record_id} style={styles.card}>
                    <div style={styles.topRow}>
                        <strong style={{ color: "#1F2937", overflowWrap: "anywhere" }}>{r.title}</strong>
                        <span style={styles.note}>
                            {RECORD_TYPES[r.record_type] || r.record_type}
                            {r.record_date && ` · ${showDate(r.record_date)}`}
                        </span>
                    </div>
                    {r.details && <p style={styles.details}>{r.details}</p>}
                    {actions && actions(r)}
                </div>
            ))}
        </div>
    );
}

export const styles = {
    topRow: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" },
    heading: { fontFamily: "'Poppins', sans-serif", fontSize: "18px", color: "#1F2937", margin: 0 },
    note: { color: "#6B7280", fontSize: "13px", margin: "6px 0 12px" },
    card: { background: "#fff", borderRadius: "12px", padding: "16px 20px", marginBottom: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" },
    details: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#374151", fontSize: "13.5px", lineHeight: 1.6, margin: "8px 0" },
    label: { display: "block", fontSize: "13px", fontWeight: 600, color: "#1F2937", marginBottom: "12px" },
    input: { display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "10px", border: "1px solid #E2E8F0", borderRadius: "8px", fontFamily: "inherit", fontSize: "14px" },
    primaryBtn: { background: "#0B5FA5", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "8px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer" },
    linkBtn: { background: "none", border: "none", color: "#0B5FA5", fontWeight: 600, fontSize: "13px", cursor: "pointer", padding: "6px 10px" },
};