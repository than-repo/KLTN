"use client";

import { useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

export function ImageCropDialog({
  file,
  title,
  aspect,
  onCancel,
  onCrop,
}: {
  file: File;
  title: string;
  aspect: number;
  onCancel: () => void;
  onCrop: (file: File) => void | Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const modal = dialog.current;
    const url = URL.createObjectURL(file);
    modal?.showModal();
    const frame = requestAnimationFrame(() => setSource(url));
    return () => {
      cancelAnimationFrame(frame);
      modal?.close();
      URL.revokeObjectURL(url);
    };
  }, [file]);

  async function applyCrop() {
    if (!area || busy) return;
    setBusy(true);
    setError("");
    try {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(area.width, area.height));
      canvas.width = Math.max(1, Math.round(area.width * scale));
      canvas.height = Math.max(1, Math.round(area.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image processing is unavailable.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        image,
        area.x,
        area.y,
        area.width,
        area.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9),
      );
      if (!blob) throw new Error("Unable to crop the image.");
      await onCrop(
        new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
          type: blob.type,
        }),
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to crop the image.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-border bg-card p-5 text-foreground backdrop:bg-black/50"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <div className="relative h-[min(42dvh,20rem)] bg-black">
        {source && (
          <Cropper
            aspect={aspect}
            crop={crop}
            image={source}
            onCropChange={setCrop}
            onCropComplete={(_, pixels) => setArea(pixels)}
            onZoomChange={setZoom}
            zoom={zoom}
          />
        )}
      </div>
      <label className="mt-4 grid gap-1 text-sm">
        Zoom
        <input
          disabled={busy}
          max="3"
          min="1"
          onChange={(event) => setZoom(Number(event.target.value))}
          step="0.01"
          type="range"
          value={zoom}
        />
      </label>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button
          className="min-h-11 rounded-md border border-border px-4"
          disabled={busy}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
        <button
          className="min-h-11 rounded-md bg-primary px-4 text-primary-foreground disabled:opacity-60"
          disabled={!area || busy}
          onClick={() => void applyCrop()}
          type="button"
        >
          {busy ? "Applying…" : "Apply crop"}
        </button>
      </div>
    </dialog>
  );
}
