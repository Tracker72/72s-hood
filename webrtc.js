// 72's HOOD — Real Peer-to-Peer WebRTC Module (Audio, Video & Screen Share)
// Uses Supabase Realtime Broadcast for signaling — zero extra server required!
// General room = Audio Only | Private room = Audio + Video + Screen Share

window.HoodRTC = (function () {
  const ICE_SERVERS = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  };

  let signalChannel = null;
  let localStream = null;
  let screenStream = null;
  let activeRoom = null; // 'general' | 'private' | null
  let myUserId = null;
  let peers = {}; // peerId -> RTCPeerConnection
  let remoteStreams = {}; // peerId -> MediaStream
  let onStateChange = () => {};

  function setListener(fn) {
    if (typeof fn === "function") onStateChange = fn;
  }

  function getRemoteStreams() {
    return remoteStreams;
  }

  function getLocalStream() {
    return localStream;
  }

  function getScreenStream() {
    return screenStream;
  }

  function getActiveRoom() {
    return activeRoom;
  }

  async function joinRoom(room, userId, { video = false } = {}) {
    await leaveRoom();
    activeRoom = room;
    myUserId = userId;

    // Audio-only enforced in General room
    const wantVideo = room === "private" && Boolean(video);
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: wantVideo
      });
    } catch (err) {
      // Allow joining even if mic/camera denied (listener mode)
      localStream = null;
      console.warn("Media device access skipped:", err?.message || err);
    }

    const client = window.HoodBackend?.getClient?.();
    if (!client) {
      onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      return { ok: true, mode: "local" };
    }

    signalChannel = client.channel(`rtc-${room}`, {
      config: { broadcast: { self: false } }
    });

    signalChannel
      .on("broadcast", { event: "rtc-signal" }, async ({ payload }) => {
        if (!payload || payload.to && payload.to !== myUserId) return;
        const fromId = payload.from;
        if (!fromId || fromId === myUserId) return;

        if (payload.type === "join") {
          const pc = createPeer(fromId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignal({ type: "offer", to: fromId, sdp: offer });
        } else if (payload.type === "offer") {
          const pc = createPeer(fromId);
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({ type: "answer", to: fromId, sdp: answer });
        } else if (payload.type === "answer") {
          const pc = peers[fromId];
          if (pc) await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        } else if (payload.type === "ice" && payload.candidate) {
          const pc = peers[fromId];
          if (pc) {
            try { await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch (_) {}
          }
        } else if (payload.type === "leave") {
          closePeer(fromId);
        }
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          sendSignal({ type: "join" });
        }
      });

    onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
    return { ok: true, mode: "live" };
  }

  function createPeer(peerId) {
    if (peers[peerId]) return peers[peerId];
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peers[peerId] = pc;

    if (localStream) {
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    }
    if (screenStream) {
      screenStream.getTracks().forEach(track => pc.addTrack(track, screenStream));
    }

    pc.onicecandidate = ev => {
      if (ev.candidate) {
        sendSignal({ type: "ice", to: peerId, candidate: ev.candidate });
      }
    };

    pc.ontrack = ev => {
      if (ev.streams && ev.streams[0]) {
        remoteStreams[peerId] = ev.streams[0];
        onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      }
    };

    pc.onconnectionstatechange = () => {
      if (["failed", "closed", "disconnected"].includes(pc.connectionState)) {
        closePeer(peerId);
      }
    };

    return pc;
  }

  function closePeer(peerId) {
    if (peers[peerId]) {
      try { peers[peerId].close(); } catch (_) {}
      delete peers[peerId];
    }
    if (remoteStreams[peerId]) {
      delete remoteStreams[peerId];
    }
    onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
  }

  function sendSignal(data) {
    if (!signalChannel) return;
    signalChannel.send({
      type: "broadcast",
      event: "rtc-signal",
      payload: { ...data, from: myUserId }
    });
  }

  function setMicMuted(muted) {
    if (!localStream) return;
    localStream.getAudioTracks().forEach(t => { t.enabled = !muted; });
  }

  async function toggleCamera(enable) {
    if (activeRoom !== "private") return { ok: false, error: "Video is only allowed in Private Zone." };
    if (!enable) {
      if (localStream) {
        localStream.getVideoTracks().forEach(t => { t.stop(); localStream.removeTrack(t); });
      }
      onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      return { ok: true, active: false };
    }
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: true });
      const vTrack = cam.getVideoTracks()[0];
      if (!localStream) localStream = new MediaStream();
      localStream.addTrack(vTrack);
      Object.values(peers).forEach(pc => {
        pc.addTrack(vTrack, localStream);
      });
      onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      return { ok: true, active: true };
    } catch (err) {
      return { ok: false, error: err?.message || "Camera permission denied." };
    }
  }

  async function toggleScreenShare(enable) {
    if (activeRoom !== "private") return { ok: false, error: "Screen Share is only allowed in Private Zone." };
    if (!enable) {
      if (screenStream) {
        screenStream.getTracks().forEach(t => t.stop());
        screenStream = null;
      }
      onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      return { ok: true, active: false };
    }
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const track = screenStream.getVideoTracks()[0];
      track.onended = () => {
        screenStream = null;
        onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      };
      Object.values(peers).forEach(pc => {
        pc.addTrack(track, screenStream);
      });
      onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
      return { ok: true, active: true };
    } catch (err) {
      return { ok: false, error: err?.message || "Screen share cancelled." };
    }
  }

  async function leaveRoom() {
    if (signalChannel) {
      try { sendSignal({ type: "leave" }); } catch (_) {}
      const client = window.HoodBackend?.getClient?.();
      if (client) await client.removeChannel(signalChannel);
      signalChannel = null;
    }
    Object.keys(peers).forEach(id => closePeer(id));
    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
      localStream = null;
    }
    if (screenStream) {
      screenStream.getTracks().forEach(t => t.stop());
      screenStream = null;
    }
    activeRoom = null;
    remoteStreams = {};
    onStateChange({ activeRoom, localStream, remoteStreams, screenStream });
  }

  return {
    setListener,
    joinRoom,
    leaveRoom,
    setMicMuted,
    toggleCamera,
    toggleScreenShare,
    getRemoteStreams,
    getLocalStream,
    getScreenStream,
    getActiveRoom
  };
})();
