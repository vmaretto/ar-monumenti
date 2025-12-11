"use client";

import { useEffect, useRef, useState } from "react";

export default function Home() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("Pronto");

  useEffect(() => {
    let rafId = null;
    let stream = null;

    async function startCamera() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      videoRef.current.srcObject = stream;

      await new Promise((res) => (videoRef.current.onloadedmetadata = res));
      await videoRef.current.play();

      resizeCanvas();
      rafId = requestAnimationFrame(drawOverlay);
      setStatus("Fotocamera attiva");
    }

    function resizeCanvas() {
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!v || !c || !v.videoWidth) return;
      c.width = v.videoWidth;
      c.height = v.videoHeight;
    }

    function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
      const words = (text || "").split(" ");
      let line = "";
      for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + " ";
        if (ctx.measureText(test).width > maxWidth && i > 0) {
          ctx.fillText(line, x, y);
          line = words[i] + " ";
          y += lineHeight;
        } else {
          line = test;
        }
      }
      ctx.fillText(line, x, y);
    }

    function drawCallout(ctx, w, h, cItem) {
      const boxW = Math.round(w * 0.44);
      const boxH = Math.round(h * 0.16);
      const pad = Math.round(w * 0.03);

      let bx = pad,
        by = pad;
      if (cItem.screenHint === "top-right") {
        bx = w - boxW - pad;
        by = pad;
      }
      if (cItem.screenHint === "bottom-left") {
        bx = pad;
        by = h - boxH - pad;
      }
      if (cItem.screenHint === "bottom-right") {
        bx = w - boxW - pad;
        by = h - boxH - pad;
      }

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = "white";
      ctx.font = `${Math.round(h * 0.032)}px system-ui`;
      ctx.fillText(cItem.title ?? "", bx + 12, by + 34);

      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = `${Math.round(h * 0.028)}px system-ui`;
      wrapText(ctx, cItem.text ?? "", bx + 12, by + 64, boxW - 24, Math.round(h * 0.035));
    }

    function drawOverlay() {
      const c = canvasRef.current;
      const v = videoRef.current;
      if (!c || !v || !c.width) return;

      const ctx = c.getContext("2d");
      const w = c.width,
        h = c.height;

      ctx.clearRect(0, 0, w, h);

      // mirino
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.2, h * 0.3, w * 0.6, h * 0.4);

      // header
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, w, h * 0.12);
      ctx.fillStyle = "white";
      ctx.font = `${Math.round(h * 0.04)}px system-ui`;

      const title = result?.monument?.name ? `${result.monument.name}` : "Inquadra un monumento";
      ctx.fillText(title, w * 0.03, h * 0.075);

      // callouts
      const callouts = result?.callouts ?? [];
      for (const cItem of callouts.slice(0, 3)) {
        drawCallout(ctx, w, h, cItem);
      }

      rafId = requestAnimationFrame(drawOverlay);
    }

    startCamera();

    window.addEventListener("resize", resizeCanvas);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [result]);

  async function captureFrameBlob(quality = 0.85, maxW = 1024) {
    const v = videoRef.current;
    if (!v) throw new Error("Video non disponibile");

    const vw = v.videoWidth,
      vh = v.videoHeight;
    const scale = Math.min(1, maxW / vw);
    const tw = Math.round(vw * scale);
    const th = Math.round(vh * scale);

    const tmp = document.createElement("canvas");
    tmp.width = tw;
    tmp.height = th;
    tmp.getContext("2d").drawImage(v, 0, 0, tw, th);

    return await new Promise((resolve) => tmp.toBlob(resolve, "image/jpeg", quality));
  }

  async function onScan() {
    try {
      setStatus("Invio frame...");
      const blob = await captureFrameBlob();
      const form = new FormData();
      form.append("image", blob, "frame.jpg");

      const res = await fetch("/api/vision", { method: "POST", body: form });
      if (!res.ok) throw new Error("Errore /api/vision");

      const data = await res.json();
      setResult(data);
      setStatus("Risposta ricevuta");
    } catch (e) {
      console.error(e);
      setStatus("Errore (vedi console)");
    }
  }

  return (
    <main style={{ width: "100vw", height: "100vh", overflow: "hidden", background: "#000" }}>
      <video
        ref={videoRef}
        style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }}
        muted
        playsInline
      />
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", width: "100%", height: "100%", pointerEvents: "none" }}
      />

      <div
        style={{
          position: "absolute",
          left: 12,
          bottom: 12,
          display: "flex",
          gap: 10,
          alignItems: "center",
          background: "rgba(0,0,0,0.55)",
          padding: "10px 12px",
          borderRadius: 12,
          border: "1px solid rgba(255,255,255,0.2)",
        }}
      >
        <button
          onClick={onScan}
          style={{
            background: "#1f6feb",
            color: "#fff",
            border: 0,
            padding: "10px 12px",
            borderRadius: 10,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Scan
        </button>
        <span style={{ color: "#ddd", fontSize: 13 }}>{status}</span>
      </div>
    </main>
  );
}