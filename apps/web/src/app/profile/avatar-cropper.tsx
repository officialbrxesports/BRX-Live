'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const VIEW = 260;
const OUTPUT = 512;

export function AvatarCropper({ file, onDone, onCancel }: { file: File; onDone: (cropped: File) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    createImageBitmap(file)
      .then((bitmap) => { if (active) setImage(bitmap); })
      .catch(() => { if (active) setError('This image could not be opened. Choose another one.'); });
    return () => { active = false; };
  }, [file]);

  // The image always covers the whole square.
  const clamp = useCallback((next: { x: number; y: number }, nextZoom: number) => {
    if (!image) return next;
    const scale = (VIEW / Math.min(image.width, image.height)) * nextZoom;
    const maxX = (image.width * scale - VIEW) / 2;
    const maxY = (image.height * scale - VIEW) / 2;
    return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) };
  }, [image]);

  const draw = useCallback((target: HTMLCanvasElement, size: number) => {
    const context = target.getContext('2d');
    if (!context || !image) return;
    const ratio = size / VIEW;
    const scale = (VIEW / Math.min(image.width, image.height)) * zoom * ratio;
    const width = image.width * scale;
    const height = image.height * scale;
    context.clearRect(0, 0, size, size);
    context.drawImage(image, (size - width) / 2 + offset.x * ratio, (size - height) / 2 + offset.y * ratio, width, height);
  }, [image, zoom, offset]);

  useEffect(() => { if (canvas.current) draw(canvas.current, OUTPUT); }, [draw]);

  function done() {
    const output = document.createElement('canvas');
    output.width = OUTPUT;
    output.height = OUTPUT;
    draw(output, OUTPUT);
    output.toBlob((blob) => {
      if (!blob) { setError('Could not crop this image.'); return; }
      onDone(new File([blob], 'avatar', { type: blob.type }));
    }, 'image/webp', 0.9);
  }

  return (
    <div className="cropper">
      {error ? <p className="message message-error" role="alert">{error}</p> : (
        <>
          <canvas
            ref={canvas}
            width={OUTPUT}
            height={OUTPUT}
            className="cropper-canvas"
            aria-label="Drag to move your photo"
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY }; }}
            onPointerMove={(event) => {
              if (!drag.current) return;
              const factor = VIEW / event.currentTarget.getBoundingClientRect().width;
              const dx = (event.clientX - drag.current.x) * factor;
              const dy = (event.clientY - drag.current.y) * factor;
              drag.current = { x: event.clientX, y: event.clientY };
              setOffset((current) => clamp({ x: current.x + dx, y: current.y + dy }, zoom));
            }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
          />
          <label className="field">Zoom<input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(event) => { const next = Number(event.target.value); setZoom(next); setOffset((current) => clamp(current, next)); }} /></label>
          <p className="card-copy">Drag the photo to move it.</p>
        </>
      )}
      <div className="cropper-actions">
        <button className="button button-quiet button-small" type="button" onClick={onCancel}>Cancel</button>
        <button className="button button-small" type="button" onClick={done} disabled={!image || Boolean(error)}>Use photo</button>
      </div>
    </div>
  );
}
