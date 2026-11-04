import { disconnectSocket } from "../socket";

export function clearSession() {
    disconnectSocket();
    ["user_id", "role", "name", "token"].forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new Event("authchange"));
}