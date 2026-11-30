"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

const INDIA = [22.5, 79];
// value: {lat, lng} | null. Pass onChange to let the user pick a pin.
export default function MapPicker({ value, onChange }) {
  const el = useRef(null), map = useRef(null), pin = useRef(null), L = useRef(null), cb = useRef(onChange);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState("");
  cb.current = onChange;

  useEffect(() => {
    let dead = false;
    import("leaflet").then((m) => {
      if (dead) return;
      L.current = m.default || m;
      map.current = L.current.map(el.current).setView(INDIA, 4);
      L.current.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map.current);
      map.current.on("click", (e) => { const p = e.latlng.wrap(); cb.current?.({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }); });
      setReady(true);
    });
    return () => { dead = true; map.current?.remove(); map.current = null; pin.current = null; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (value) setMsg("");
    pin.current?.remove(); pin.current = null;
    if (!value) return;
    pin.current = L.current.circleMarker([value.lat, value.lng], { radius: 10, color: "#b91c1c", fillOpacity: 0.7 }).addTo(map.current);
    map.current.setView([value.lat, value.lng], Math.max(map.current.getZoom(), 16));
  }, [ready, value?.lat, value?.lng]);

  function useGps() {
    const manual = "Tap the map or type coordinates to set the location instead.";
    if (!navigator.geolocation) return setMsg(`GPS is not available. ${manual}`);
    setMsg("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setMsg(""); cb.current({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); },
      () => setMsg(`Could not read GPS (permission denied or unavailable). ${manual}`),
      { enableHighAccuracy: true, timeout: 10000 });
  }
  function manual(e) {
    const m = e.target.value.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
    if (!m) return setMsg(e.target.value ? "Use the format: 31.2536, 75.7036" : "");
    const lat = +m[1], lng = +m[3];
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return setMsg("Coordinates are out of range");
    setMsg(""); cb.current({ lat, lng });
  }
  return (
    <div className="space-y-2">
      {onChange && (
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className="btn-alt" onClick={useGps}>Use my GPS location</button>
          <label className="lbl flex-1">Or type latitude, longitude<input className="input" placeholder="31.2536, 75.7036" onBlur={manual} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); manual(e); } }} /></label>
          {value && <button type="button" className="btn-alt" onClick={() => cb.current(null)}>Remove pin</button>}
        </div>
      )}
      <div ref={el} className="h-64 w-full rounded-lg border border-slate-300" aria-label="Map" role="region" />
      <p className="text-sm text-slate-600" aria-live="polite">{msg || (value ? `Pin: ${value.lat}, ${value.lng}` : onChange ? "Tap the map to place a pin." : "")}</p>
    </div>
  );
}
