"use client";

import Image from "@/components/image";
import { optimizePhoto } from "@/lib/photo-browser";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Photo = { id: string; key: string; alt: string; cover: boolean };
type LocalPhoto = { file: File; url: string };
const limit = 12 * 1024 * 1024;
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const extensions = /\.(jpe?g|png|webp)$/i;

function sendPhoto(id: string, file: Blob, onProgress: (percent: number) => void) {
  return new Promise<Photo>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/admin/properties/${id}/photos`);
    request.timeout = 120_000;
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      try {
        const result = JSON.parse(request.responseText);
        if (request.status === 201) resolve(result);
        else reject(new Error(result.message || "Falha no envio da foto."));
      } catch {
        reject(new Error("Falha no envio da foto."));
      }
    };
    request.onerror = request.ontimeout = () =>
      reject(new Error("Falha de conexão durante o envio."));
    request.send(file);
  });
}

export function usePhotoUpload() {
  const [queue, setQueue] = useState<LocalPhoto[]>([]);
  const [progress, setProgress] = useState<{
    number: number;
    total: number;
    percent: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const active = urls.current;
    return () => active.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function release(url: string) {
    URL.revokeObjectURL(url);
    urls.current.delete(url);
  }

  function add(files: FileList, capacity: number) {
    const incoming = Array.from(files);
    if (!incoming.length) return;
    const valid = incoming.filter(
      (file) =>
        file.size > 0 &&
        file.size <= limit &&
        (acceptedTypes.has(file.type) || extensions.test(file.name)),
    );
    const selected = valid.slice(0, Math.max(0, capacity - queue.length)).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { file, url };
    });
    setQueue((existing) => [...existing, ...selected]);
    const skipped = incoming.length - selected.length;
    setError(Boolean(skipped));
    setMessage(
      skipped ? `${skipped} arquivo(s) fora dos limites de formato, tamanho ou quantidade.` : "",
    );
  }

  function remove(item: LocalPhoto) {
    release(item.url);
    setQueue((existing) => existing.filter((photo) => photo !== item));
  }

  async function upload(id: string, onUploaded?: (photo: Photo) => void) {
    if (!queue.length) return true;
    const failed: LocalPhoto[] = [];
    const issues: string[] = [];
    setMessage("");
    for (const [index, item] of queue.entries()) {
      const current = { number: index + 1, total: queue.length };
      setProgress({ ...current, percent: 0 });
      try {
        const uploaded = await sendPhoto(id, await optimizePhoto(item.file), (percent) =>
          setProgress({ ...current, percent }),
        );
        onUploaded?.(uploaded);
        release(item.url);
      } catch (issue) {
        failed.push(item);
        issues.push(`${item.file.name}: ${(issue as Error).message}`);
      }
    }
    setProgress(null);
    setQueue(failed);
    setError(Boolean(issues.length));
    setMessage(issues.join(" ") || "Fotos enviadas.");
    return failed.length === 0;
  }

  return { queue, progress, message, error, add, remove, upload };
}

export function PhotoPicker({
  uploader,
  capacity,
  disabled,
}: {
  uploader: ReturnType<typeof usePhotoUpload>;
  capacity: number;
  disabled: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const { queue, progress, message, error, add, remove } = uploader;
  return (
    <>
      <p className="muted">
        Até 24 fotos em JPEG, PNG ou WebP, com até 12 MB cada. Para fotos HEIC do iPhone, exporte
        como JPEG antes de enviar.
      </p>
      <label
        className="upload-label"
        data-dragging={dragging && !disabled}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
          setDragging(!disabled);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) add(event.dataTransfer.files, capacity);
        }}
      >
        <ImagePlus size={24} aria-hidden="true" />
        <strong>Selecionar fotografias</strong>
        <span>ou arraste os arquivos até aqui</span>
        <input
          type="file"
          multiple
          aria-label="Selecionar fotografias"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          disabled={disabled}
          onChange={(event) => {
            if (event.currentTarget.files) add(event.currentTarget.files, capacity);
            event.currentTarget.value = "";
          }}
        />
      </label>
      {queue.length > 0 && (
        <ul className="photo-queue">
          {queue.map((item) => (
            <li key={item.url}>
              <div className="queued-photo">
                <Image fill src={item.url} alt="" />
              </div>
              <span>{item.file.name}</span>
              <Button
                type="button"
                variant="ghost"
                className="icon-button"
                aria-label={`Remover ${item.file.name} da seleção`}
                disabled={disabled}
                onClick={() => remove(item)}
              >
                <Trash2 size={17} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {progress && (
        <label className="photo-progress" role="status">
          Foto {progress.number} de {progress.total}
          {progress.percent === 100 ? " · Processando…" : ` · ${progress.percent}%`}
          <progress max={100} value={progress.percent} />
        </label>
      )}
      {message && (
        <p role={error ? "alert" : "status"} className={error ? "form-error" : "notice"}>
          {message}
        </p>
      )}
    </>
  );
}
