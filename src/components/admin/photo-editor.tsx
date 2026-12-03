"use client";

import Image from "@/components/image";
import { useState } from "react";
import { ArrowDown, ArrowUp, Save, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitPhotos } from "./actions";

import { PhotoPicker, usePhotoUpload, type Photo } from "./photo-upload";

export function PhotoEditor({ id, initial }: { id: string; initial: Photo[] }) {
  const [photos, setPhotos] = useState(initial);
  const [cover, setCover] = useState(initial.find((item) => item.cover)?.id ?? null);
  const [removed, setRemoved] = useState<string[]>([]);
  const uploader = usePhotoUpload();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const busy = Boolean(uploader.progress) || saving;
  function move(index: number, offset: number) {
    const next = photos.slice();
    const target = index + offset;
    [next[index], next[target]] = [next[target], next[index]];
    setPhotos(next);
    setDirty(true);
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
      <PhotoPicker
        uploader={uploader}
        capacity={24 - photos.length - removed.length}
        disabled={busy}
      />
      {uploader.queue.length > 0 && (
        <Button
          disabled={busy}
          onClick={() =>
            uploader.upload(id, (photo) => {
              setPhotos((existing) => [...existing, photo]);
              setCover((existing) => existing ?? photo.id);
            })
          }
        >
          Enviar {uploader.queue.length} {uploader.queue.length === 1 ? "foto" : "fotos"}
        </Button>
      )}
      {photos.length > 0 && (
        <ol className="photo-editor-grid">
          {photos.map((item, index) => (
            <li key={item.id}>
              <div className="managed-photo">
                <Image src={`/media/${item.key}/thumb`} alt={item.alt} fill loading="lazy" />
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
