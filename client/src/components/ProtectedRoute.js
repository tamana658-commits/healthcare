// src/components/ProtectedRoute.js
//
// Wraps any route that should only be reachable while logged in — and
// optionally, only by a specific role. Right now, every route in App.js
// is reachable by anyone regardless of auth state; pages just quietly
// show zeros or an error message if the token is missing. This fixes
// that by bouncing an unauthenticated (or wrong-role) visitor to /login
// before the page ever renders.
//
// Usage:
//   <Route path="/patient-dashboard" element={
//     <ProtectedRoute><PatientDashboard /></ProtectedRoute>
//   } />
//
//   // restrict to one role:
//   <Route path="/admin-dashboard" element={
//     <ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>
//   } />
//
// NOTE: this is a UX guard, not a security boundary — the backend must
// (and, per the review, already does) independently re-check role on
// every request. This only prevents a logged-out or wrong-role user from
// seeing a broken/empty page in the browser.

import { Navigate } from "react-router-dom";

function ProtectedRoute({ children, allowedRoles, loginPath = "/login" }) {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token) {
        return <Navigate to={loginPath} replace />;
    }

    if (allowedRoles && !allowedRoles.includes(role)) {
        // Logged in, but wrong role — send them to their own dashboard
        // instead of a generic error page.
        const fallback =
            role === "admin" ? "/admin-dashboard" :
            role === "doctor" ? "/doctor-dashboard" :
            "/patient-dashboard";
        return <Navigate to={fallback} replace />;
    }

    return children;
}

export default ProtectedRoute;