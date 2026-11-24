"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const RAMPS: Record<string, string> = {
  Klasik: " .:-=+*#%@",
  Detaylı: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  Blok: " ░▒▓█",
  Rakam: " 1234567890",
  Minimal: " .oO@",
};

type Src = { el: HTMLVideoElement | HTMLImageElement; kind: "video" | "image" };

export default function AsciiPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const workRef = useRef<HTMLCanvasElement | null>(null);
  const srcRef = useRef<Src | null>(null);
  const rafRef = useRef(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cols, setCols] = useState(110);
  const [ramp, setRamp] = useState("Detaylı");
  const [color, setColor] = useState(true);
  const [edges, setEdges] = useState(0.5);
  const [thresh, setThresh] = useState(0.06);
  const [bright, setBright] = useState(1.2);
  const [sat, setSat] = useState(1.6);
  const [invert, setInvert] = useState(false);
  const [hasSrc, setHasSrc] = useState(false);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(true);

  const opts = useRef({ cols, ramp, color, edges, thresh, bright, sat, invert });
  opts.current = { cols, ramp, color, edges, thresh, bright, sat, invert };

  const draw = useCallback(() => {
    const s = srcRef.current;
    const canvas = canvasRef.current;
    if (!s || !canvas) return;
    const el = s.el;
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
    const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
    if (!w || !h) return;
    const o = opts.current;
    const C = o.cols;
    const CH = 0.55; // hücre yükseklik/genişlik
    const R = Math.max(1, Math.round((C * h) / w * CH));

    const work = (workRef.current ??= document.createElement("canvas"));
    work.width = C;
    work.height = R;
    const wctx = work.getContext("2d", { willReadFrequently: true })!;
    wctx.drawImage(el, 0, 0, C, R);
    const data = wctx.getImageData(0, 0, C, R).data;

    // parlaklık
    const lum = new Float32Array(C * R);
    for (let i = 0; i < C * R; i++) {
      lum[i] =
        (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
    }

    const cw = 8;
    const chh = Math.round(cw / CH);
    canvas.width = C * cw;
    canvas.height = R * chh;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `bold ${Math.round(cw / 0.6)}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textBaseline = "top";

    const chars = Array.from(RAMPS[o.ramp]);
    const n = chars.length;
    const EDGE = ["-", "\\", "|", "/"];

    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const i = y * C + x;
        let l = lum[i] * o.bright;
        if (o.invert) l = 1 - l;
        l = Math.min(1, l);
        if (lum[i] < o.thresh) continue;

        let ch = chars[Math.min(n - 1, Math.floor(l * (n - 1) + 0.5))];

        if (o.edges > 0 && x > 0 && y > 0 && x < C - 1 && y < R - 1) {
          const gx =
            -lum[i - C - 1] - 2 * lum[i - 1] - lum[i + C - 1] +
            lum[i - C + 1] + 2 * lum[i + 1] + lum[i + C + 1];
          const gy =
            -lum[i - C - 1] - 2 * lum[i - C] - lum[i - C + 1] +
            lum[i + C - 1] + 2 * lum[i + C] + lum[i + C + 1];
          const mag = Math.hypot(gx, gy) / 4;
          if (mag > 0.8 - 0.6 * o.edges && lum[i] > 0.12) {
            const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 90 + 360) % 180;
            ch = EDGE[Math.floor((ang + 22.5) / 45) % 4];
          }
        }
        if (ch === " ") continue;

        if (o.color) {
          let r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
          const m = (r + g + b) / 3;
          r = m + (r - m) * o.sat; g = m + (g - m) * o.sat; b = m + (b - m) * o.sat;
          const k = o.bright;
          ctx.fillStyle = `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
        } else {
          const v = (l * 255) | 0;
          ctx.fillStyle = `rgb(${v},${v},${v})`;
        }
        ctx.fillText(ch, x * cw, y * chh);
      }
    }
  }, []);

  useEffect(() => {
    const loop = () => {
      draw();
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    stopStream();
    const url = URL.createObjectURL(f);
    if (f.type.startsWith("video/")) {
      const v = document.createElement("video");
      v.src = url;
      v.loop = true;
      v.muted = true;
      v.playsInline = true;
      v.onloadeddata = () => {
        srcRef.current = { el: v, kind: "video" };
        setHasSrc(true);
        setPlaying(true);
        v.play();
      };
    } else {
      const im = new Image();
      im.onload = () => {
        srcRef.current = { el: im, kind: "image" };
        setHasSrc(true);
      };
      im.src = url;
    }
  };

  const useCamera = async () => {
    try {
      stopStream();
      const st = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = st;
      const v = document.createElement("video");
      v.srcObject = st;
      v.muted = true;
      v.playsInline = true;
      await v.play();
      srcRef.current = { el: v, kind: "video" };
      setHasSrc(true);
      setPlaying(true);
    } catch {
      alert("Kamera açılamadı");
    }
  };

  const togglePlay = () => {
    const s = srcRef.current;
    if (s?.kind !== "video") return;
    const v = s.el as HTMLVideoElement;
    if (v.paused) { v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  };

  const savePng = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "ascii.png";
    a.click();
  };

  const toggleRec = () => {
    const c = canvasRef.current;
    if (!c) return;
    if (recording) { recRef.current?.stop(); return; }
    const st = c.captureStream(30);
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(st, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
      a.download = "ascii.webm";
      a.click();
      setRecording(false);
    };
    rec.start();
    recRef.current = rec;
    setRecording(true);
  };

  const Slider = (p: { label: string; v: number; set: (n: number) => void; min: number; max: number; step: number }) => (
    <label className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
      <span className="w-20 shrink-0">{p.label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.v}
        onChange={(e) => p.set(+e.target.value)} className="flex-1" />
      <span className="w-10 text-right tabular-nums">{p.v}</span>
    </label>
  );

  const btn = "rounded-lg px-3 py-2 text-sm font-medium";
  const btnStyle = { background: "var(--surface)", color: "var(--text-main)", border: "1px solid var(--border)" };

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-3 p-4 pb-28">
      <h1 className="text-xl font-bold" style={{ color: "var(--text-main)" }}>ASCII Dönüştürücü</h1>

      <div className="flex flex-wrap gap-2">
        <label className={`${btn} cursor-pointer`} style={{ background: "var(--header-bg)", color: "#fff" }}>
          Video / Resim seç
          <input type="file" accept="video/*,image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button className={btn} style={btnStyle} onClick={useCamera}>Kamera</button>
        <button className={btn} style={btnStyle} onClick={togglePlay} disabled={!hasSrc}>{playing ? "Durdur" : "Oynat"}</button>
        <button className={btn} style={btnStyle} onClick={savePng} disabled={!hasSrc}>PNG</button>
        <button className={btn} style={{ ...btnStyle, color: recording ? "#e11" : undefined }} onClick={toggleRec} disabled={!hasSrc}>
          {recording ? "Kaydı bitir" : "Video kaydet"}
        </button>
      </div>

      <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-black">
        <canvas ref={canvasRef} className="max-h-[70vh] w-full object-contain" style={{ display: hasSrc ? "block" : "none" }} />
        {!hasSrc && <p className="p-10 text-sm text-gray-500">Video veya resim seç</p>}
      </div>

      <div className="flex flex-col gap-2 rounded-xl p-3" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <Slider label="Çözünürlük" v={cols} set={setCols} min={30} max={240} step={5} />
        <Slider label="Parlaklık" v={bright} set={setBright} min={0.5} max={2.5} step={0.05} />
        <Slider label="Doygunluk" v={sat} set={setSat} min={0} max={3} step={0.1} />
        <Slider label="Kenar" v={edges} set={setEdges} min={0} max={1} step={0.05} />
        <Slider label="Eşik" v={thresh} set={setThresh} min={0} max={0.5} step={0.01} />
        <div className="flex flex-wrap items-center gap-3 text-sm" style={{ color: "var(--text-main)" }}>
          <select value={ramp} onChange={(e) => setRamp(e.target.value)} className="rounded border px-2 py-1" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
            {Object.keys(RAMPS).map((k) => <option key={k}>{k}</option>)}
          </select>
          <label className="flex items-center gap-1"><input type="checkbox" checked={color} onChange={(e) => setColor(e.target.checked)} />Renkli</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} />Ters</label>
        </div>
      </div>
    </main>
  );
}
