// src/components/Video/useVideoCall.js
//
// The video call itself. The two browsers connect directly (WebRTC), and the
// Socket.io connection that chat already uses is only the "handshake" channel.
// Nothing is sent to a third-party video service.
//
//   const call = useVideoCall(appointmentId);
//   call.join(localStream, { cam, mic });   // start / enter the room
//   call.leave();
//   call.status        idle | joining | waiting | connecting | connected | failed | error
//   call.remoteStream  the other person's camera and microphone
//   call.peerCam / call.peerMic   whether the other person has them on
import { useState, useRef, useCallback, useEffect } from "react";
import { getSocket } from "../../socket";

export default function useVideoCall(appointmentId) {
    const [status, setStatus] = useState("idle");
    const [error, setError] = useState("");
    const [remoteStream, setRemoteStream] = useState(null);
    const [peerCam, setPeerCam] = useState(true);
    const [peerMic, setPeerMic] = useState(true);

    const socketRef = useRef(null);
    const pcRef = useRef(null);
    const sidRef = useRef(null);
    const iceRef = useRef([]);
    const localRef = useRef(null);
    const stateRef = useRef({ cam: true, mic: true });
    const pendingRef = useRef([]); // ICE candidates that arrived before the offer was applied
    const activeRef = useRef(false);
    const handlersRef = useRef(null);

    const closePc = useCallback(() => {
        if (pcRef.current) {
            pcRef.current.onicecandidate = null;
            pcRef.current.ontrack = null;
            pcRef.current.onconnectionstatechange = null;
            try { pcRef.current.close(); } catch (e) { /* already closed */ }
            pcRef.current = null;
        }
        pendingRef.current = [];
        setRemoteStream(null);
    }, []);

    const sendSignal = useCallback((type, data) => {
        const socket = socketRef.current;
        if (socket && sidRef.current) socket.emit("video:signal", { sid: sidRef.current, type, data });
    }, []);

    const createPc = useCallback(() => {
        closePc();
        const pc = new RTCPeerConnection({ iceServers: iceRef.current });
        pcRef.current = pc;

        if (localRef.current) {
            localRef.current.getTracks().forEach((track) => pc.addTrack(track, localRef.current));
        }
        pc.onicecandidate = (e) => {
            if (e.candidate) sendSignal("candidate", e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
        };
        pc.ontrack = (e) => {
            setRemoteStream(e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]));
        };
        pc.onconnectionstatechange = () => {
            if (pcRef.current !== pc) return;
            if (pc.connectionState === "connected") setStatus("connected");
            else if (pc.connectionState === "failed") setStatus("failed");
            else if (pc.connectionState === "disconnected") setStatus("connecting");
        };
        return pc;
    }, [closePc, sendSignal]);

    const flushPending = useCallback(async (pc) => {
        const list = pendingRef.current;
        pendingRef.current = [];
        for (const c of list) {
            try { await pc.addIceCandidate(c); } catch (e) { /* stale candidate */ }
        }
    }, []);

    const makeOffer = useCallback(async () => {
        const pc = pcRef.current;
        if (!pc) return;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal("offer", pc.localDescription);
    }, [sendSignal]);

    const emitJoin = useCallback(() => {
        const socket = socketRef.current;
        if (!socket) return;
        socket.emit("video:join", { appointmentId: Number(appointmentId) }, (res) => {
            if (!activeRef.current) return;
            if (!res || !res.ok) {
                setError((res && res.message) || "Could not join the call.");
                setStatus("error");
                return;
            }
            iceRef.current = res.iceServers || [];
            setStatus(res.peerPresent ? "connecting" : "waiting");
        });
    }, [appointmentId]);

    const detach = useCallback(() => {
        const socket = socketRef.current;
        const h = handlersRef.current;
        if (socket && h) {
            socket.off("video:peer-ready", h.onReady);
            socket.off("video:signal", h.onSignal);
            socket.off("video:peer-left", h.onLeft);
            socket.off("video:state", h.onState);
            socket.off("video:replaced", h.onReplaced);
            socket.off("connect", h.onConnect);
        }
        handlersRef.current = null;
    }, []);

    const leave = useCallback(() => {
        activeRef.current = false;
        const socket = socketRef.current;
        if (socket) socket.emit("video:leave");
        detach();
        closePc();
        sidRef.current = null;
        localRef.current = null;
        setPeerCam(true);
        setPeerMic(true);
        setStatus("idle");
    }, [detach, closePc]);

    const join = useCallback((stream, initial) => {
        const socket = getSocket();
        if (!socket) {
            setError("You are not logged in.");
            setStatus("error");
            return;
        }
        detach();
        socketRef.current = socket;
        localRef.current = stream;
        stateRef.current = { cam: initial ? initial.cam : true, mic: initial ? initial.mic : true };
        activeRef.current = true;
        setError("");
        setStatus("joining");

        const onReady = async ({ sid, initiator }) => {
            if (!activeRef.current) return;
            if (sid === sidRef.current && pcRef.current) return; // already handled
            sidRef.current = sid;
            createPc();
            setStatus("connecting");
            socket.emit("video:state", stateRef.current); // tell the other side if our camera is off
            if (initiator) {
                try { await makeOffer(); } catch (e) { setStatus("failed"); }
            }
        };

        const onSignal = async ({ sid, type, data }) => {
            if (!activeRef.current) return;
            try {
                if (type === "offer") {
                    if (sid !== sidRef.current || !pcRef.current) {
                        sidRef.current = sid;
                        createPc();
                        setStatus("connecting");
                        socket.emit("video:state", stateRef.current);
                    }
                    const pc = pcRef.current;
                    await pc.setRemoteDescription(data);
                    await flushPending(pc);
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    sendSignal("answer", pc.localDescription);
                } else if (type === "answer") {
                    const pc = pcRef.current;
                    if (sid !== sidRef.current || !pc || pc.signalingState !== "have-local-offer") return;
                    await pc.setRemoteDescription(data);
                    await flushPending(pc);
                } else if (type === "candidate") {
                    if (sid !== sidRef.current) return;
                    const pc = pcRef.current;
                    if (pc && pc.remoteDescription) {
                        try { await pc.addIceCandidate(data); } catch (e) { /* stale candidate */ }
                    } else {
                        pendingRef.current.push(data);
                    }
                }
            } catch (e) {
                setStatus("failed");
            }
        };

        const onLeft = () => {
            if (!activeRef.current) return;
            closePc();
            sidRef.current = null;
            setPeerCam(true);
            setPeerMic(true);
            setStatus("waiting");
        };
        const onState = (st) => {
            setPeerCam(st.cam !== false);
            setPeerMic(st.mic !== false);
        };
        const onReplaced = () => {
            leave();
            setError("You opened this consultation in another tab, so this one was closed.");
            setStatus("error");
        };
        const onConnect = () => {
            // The connection to the server dropped and came back: enter the room again.
            if (activeRef.current) emitJoin();
        };

        handlersRef.current = { onReady, onSignal, onLeft, onState, onReplaced, onConnect };
        socket.on("video:peer-ready", onReady);
        socket.on("video:signal", onSignal);
        socket.on("video:peer-left", onLeft);
        socket.on("video:state", onState);
        socket.on("video:replaced", onReplaced);
        socket.on("connect", onConnect);

        emitJoin();
    }, [detach, createPc, makeOffer, flushPending, sendSignal, closePc, emitJoin, leave]);

    // Tell the other person when we mute or switch the camera off.
    const sendState = useCallback((st) => {
        stateRef.current = st;
        const socket = socketRef.current;
        if (socket && activeRef.current) socket.emit("video:state", st);
    }, []);

    // After a failed connection: enter the room again (starts a fresh handshake).
    const retry = useCallback(() => {
        if (!activeRef.current) return;
        closePc();
        sidRef.current = null;
        setStatus("joining");
        emitJoin();
    }, [closePc, emitJoin]);

    // Leaving the page ends the call.
    useEffect(() => () => {
        if (activeRef.current) leave();
    }, [leave]);

    return { status, error, remoteStream, peerCam, peerMic, join, leave, sendState, retry };
}