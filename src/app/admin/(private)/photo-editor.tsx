"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Save, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitPhotos } from "./actions";

type Photo = { id: string; key: string; alt: string; cover: boolean };
type LocalPhoto = { file: File; url: string };
const limit = 12 * 1024 * 1024;
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const extensions = /\.(jpe?g|png|webp)$/i;

function sendPhoto(id: string, file: File, onProgress: (percent: number) => void) {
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

export function PhotoEditor({ id, initial }: { id: string; initial: Photo[] }) {
  const [photos, setPhotos] = useState(initial);
  const [cover, setCover] = useState(initial.find((item) => item.cover)?.id ?? null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [queue, setQueue] = useState<LocalPhoto[]>([]);
  const [progress, setProgress] = useState<{
    number: number;
    total: number;
    percent: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const urls = useRef(new Set<string>());
  const busy = Boolean(progress) || saving;
  useEffect(() => {
    const active = urls.current;
    return () => active.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  function release(url: string) {
    URL.revokeObjectURL(url);
    urls.current.delete(url);
  }
  function move(index: number, offset: number) {
    const next = photos.slice();
    const target = index + offset;
    [next[index], next[target]] = [next[target], next[index]];
    setPhotos(next);
    setDirty(true);
  }
  async function upload() {
    const failed: LocalPhoto[] = [];
    const issues: string[] = [];
    for (const [index, item] of queue.entries()) {
      setProgress({ number: index + 1, total: queue.length, percent: 0 });
      try {
        const next = await sendPhoto(id, item.file, (percent) =>
          setProgress({ number: index + 1, total: queue.length, percent }),
        );
        setPhotos((existing) => [...existing, next]);
        setCover((existing) => existing ?? next.id);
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
  }
  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const result = await submitPhotos(id, {
        photos: photos.map(({ id, alt }) => ({ id, alt })),
        removed,
        cover,
      });
      setMessage(result.message ?? "");
      setError(!result.success);
      if (result.success) {
        setRemoved([]);
        setDirty(false);
      }
    } catch {
      setMessage("Não foi possível salvar as fotografias.");
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section id="fotografias" className="form-section photo-editor">
      <h2>Fotografias</h2>
      <p className="muted">
        Até 24 fotos em JPEG, PNG ou WebP. Limite de 12 MB por foto. Para fotos HEIC do iPhone,
        exporte como JPEG antes de enviar.
      </p>
      <label className="upload-label">
        <ImagePlus size={20} /> Selecionar fotografias
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          disabled={busy}
          onChange={(event) => {
            const incoming = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            const valid = incoming.filter(
              (file) =>
                file.size > 0 &&
                file.size <= limit &&
                (acceptedTypes.has(file.type) || extensions.test(file.name)),
            );
            const capacity = Math.max(0, 24 - photos.length - removed.length - queue.length);
            const selected = valid.slice(0, capacity).map((file) => {
              const url = URL.createObjectURL(file);
              urls.current.add(url);
              return { file, url };
            });
            setQueue([...queue, ...selected]);
            const skipped = incoming.length - selected.length;
            setError(Boolean(skipped));
            setMessage(
              skipped
                ? `${skipped} arquivo(s) fora dos limites de formato, tamanho ou quantidade.`
                : "",
            );
          }}
        />
      </label>
      {queue.length > 0 && (
        <div className="photo-queue">
          <ul>
            {queue.map((item) => (
              <li key={item.url}>
                <div className="queued-photo">
                  <Image fill unoptimized src={item.url} alt="" />
                </div>
                <span>{item.file.name}</span>
                <Button
                  variant="ghost"
                  className="icon-button"
                  aria-label={`Remover ${item.file.name} da seleção`}
                  disabled={busy}
                  onClick={() => {
                    release(item.url);
                    setQueue(queue.filter((photo) => photo !== item));
                  }}
                >
                  <Trash2 size={17} />
                </Button>
              </li>
            ))}
          </ul>
          <Button disabled={busy} onClick={upload}>
            Enviar {queue.length} {queue.length === 1 ? "foto" : "fotos"}
          </Button>
          {progress && (
            <label role="status">
              Foto {progress.number} de {progress.total}
              {progress.percent === 100 ? " · Processando…" : ` · ${progress.percent}%`}
              <progress max={100} value={progress.percent} />
            </label>
          )}
        </div>
      )}
      {photos.length > 0 && (
        <ol className="photo-editor-grid">
          {photos.map((item, index) => (
            <li key={item.id}>
              <div className="managed-photo">
                <Image
                  src={`/media/${item.key}/thumb`}
                  alt={item.alt}
                  fill
                  unoptimized
                  loading="lazy"
                />
                {cover === item.id && (
                  <span>
                    <Star size={15} /> Capa
                  </span>
                )}
              </div>
              <label>
                Texto alternativo da foto {index + 1}
                <input
                  maxLength={180}
                  value={item.alt}
                  onChange={(event) => {
                    setDirty(true);
                    setPhotos(
                      photos.map((photo) =>
                        photo.id === item.id ? { ...photo, alt: event.target.value } : photo,
                      ),
                    );
                  }}
                  disabled={busy}
                />
              </label>
              <div className="photo-controls">
                <Button
                  variant="outline"
                  className="icon-button"
                  disabled={busy || index === 0}
                  aria-label={`Mover foto ${index + 1} para cima`}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={17} />
                </Button>
                <Button
                  variant="outline"
                  className="icon-button"
                  disabled={busy || index === photos.length - 1}
                  aria-label={`Mover foto ${index + 1} para baixo`}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={17} />
                </Button>
                <Button
                  variant="outline"
                  className="icon-button"
                  disabled={busy}
                  aria-label={`Definir foto ${index + 1} como capa`}
                  aria-pressed={cover === item.id}
                  onClick={() => {
                    setDirty(true);
                    setCover(item.id);
                  }}
                >
                  <Star size={17} />
                </Button>
                <Button
                  variant="danger"
                  className="icon-button"
                  disabled={busy}
                  aria-label={`Excluir foto ${index + 1}`}
                  onClick={() => {
                    const next = photos.filter((photo) => photo.id !== item.id);
                    setPhotos(next);
                    setRemoved([...removed, item.id]);
                    setDirty(true);
                    if (cover === item.id) setCover(next[0]?.id ?? null);
                  }}
                >
                  <Trash2 size={17} />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {dirty && (
        <Button disabled={busy} onClick={save}>
          <Save size={17} />
          {saving ? "Salvando…" : "Salvar alterações nas fotos"}
        </Button>
      )}
      {message && (
        <p role={error ? "alert" : "status"} className={error ? "form-error" : "notice"}>
          {message}
        </p>
      )}
    </section>
  );
}
