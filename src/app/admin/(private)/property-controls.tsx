"use client";

import { useActionState, useRef } from "react";
import { Archive, Copy, Eye, Globe, Trash2, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { manageProperty, type ActionState } from "./actions";
import { availabilityLabels, publicationLabels } from "@/lib/catalog";

export function PropertyControls({
  id,
  slug,
  publication,
  availability,
}: {
  id: string;
  slug: string;
  publication: keyof typeof publicationLabels;
  availability: keyof typeof availabilityLabels;
}) {
  const [state, action, pending] = useActionState(manageProperty.bind(null, id), {} as ActionState);
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <section className="form-section management">
      <h2>Ações do anúncio</h2>
      <p>
        {publicationLabels[publication]} · {availabilityLabels[availability]}
      </p>
      <div className="control-actions">
        <Button asChild variant="outline">
          <Link href={`/admin/imoveis/${id}/previa`}>
            <Eye size={17} /> Ver prévia
          </Link>
        </Button>
        {publication === "PUBLISHED" && (
          <Button asChild variant="outline">
            <Link href={`/imoveis/${slug}`}>Ver anúncio público</Link>
          </Button>
        )}
        <form action={action}>
          <input type="hidden" name="action" value="publication" />
          <input
            type="hidden"
            name="value"
            value={publication === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
          />
          <Button variant={publication === "PUBLISHED" ? "outline" : "default"} disabled={pending}>
            <Globe size={17} />
            {publication === "PUBLISHED" ? "Despublicar" : "Publicar"}
          </Button>
        </form>
        {publication !== "ARCHIVED" && (
          <form action={action}>
            <input type="hidden" name="action" value="publication" />
            <input type="hidden" name="value" value="ARCHIVED" />
            <Button variant="outline" disabled={pending}>
              <Archive size={17} /> Arquivar
            </Button>
          </form>
        )}
        <form action={action}>
          <input type="hidden" name="action" value="duplicate" />
          <Button variant="outline" disabled={pending}>
            <Copy size={17} /> Duplicar
          </Button>
        </form>
        <Button type="button" variant="danger" onClick={() => dialog.current?.showModal()}>
          <Trash2 size={17} /> Excluir
        </Button>
      </div>
      <form className="availability-form" action={action}>
        <input type="hidden" name="action" value="availability" />
        <label>
          Alterar disponibilidade
          <select key={availability} name="value" defaultValue={availability}>
            {Object.entries(availabilityLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline" disabled={pending}>
          Atualizar disponibilidade
        </Button>
      </form>
      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={state.success ? "notice" : "form-error"}
        >
          {state.message}
        </p>
      )}
      <dialog className="modal" ref={dialog} aria-labelledby="confirm-delete-title">
        <div className="modal-top">
          <h2 id="confirm-delete-title">Excluir este imóvel?</h2>
          <form method="dialog">
            <Button variant="ghost" className="icon-button" aria-label="Cancelar exclusão">
              <X size={20} />
            </Button>
          </form>
        </div>
        <p>O anúncio e seus vínculos com as fotos serão excluídos permanentemente.</p>
        <form action={action}>
          <input type="hidden" name="action" value="delete" />
          <input type="hidden" name="confirm" value="yes" />
          <Button variant="danger" disabled={pending}>
            {pending ? "Excluindo…" : "Confirmar exclusão"}
          </Button>
          {state.message && !state.success && (
            <p className="form-error" role="alert">
              {state.message}
            </p>
          )}
        </form>
      </dialog>
    </section>
  );
}
