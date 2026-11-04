const specialtyInfo = [
    {
        name: "Dermatology",
        text: "A specialised branch of medicine that focuses on hair, nails, and skin-related disorders, including conditions affecting the mouth, eyelids, and nose.",
    },
    {
        name: "Obstetrics and Gynaecology",
        text: "Two major medical specialities focused on women's reproductive health — obstetrics covers pregnancy and childbirth, gynaecology covers reproductive health issues.",
    },
    {
        name: "General Physician / Internal Medicine",
        text: "General Physicians provide a broad range of non-surgical medical and health care, while internal medicine physicians specialise in complex adult care.",
    },
    {
        name: "Paediatrics",
        text: "Focuses on the health and medical care of children, infants, and young adults.",
    },
    {
        name: "Psychiatry",
        text: "A specialised area of medicine focused on the detection, treatment, and prevention of emotional, behavioural, and mental health disorders.",
    },
    {
        name: "Neurology",
        text: "A medical branch focused on diagnosing and treating nervous system disorders, including the brain, nerves, muscles, and blood vessels.",
    },
    {
        name: "Endocrinology",
        text: "Concerned with the endocrine system and the hormones that regulate metabolism, growth, and development.",
    },
    {
        name: "Cardiology",
        text: "A specialty of internal medicine focused on heart-related disorders such as coronary artery disease, heart failure, and valvular conditions.",
    },
    {
        name: "Gastroenterology / GI Medicine",
        text: "Focuses on the functions and diseases of the digestive tract, liver, bile ducts, gallbladder, and pancreas.",
    },
];

function SpecialtyInfo() {
    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Specialities — Expertise You Can Trust</h2>
            <p style={styles.intro}>
                A medical specialty is a specific area of medical practice focused on
                a defined set of diseases, patients, or skills. Here's a look at the
                specialities available on ApolloCare:
            </p>
            <ul style={styles.list}>
                {specialtyInfo.map((item, i) => (
                    <li key={i} style={styles.listItem}>
                        <span style={styles.name}>{item.name}</span> — {item.text}
                    </li>
                ))}
            </ul>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1100px",
        margin: "50px auto",
        padding: "0 40px",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "12px",
    },
    intro: {
        color: "#374151",
        fontSize: "15px",
        lineHeight: "1.7",
        marginBottom: "20px",
    },
    list: {
        listStyle: "disc",
        paddingLeft: "22px",
        margin: 0,
    },
    listItem: {
        color: "#374151",
        fontSize: "14.5px",
        lineHeight: "1.8",
        marginBottom: "14px",
    },
    name: {
        fontWeight: 700,
        color: "#1F2937",
    },
};

export default SpecialtyInfo;