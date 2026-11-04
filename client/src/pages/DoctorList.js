import { useNavigate } from 'react-router-dom';
import SpecialtyList from '../components/Doctor/SpecialtyList';
import FindDoctorSteps from '../components/Doctor/FindDoctorSteps';
import CityDoctors from '../components/Doctor/CityDoctors';
import SpecialtyInfo from '../components/Doctor/SpecialtyInfo';


function DoctorList() {
    const navigate = useNavigate();

    const handleSpecialtyClick = (specialtyName) => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // FIXED — this used to only console.log the form values and do
    // nothing else, so submitting the "Find a Doctor in 3 easy steps"
    // form appeared to do nothing. Now it builds the same query string
    // SpecialtyList.js and CityDoctors.js already use and navigates to
    // the real results page. `date` and `location` aren't supported
    // filters on the backend yet (doctorController.getAllDoctors only
    // accepts ?specialty= and ?city=), so they're intentionally left out
    // of the query for now rather than silently ignored server-side —
    // if/when the backend adds date or location filtering, add them here.
    const handleStepsSubmit = ({ speciality }) => {
        const params = new URLSearchParams();
        if (speciality) params.set("specialty", speciality);
        navigate(`/doctors/search?${params.toString()}`);
    };

    return (
        <div>
            <section style={styles.hero}>
                <div style={styles.heroInner}>
                    <h1 style={styles.heading}>Find the right doctor, right now</h1>
                </div>
            </section>

            <SpecialtyList onSelect={handleSpecialtyClick} />

            <FindDoctorSteps onSubmit={handleStepsSubmit} />

            <CityDoctors />

            <SpecialtyInfo />
        </div>
    );
}

const styles = {
    hero: {
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%) ",
        padding: "50px 0 60px",
        textAlign: "center",
        color: "#000",
    },
    heroInner: {
        maxWidth: "1300px",
        margin: "0 auto",
        padding: "0 40px",
    },
    heading: {
        fontSize: "32px",
        color: "#000",
        marginBottom: "24px",
        fontFamily: "'Poppins', sans-serif",
    },
    searchBar: {
        maxWidth: "600px",
        margin: "0 auto",
        display: "flex",
        background: "#fff",
        borderRadius: "8px",
        overflow: "hidden",
    },
    input: {
        flex: 1,
        border: "none",
        padding: "14px 16px",
        fontSize: "15px",
    },
    searchBtn: {
        background: "#4ca0ab",
        color: "#fff",
        border: "none",
        padding: "0 20px",
        fontWeight: 600,
    },

};

export default DoctorList;