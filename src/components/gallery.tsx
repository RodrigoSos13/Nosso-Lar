"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  ImageOff,
  Share2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type Photo = { key: string; alt: string; width: number; height: number };
const url = (photo: Photo, variant: string) => `/media/${photo.key}/${variant}`;

export function Gallery({ photos }: { photos: Photo[] }) {
  const [index, setIndex] = useState(0);
  const [file, setFile] = useState<{ key: string; value: File }>();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<number | null>(null);
  const current = photos[index];

  useEffect(() => {
    if (
      !open ||
      !current ||
      typeof navigator.canShare !== "function" ||
      typeof navigator.share !== "function"
    )
      return;
    const controller = new AbortController();
    fetch(url(current, "full"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const value = new File([await response.blob()], "nosso-lar.webp", { type: "image/webp" });
        if (navigator.canShare({ files: [value] })) setFile({ key: current.key, value });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [current, open]);

  function move(next: number) {
    const target = Math.max(0, Math.min(next, photos.length - 1));
    setIndex(target);
    setFeedback("");
    const node = scroller.current;
    node?.scrollTo({ left: node.clientWidth * target, behavior: "instant" });
  }

  if (!current)
    return (
      <div className="gallery-empty photo-placeholder">
        <ImageOff size={32} />
        Sem fotografias
      </div>
    );
  function arrows() {
    return (
      photos.length > 1 && (
        <>
          <Button
            variant="outline"
            className="gallery-prev icon-button"
            aria-label="Foto anterior"
            disabled={index === 0}
            onClick={() => move(index - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            className="gallery-next icon-button"
            aria-label="Próxima foto"
            disabled={index === photos.length - 1}
            onClick={() => move(index + 1)}
          >
            <ChevronRight />
          </Button>
        </>
      )
    );
  }

  return (
    <section className="gallery" aria-label="Galeria de fotografias">
      <div className="gallery-stage">
        <div
          className="gallery-track"
          ref={scroller}
          tabIndex={0}
          aria-label="Fotografias. Use as setas para navegar."
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              move(index + (event.key === "ArrowLeft" ? -1 : 1));
            }
          }}
          onScroll={(event) => {
            const node = event.currentTarget;
            if (node.clientWidth) setIndex(Math.round(node.scrollLeft / node.clientWidth));
          }}
        >
          {photos.map((photo, i) => (
            <div key={photo.key} className="gallery-slide">
              <Image
                src={url(photo, "card")}
                alt={photo.alt}
                fill
                unoptimized
                loading={i === 0 ? "eager" : "lazy"}
              />
            </div>
          ))}
        </div>
        {arrows()}
        <span className="gallery-count">
          <Camera size={16} />
          <span aria-live="polite">
            {index + 1} / {photos.length}
          </span>
        </span>
        <Button
          variant="outline"
          className="gallery-expand"
          onClick={() => {
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          <Expand size={17} /> Ampliar
        </Button>
      </div>
      {photos.length > 1 && (
        <div className="thumbnails">
          {photos.map((photo, i) => (
            <button
              type="button"
              key={photo.key}
              onClick={() => move(i)}
              aria-label={`Mostrar foto ${i + 1}`}
              aria-pressed={i === index}
            >
              <Image src={url(photo, "thumb")} alt="" fill unoptimized loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label="Fotografia ampliada"
        onClose={() => {
          setOpen(false);
          setFeedback("");
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(index - 1);
          if (event.key === "ArrowRight") move(index + 1);
        }}
      >
        <div className="lightbox-top">
          <span aria-live="polite">
            Foto {index + 1} de {photos.length}
          </span>
          <form method="dialog">
            <Button variant="outline" className="icon-button" aria-label="Fechar galeria">
              <X />
            </Button>
          </form>
        </div>
        <div
          className="lightbox-image"
          onTouchStart={(event) => {
            touchStart.current = event.touches[0].clientX;
          }}
          onTouchEnd={(event) => {
            if (touchStart.current == null) return;
            const distance = touchStart.current - event.changedTouches[0].clientX;
            if (Math.abs(distance) > 40) move(index + Math.sign(distance));
            touchStart.current = null;
          }}
        >
          {open && <Image src={url(current, "full")} alt={current.alt} fill unoptimized />}
          {arrows()}
        </div>
        <div className="lightbox-actions">
          {file?.key === current.key && (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.share({ files: [file.value], title: current.alt });
                } catch (error) {
                  if (!(error instanceof DOMException && error.name === "AbortError"))
                    setFeedback("Não foi possível compartilhar. Baixe a foto para enviá-la.");
                }
              }}
            >
              <Share2 size={17} /> Compartilhar foto
            </Button>
          )}
          <Button asChild variant="outline">
            <a href={url(current, "full") + "?download=1"} download>
              <Download size={17} /> Baixar foto
            </a>
          </Button>
        </div>
        <p className="feedback" role="status">
          {feedback}
        </p>
      </dialog>
    </section>
  );
}
