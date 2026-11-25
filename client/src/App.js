// src/App.js
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Home from "./pages/Home";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import PatientDashboard from './pages/PatientDashboard';
import AdminDashboard from './pages/AdminDashboard';
import DoctorList from './pages/DoctorList';
import FindDoctors from './pages/Doctors';
import Medicines from './pages/Medicines';
import { CartProvider } from './context/CartContext';
import Cart from './pages/Cart';
import DoctorDashboard from "./pages/DoctorDashboard";
import BookAppointment from "./pages/BookAppointment";
import MyAppointments from "./pages/MyAppointments";
import DoctorAppointments from "./pages/DoctorAppointments";
import MyOrders from "./pages/MyOrders";
import About from "./pages/About";
import Contact from "./pages/Contact";
import DoctorAvailability from "./pages/DoctorAvailability";
import DoctorLabTests from "./pages/DoctorLabTests";
import Prescription from "./pages/Prescription";
import MedicalHistory from "./pages/MedicalHistory";
import Membership from "./pages/Membership";
import MyMembership from "./pages/MyMembership";
import LabTests from "./pages/LabTests";
import ScheduleLabTest from "./pages/ScheduleLabTest";
import MyLabBookings from "./pages/MyLabBookings";
import Health from "./pages/Health";
import ProtectedRoute from "./components/ProtectedRoute";
import Message from "./pages/Messages";
import VideoConsultation from "./pages/VideoConsultation";



function App() {
    return (
        <CartProvider>
            <BrowserRouter>
                <Header />
                <Routes>
                    {/* Public routes */}
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password/:token" element={<ResetPassword />} />
                    <Route path="/doctors" element={<DoctorList />} />
                    <Route path="/doctors/search" element={<FindDoctors />} />
                    <Route path="/medicines" element={<Medicines />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/membership" element={<Membership />} />
                    <Route path="/lab-tests" element={<LabTests />} />

                    <Route path="/health" element={<Health />} />

                    <Route path="/cart" element={
                        <ProtectedRoute allowedRoles={["patient"]}><Cart /></ProtectedRoute>
                    } />
                    <Route path="/prescriptions/:appointmentId" element={
                        <ProtectedRoute><Prescription /></ProtectedRoute>
                    } />

                    {/* Protected — patient only */}
                    <Route path="/patient-dashboard" element={
                        <ProtectedRoute allowedRoles={["patient"]}><PatientDashboard /></ProtectedRoute>
                    } />
                    <Route path="/book-appointment/:doctorId" element={
                        <ProtectedRoute allowedRoles={["patient"]}><BookAppointment /></ProtectedRoute>
                    } />
                    <Route path="/my-appointments" element={
                        <ProtectedRoute allowedRoles={["patient"]}><MyAppointments /></ProtectedRoute>
                    } />
                    <Route path="/my-orders" element={
                        <ProtectedRoute allowedRoles={["patient"]}><MyOrders /></ProtectedRoute>
                    } />
                    <Route path="/medical-history" element={
                        <ProtectedRoute allowedRoles={["patient"]}><MedicalHistory /></ProtectedRoute>
                    } />
                    <Route path="/schedule-lab-test/:bookingId" element={
                        <ProtectedRoute allowedRoles={["patient"]}><ScheduleLabTest /></ProtectedRoute>
                    } />
                    <Route path="/my-lab-bookings" element={
                        <ProtectedRoute allowedRoles={["patient"]}><MyLabBookings /></ProtectedRoute>
                    } />
                    <Route path="/my-membership" element={
                        <ProtectedRoute allowedRoles={["patient"]}><MyMembership /></ProtectedRoute>
                    } />

                    <Route path="/doctor-dashboard" element={
                        <ProtectedRoute allowedRoles={["doctor"]}><DoctorDashboard /></ProtectedRoute>
                    } />
                    <Route path="/doctor-appointments" element={
                        <ProtectedRoute allowedRoles={["doctor"]}><DoctorAppointments /></ProtectedRoute>
                    } />
                    <Route path="/doctor-availability" element={
                        <ProtectedRoute allowedRoles={["doctor"]}><DoctorAvailability /></ProtectedRoute>
                    } />
                    <Route path="/doctor-lab-tests" element={
                        <ProtectedRoute allowedRoles={["doctor"]}><DoctorLabTests /></ProtectedRoute>
                    } />

                    <Route path="/admin-dashboard" element={
                        <ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>
                    } />

                     <Route path="/messages" element={
                        <ProtectedRoute><Message /></ProtectedRoute>
                    } />


                    <Route path="/video/:appointmentId" element={
                        <ProtectedRoute allowedRoles={["patient", "doctor"]}><VideoConsultation /></ProtectedRoute>
                    } />

                    <Route path="*" element={<Navigate to="/login" />} />
                </Routes>

                
                <Footer />
            </BrowserRouter>
        </CartProvider>
    );
}

export default App;