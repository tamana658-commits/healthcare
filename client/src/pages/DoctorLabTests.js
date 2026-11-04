// src/pages/DoctorLabTests.js
import { useState, useEffect } from "react";
import DoctorLayout from "../components/DoctorLayout";
import { API_BASE } from "../config";

const SAMPLE_TYPES = ["Blood", "Urine", "Stool", "Swab", "Saliva", "Other"];

// Quick-fill suggestions — clicking one fills the "new test" fields below
// so a doctor can try the flow fast without typing everything by hand.
const QUICK_SUGGESTIONS = [
    { name: "Complete Blood Count (CBC)", category: "General Health", description: "Checks red cells, white cells, and platelets for an overall health picture.", price: 399, sample_type: "Blood", fasting_required: false, report_time: "24 hours" },
    { name: "Lipid Profile", category: "Heart Health", description: "Measures cholesterol and triglycerides to assess heart disease risk.", price: 599, sample_type: "Blood", fasting_required: true, report_time: "24 hours" },
    { name: "HbA1c (3-Month Blood Sugar)", category: "Diabetes", description: "Average blood sugar over the past 2-3 months.", price: 449, sample_type: "Blood", fasting_required: false, report_time: "24 hours" },
    { name: "Vitamin D Test", category: "Vitamins & Minerals", description: "Checks for Vitamin D deficiency.", price: 799, sample_type: "Blood", fasting_required: false, report_time: "48 hours" },
    { name: "Complete Urine Examination", category: "General Health", description: "Screens for UTIs, kidney issues, and diabetes markers.", price: 199, sample_type: "Urine", fasting_required: false, report_time: "Same day" },
];

