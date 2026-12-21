// src/components/MedicalRecords/MedicalRecords.js
// The patient's own health records: add, edit, delete.
import { useState, useEffect } from "react";
import { API_BASE } from "../../config";
import { RECORD_TYPES, RecordList, styles } from "./recordParts";

const EMPTY = { record_type: "condition", title: "", details: "", record_date: "" };

const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
});

function MedicalRecords() {
    const [records, setRecords] = useState([]);
    const [form, setForm] = useState(null); // null = form closed
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Returns the response body, or null after showing the error.
    const call = async (path, options = {}) => {
        setError("");
        try {
            const res = await fetch(`${API_BASE}/medical-records${path}`, { ...options, headers: authHeaders() });
            const data = await res.json();
            if (res.ok) return data;
            setError(data.message || "Something went wrong.");
        } catch (err) {
            setError("Could not connect to server.");
        }
        return null;
    };

    const load = async () => {
        const data = await call("/my");
        if (data) setRecords(data.records);
        setLoading(false);
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        const id = form.record_id;
        const data = await call(id ? `/${id}` : "", { method: id ? "PUT" : "POST", body: JSON.stringify(form) });
        setSaving(false);
        if (data) {
            setForm(null);
            load();
        }
    };

    const handleDelete = async (record) => {
        if (!window.confirm(`Delete "${record.title}"?`)) return;
        if (await call(`/${record.record_id}`, { method: "DELETE" })) {
            if (form?.record_id === record.record_id) setForm(null);
            load();
        }
    };

    return (
        <section>
            <div style={styles.topRow}>
                <h2 style={styles.heading}>Health records</h2>
                {!form && (
                    <button type="button" style={styles.primaryBtn} onClick={() => { setError(""); setForm(EMPTY); }}>
                        Add record
                    </button>
                )}
            </div>
            <p style={styles.note}>Doctors you have a confirmed or completed appointment with can read these.</p>

            {error && <p style={{ color: "#DC2626" }}>{error}</p>}

            {form && (
                <form onSubmit={handleSave} style={styles.card}>
                    <label style={styles.label}>
                        Type
                        <select value={form.record_type} onChange={set("record_type")} style={styles.input}>
                            {Object.entries(RECORD_TYPES).map(([key, label]) => (
                                <option key={key} value={key}>{label}</option>
                            ))}
                        </select>
                    </label>
                    <label style={styles.label}>
                        Title
                        <input value={form.title} onChange={set("title")} maxLength={150} required
                            placeholder="e.g. Penicillin allergy" style={styles.input} />
                    </label>
                    <label style={styles.label}>
                        Date (optional)
                        <input type="date" value={form.record_date} onChange={set("record_date")} style={styles.input} />
                    </label>
                    <label style={styles.label}>
                        Details (optional)
                        <textarea value={form.details} onChange={set("details")} maxLength={2000} rows={4} style={styles.input} />
                    </label>
                    <button type="submit" disabled={saving} style={styles.primaryBtn}>
                        {saving ? "Saving..." : form.record_id ? "Save changes" : "Save record"}
                    </button>
                    <button type="button" style={styles.linkBtn} onClick={() => { setError(""); setForm(null); }}>
                        Cancel
                    </button>
                </form>
            )}

            {loading ? (
                <p style={styles.note}>Loading...</p>
            ) : (
                <RecordList
                    records={records}
                    emptyText="No health records yet."
                    actions={(r) => (
                        <div>
                            <button type="button" style={styles.linkBtn}
                                onClick={() => { setError(""); setForm({ ...r, details: r.details || "", record_date: r.record_date || "" }); }}>
                                Edit
                            </button>
                            <button type="button" style={{ ...styles.linkBtn, color: "#DC2626" }} onClick={() => handleDelete(r)}>
                                Delete
                            </button>
                        </div>
                    )}
                />
            )}
        </section>
    );
}

export default MedicalRecords;