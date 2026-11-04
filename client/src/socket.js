// src/socket.js
import { io } from "socket.io-client";
import { API_BASE } from "./config";

const SOCKET_BASE = API_BASE.replace(/\/api\/?$/, "");

let socket = null;
let socketToken = null;

export function getSocket() {
    const token = localStorage.getItem("token");
    if (!token) {
        disconnectSocket();
        return null;
    }
    // A different user logged in on this tab: drop the old connection.
    if (socket && socketToken !== token) {
        disconnectSocket();
    }
    if (!socket) {
        socket = io(SOCKET_BASE, { auth: { token }, autoConnect: true });
        socketToken = token;
    }
    return socket;
}

export function disconnectSocket() {
    if (socket) {
        socket.disconnect(); 
        socket = null;
        socketToken = null;
    }
}