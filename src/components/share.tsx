"use client";

import { useRef, useState } from "react";
import { Check, Copy, MessageCircle, Share2, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Share({
  title,
  url,
  compact = false,
}: {
  title: string;
  url: string;
  compact?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [feedback, setFeedback] = useState("");
  const [native, setNative] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("Link copiado!");
    } catch {
      const field = dialog.current?.querySelector("input");
      field?.focus();
      field?.select();
      setFeedback("Selecione e copie o link.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setFeedback("Use uma das opções abaixo para compartilhar.");
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={compact ? "icon-button card-share" : ""}
        aria-label={`Compartilhar ${title}`}
        onClick={() => {
          setFeedback("");
          setNative(typeof navigator.share === "function");
          dialog.current?.showModal();
        }}
      >
        <Share2 size={17} />
        {!compact && <span className="share-label">Compartilhar</span>}
      </Button>
      <dialog ref={dialog} className="modal" aria-label="Compartilhar anúncio">
        <div className="modal-top">
          <h2>Compartilhar anúncio</h2>
          <form method="dialog">
            <Button variant="ghost" className="icon-button" aria-label="Fechar">
              <X size={20} />
            </Button>
          </form>
        </div>
        <p>{title}</p>
        <input
          aria-label="Link do anúncio"
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
        <div className="share-actions">
          {native && (
            <Button type="button" variant="outline" onClick={share}>
              <Smartphone size={18} /> Compartilhar no dispositivo
            </Button>
          )}
          <Button asChild variant="outline">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(title + "\n" + url)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={18} /> WhatsApp
            </a>
          </Button>
          <Button type="button" onClick={copy}>
            {feedback === "Link copiado!" ? <Check size={18} /> : <Copy size={18} />} Copiar link
          </Button>
        </div>
        <p role="status" className="feedback">
          {feedback}
        </p>
      </dialog>
    </>
  );
}
