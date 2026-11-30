"use client";
import { useState } from "react";
import { MAX_IMAGES, MAX_IMAGE_BYTES } from "@/lib/constants";
import { ErrorText } from "./client";

function send(file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(), fd = new FormData();
    fd.append("file", file);
    x.open("POST", "/api/upload");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} x.status < 300 ? resolve(d.id) : reject(new Error(d.error || "Upload failed")); };
    x.onerror = () => reject(new Error("Network error during upload"));
    x.send(fd);
  });
}
export default function ImageUploader({ images, setImages, setBusy }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  async function pick(e) {
    const files = [...e.target.files];
    e.target.value = "";
    setError("");
    if (images.length + files.length > MAX_IMAGES) return setError(`You can attach up to ${MAX_IMAGES} images.`);
    setBusy(true);
    for (const f of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > MAX_IMAGE_BYTES) { setError(`${f.name}: use a JPEG, PNG or WebP up to 4 MB.`); continue; }
      try {
        setProgress(0);
        const id = await send(f, setProgress);
        setImages((x) => [...x, { id, preview: URL.createObjectURL(f), name: f.name }]);
      } catch (err) { setError(`${f.name}: ${err.message}`); }
    }
    setProgress(null); setBusy(false);
  }
  return (
    <div className="space-y-2">
      <label className="lbl">Photos (up to {MAX_IMAGES}, 4 MB each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} disabled={progress !== null} className="input" /></label>
      {progress !== null && <div className="flex items-center gap-2 text-sm"><progress value={progress} max="100" className="flex-1" aria-label="Upload progress" />{progress}%</div>}
      <ErrorText>{error}</ErrorText>
      <ul className="flex flex-wrap gap-3">
        {images.map((i) => (
          <li key={i.id} className="w-28">
            <img src={i.preview} alt={`Preview of ${i.name}`} className="h-24 w-28 rounded-lg object-cover" />
            <button type="button" className="mt-1 text-sm text-red-700 underline" onClick={() => setImages((x) => x.filter((y) => y.id !== i.id))}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