function DoctorLabTests() {
    const [tests, setTests] = useState([]);
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [patientId, setPatientId] = useState("");
    // CHANGED — "existing" reuses a catalog test as-is; "new" creates a
    // fresh test AND assigns it in the same click. No more separate
    // "add to catalog" step that can silently drift out of sync with
    // "assign" (which is exactly what caused the 404 you hit — a test
    // got removed from the catalog after being selected for assignment).
    const [mode, setMode] = useState("new");
    const [existingTestId, setExistingTestId] = useState("");

    const [form, setForm] = useState({
        name: "",
        category: "",
        description: "",
        price: "",
        sample_type: "Blood",
        fasting_required: false,
        report_time: "",
    });

    const fetchAll = async () => {
        try {
            const token = localStorage.getItem("token");
            const [testsRes, patientsRes] = await Promise.all([
                fetch(`${API_BASE}/lab-tests`),
                fetch(`${API_BASE}/appointments/my-patients`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ]);
            const testsData = await testsRes.json();
            const patientsData = await patientsRes.json();

            if (testsRes.ok) setTests(testsData.tests);
            if (patientsRes.ok) setPatients(patientsData.patients);

            if (!testsRes.ok) setError(testsData.message || "Could not load lab tests.");
            else if (!patientsRes.ok) setError(patientsData.message || "Could not load your patients.");
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAll();
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm({ ...form, [name]: type === "checkbox" ? checked : value });
    };

    const applySuggestion = (suggestion) => {
        setMode("new");
        setForm(suggestion);
        setError("");
    };

    const resetNewTestForm = () => {
        setForm({
            name: "", category: "", description: "", price: "",
            sample_type: "Blood", fasting_required: false, report_time: "",
        });
    };

    // Shared helper — actually calls the assign endpoint once a real
    // test_id exists (whether reused or freshly created).
    const assignToPatient = async (token, testId) => {
        const res = await fetch(`${API_BASE}/lab-bookings/assign`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ patient_id: patientId, test_id: testId }),
        });
        return { res, data: await res.json() };
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessMessage("");

        if (!patientId) {
            setError("Please select a patient.");
            return;
        }
        if (mode === "existing" && !existingTestId) {
            setError("Please select a test.");
            return;
        }
        if (mode === "new" && (!form.name || !form.category || !form.price || !form.report_time)) {
            setError("Please fill in the test name, category, price, and report time.");
            return;
        }

        setSubmitting(true);
        const token = localStorage.getItem("token");

        try {
            let testIdToAssign = existingTestId;

            // "new" mode: create the test first, then use the ID the
            // server just gave back — never a stale/guessed ID.
            if (mode === "new") {
                const createRes = await fetch(`${API_BASE}/lab-tests`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ ...form, price: Number(form.price) }),
                });
                const createData = await createRes.json();
                if (!createRes.ok) {
                    setError(createData.message || "Could not create the test.");
                    setSubmitting(false);
                    return;
                }
                testIdToAssign = createData.test.test_id;
            }

            const { res, data } = await assignToPatient(token, testIdToAssign);
            if (res.ok) {
                setSuccessMessage(data.message);
                setPatientId("");
                setExistingTestId("");
                resetNewTestForm();
                await fetchAll();
            } else {
                setError(data.message || "Could not assign the test.");
            }
        } catch (err) {
            setError("Could not connect to server. Check that your backend is running.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (testId) => {
        setDeletingId(testId);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_BASE}/lab-tests/${testId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) {
                await fetchAll();
            } else {
                setError(data.message || "Could not delete lab test.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setDeletingId(null);
        }
    };

    const selectedPatient = patients.find((p) => String(p.patient_id) === String(patientId));

    if (loading) {
        return (
            <DoctorLayout active="lab-tests">
                <div style={styles.centerWrap}>Loading lab tests...</div>
            </DoctorLayout>
        );
    }

    return (
        <DoctorLayout active="lab-tests">
            <div style={styles.page}>
                <div style={styles.container}>
                    <h1 style={styles.heading}>Lab Tests</h1>

                    {error && <p style={styles.errorText}>{error}</p>}
                    {successMessage && <p style={styles.successText}>✓ {successMessage}</p>}

                    {patients.length === 0 ? (
                        <div style={styles.section}>
                            <p style={styles.emptyText}>
                                You don't have any patients yet — once someone books an
                                appointment with you, you'll be able to assign them a test here.
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} style={styles.section}>
                            <h3 style={styles.sectionTitle}>Assign a Lab Test</h3>
                            <p style={styles.sectionSubtext}>
                                Pick a patient, then either reuse a test you've assigned
                                before or fill in a new one — one click does both the
                                setup and the assignment.
                            </p>

                            <div style={styles.field}>
                                <label style={styles.label}>Patient</label>
                                <select
                                    value={patientId}
                                    onChange={(e) => setPatientId(e.target.value)}
                                    style={styles.input}
                                >
                                    <option value="">Select a patient</option>
                                    {patients.map((p) => (
                                        <option key={p.patient_id} value={p.patient_id}>
                                            {p.patient_name}
                                        </option>
                                    ))}
                                </select>
                                {selectedPatient && (
                                    <span style={styles.selectionHint}>📞 {selectedPatient.patient_phone}</span>
                                )}
                            </div>

                            {tests.length > 0 && (
                                <div style={styles.modeToggle}>
                                    <button
                                        type="button"
                                        onClick={() => setMode("existing")}
                                        style={mode === "existing" ? styles.modeBtnActive : styles.modeBtn}
                                    >
                                        Reuse an existing test
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMode("new")}
                                        style={mode === "new" ? styles.modeBtnActive : styles.modeBtn}
                                    >
                                        Create a new test
                                    </button>
                                </div>
                            )}

                            {mode === "existing" && tests.length > 0 ? (
                                <div style={styles.field}>
                                    <label style={styles.label}>Test</label>
                                    <select
                                        value={existingTestId}
                                        onChange={(e) => setExistingTestId(e.target.value)}
                                        style={styles.input}
                                    >
                                        <option value="">Select a test</option>
                                        {tests.map((t) => (
                                            <option key={t.test_id} value={t.test_id}>
                                                {t.name} — ₹{t.price}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <>
                                    <div style={styles.chipRow}>
                                        {QUICK_SUGGESTIONS.map((s) => (
                                            <button
                                                key={s.name}
                                                type="button"
                                                onClick={() => applySuggestion(s)}
                                                style={styles.chip}
                                            >
                                                + {s.name}
                                            </button>
                                        ))}
                                    </div>

                                    <div style={styles.formGrid}>
                                        <div style={styles.field}>
                                            <label style={styles.label}>Test Name</label>
                                            <input
                                                type="text"
                                                name="name"
                                                value={form.name}
                                                onChange={handleChange}
                                                placeholder="e.g. Complete Blood Count (CBC)"
                                                style={styles.input}
                                            />
                                        </div>
                                        <div style={styles.field}>
                                            <label style={styles.label}>Category</label>
                                            <input
                                                type="text"
                                                name="category"
                                                value={form.category}
                                                onChange={handleChange}
                                                placeholder="e.g. Diabetes, Heart Health"
                                                style={styles.input}
                                            />
                                        </div>
                                    </div>

                                    <div style={styles.field}>
                                        <label style={styles.label}>Description</label>
                                        <textarea
                                            name="description"
                                            value={form.description}
                                            onChange={handleChange}
                                            placeholder="What this test checks for"
                                            rows={2}
                                            style={styles.textarea}
                                        />
                                    </div>

                                    <div style={styles.formGrid3}>
                                        <div style={styles.field}>
                                            <label style={styles.label}>Price (₹)</label>
                                            <input
                                                type="number"
                                                name="price"
                                                value={form.price}
                                                onChange={handleChange}
                                                min="1"
                                                step="1"
                                                style={styles.input}
                                            />
                                        </div>
                                        <div style={styles.field}>
                                            <label style={styles.label}>Sample Type</label>
                                            <select
                                                name="sample_type"
                                                value={form.sample_type}
                                                onChange={handleChange}
                                                style={styles.input}
                                            >
                                                {SAMPLE_TYPES.map((t) => (
                                                    <option key={t} value={t}>{t}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div style={styles.field}>
                                            <label style={styles.label}>Report Time</label>
                                            <input
                                                type="text"
                                                name="report_time"
                                                value={form.report_time}
                                                onChange={handleChange}
                                                placeholder="e.g. 24 hours"
                                                style={styles.input}
                                            />
                                        </div>
                                    </div>

                                    <label style={styles.checkboxLabel}>
                                        <input
                                            type="checkbox"
                                            name="fasting_required"
                                            checked={form.fasting_required}
                                            onChange={handleChange}
                                        />
                                        Fasting required before this test
                                    </label>
                                </>
                            )}

                            <button type="submit" disabled={submitting} style={styles.assignBtn}>
                                {submitting ? "Assigning..." : "Assign Test"}
                            </button>
                        </form>
                    )}

                    {/* Catalog reference / cleanup */}
                    <div style={styles.section}>
                        <h3 style={styles.listTitle}>All Tests You've Created ({tests.length})</h3>
                        {tests.length === 0 ? (
                            <p style={styles.emptyText}>None yet — assign your first test above.</p>
                        ) : (
                            <div style={styles.list}>
                                {tests.map((test) => (
                                    <div key={test.test_id} style={styles.testRow}>
                                        <div style={{ flex: 1 }}>
                                            <p style={styles.testName}>{test.name}</p>
                                            <p style={styles.testMeta}>
                                                {test.category} · {test.sample_type} · ₹{test.price} · {test.report_time}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => handleDelete(test.test_id)}
                                            disabled={deletingId === test.test_id}
                                            style={styles.removeBtn}
                                        >
                                            {deletingId === test.test_id ? "..." : "Remove"}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </DoctorLayout>
    );
}

const styles = {
    page: { background: "#F7F9FC", minHeight: "700px", padding: "40px 24px" },
    container: { maxWidth: "720px", margin: "0 auto" },
    centerWrap: {
        maxWidth: "500px",
        margin: "0 auto",
        padding: "100px 20px",
        textAlign: "center",
        color: "#6B7280",
    },
    heading: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "28px",
        color: "#1F2937",
        margin: "0 0 20px",
    },
    errorText: { color: "#DC2626", fontSize: "13.5px", marginBottom: "16px", fontWeight: 600 },
    successText: { color: "#1E7E42", fontSize: "13.5px", marginBottom: "16px", fontWeight: 600 },
    section: {
        background: "#fff",
        borderRadius: "16px",
        padding: "28px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
        marginBottom: "24px",
        display: "flex",
        flexDirection: "column",
    },
    sectionTitle: {
        margin: "0 0 6px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "18px",
        color: "#1F2937",
    },
    sectionSubtext: { margin: "0 0 20px", color: "#6B7280", fontSize: "13px", lineHeight: "1.5" },
    field: { display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px" },
    label: { fontSize: "12.5px", fontWeight: 600, color: "#1F2937" },
    input: {
        padding: "11px 12px",
        borderRadius: "8px",
        border: "1px solid #E2E8F0",
        fontSize: "14px",
        fontFamily: "inherit",
        width: "100%",
        boxSizing: "border-box",
        background: "#fff",
    },
    selectionHint: { fontSize: "12.5px", color: "#4ca0ab", fontWeight: 600, marginTop: "2px" },
    modeToggle: {
        display: "flex",
        gap: "8px",
        marginBottom: "18px",
        borderBottom: "1px solid #F0F4F8",
        paddingBottom: "18px",
    },
    modeBtn: {
        background: "#F7F9FC",
        border: "1px solid #E2E8F0",
        color: "#6B7280",
        padding: "9px 16px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    modeBtnActive: {
        background: "#0B5FA5",
        border: "1px solid #0B5FA5",
        color: "#fff",
        padding: "9px 16px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    chipRow: { display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" },
    chip: {
        background: "#F0F6FB",
        border: "1px solid #D9E6F2",
        color: "#0B5FA5",
        padding: "7px 14px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
    },
    formGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "16px",
    },
    formGrid3: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
        gap: "16px",
    },
    textarea: {
        padding: "11px 12px",
        borderRadius: "8px",
        border: "1px solid #E2E8F0",
        fontSize: "14px",
        fontFamily: "inherit",
        resize: "vertical",
        width: "100%",
        boxSizing: "border-box",
    },
    checkboxLabel: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontSize: "13.5px",
        color: "#374151",
        marginBottom: "8px",
    },
    assignBtn: {
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        padding: "13px 24px",
        borderRadius: "8px",
        fontWeight: 700,
        fontSize: "14.5px",
        cursor: "pointer",
        marginTop: "8px",
    },
    listTitle: {
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
        color: "#1F2937",
        margin: "0 0 16px",
    },
    emptyText: { color: "#9CA3AF", fontSize: "13.5px", margin: 0 },
    list: { display: "flex", flexDirection: "column", gap: "10px" },
    testRow: {
        background: "#F7F9FC",
        borderRadius: "10px",
        padding: "14px 18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
    },
    testName: { margin: "0 0 4px", fontWeight: 600, fontSize: "14.5px", color: "#1F2937" },
    testMeta: { margin: 0, color: "#6B7280", fontSize: "12.5px" },
    removeBtn: {
        background: "none",
        border: "1px solid #DC2626",
        color: "#DC2626",
        padding: "6px 14px",
        borderRadius: "16px",
        fontSize: "12px",
        fontWeight: 600,
        cursor: "pointer",
        whiteSpace: "nowrap",
        flexShrink: 0,
    },
};

export default DoctorLabTests;