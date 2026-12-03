"use client";

import { useActionState, useState } from "react";
import { Save } from "lucide-react";
import { availabilityLabels, propertyTypes, publicationLabels } from "@/lib/catalog";
import { Button } from "@/components/ui/button";
import { submitProperty, type ActionState } from "./actions";
import { PhotoPicker, usePhotoUpload } from "./photo-upload";

export type Values = Record<string, string | boolean>;
type Field = {
  name: string;
  label: string;
  long?: boolean;
  wide?: boolean;
  required?: boolean;
  placeholder?: string;
  options?: Record<string, string>;
  mode?: "numeric" | "decimal" | "tel";
  max?: number;
};
const sections: { title: string; fields: Field[] }[] = [
  {
    title: "Informações básicas",
    fields: [
      { name: "title", label: "Título", required: true, max: 100 },
      { name: "type", label: "Tipo do imóvel", required: true, options: propertyTypes },
      { name: "description", label: "Descrição", required: true, long: true, max: 6000 },
    ],
  },
  {
    title: "Localização",
    fields: [
      { name: "district", label: "Bairro", required: true, max: 100 },
      { name: "city", label: "Cidade", required: true, max: 100 },
      { name: "state", label: "UF", required: true, max: 2 },
      { name: "postalCode", label: "CEP", max: 9, mode: "numeric" },
      { name: "address", label: "Endereço completo", wide: true, max: 180 },
    ],
  },
  {
    title: "Valores e condições",
    fields: [
      {
        name: "rentCents",
        label: "Aluguel mensal (R$)",
        required: true,
        mode: "decimal",
        placeholder: "1.250,00",
      },
      { name: "depositCents", label: "Caução (R$)", mode: "decimal", placeholder: "1.250,00" },
      { name: "utilities", label: "Água, energia e internet", long: true, max: 1000 },
      { name: "terms", label: "Outras condições de aluguel", long: true, max: 1500 },
    ],
  },
  {
    title: "Características",
    fields: [
      { name: "bedrooms", label: "Quartos", required: true, mode: "numeric", max: 2 },
      { name: "bathrooms", label: "Banheiros", required: true, mode: "numeric", max: 2 },
      { name: "area", label: "Área (m²)", mode: "numeric", max: 6 },
      { name: "parking", label: "Vagas de garagem", required: true, mode: "numeric", max: 2 },
      {
        name: "features",
        label: "Características adicionais",
        long: true,
        placeholder: "Uma por linha ou separadas por vírgulas",
        max: 1200,
      },
    ],
  },
  {
    title: "Proprietário e contato",
    fields: [
      { name: "ownerName", label: "Nome do proprietário", required: true, max: 100 },
      {
        name: "whatsapp",
        label: "WhatsApp com DDD",
        required: true,
        mode: "tel",
        placeholder: "(93) 9XXXX-XXXX",
        max: 30,
      },
    ],
  },
  {
    title: "Disponibilidade e publicação",
    fields: [
      {
        name: "availability",
        label: "Disponibilidade",
        options: availabilityLabels,
        required: true,
      },
      { name: "publication", label: "Publicação", options: publicationLabels, required: true },
    ],
  },
];

export function PropertyForm({ id, initial }: { id: string | null; initial: Values }) {
  const uploader = usePhotoUpload();
  const [created, setCreated] = useState<{ id: string; destination: string }>();
  const [remaining, setRemaining] = useState(24);
  async function uploadAndContinue(property: { id: string; destination: string }) {
    if (await uploader.upload(property.id, () => setRemaining((count) => count - 1))) {
      window.location.assign(property.destination);
      return;
    }
    setCreated(property);
  }
  const [state, action, pending] = useActionState(
    async (_previous: ActionState, form: FormData) => {
      const uploadAfterCreate = !id && uploader.queue.length > 0;
      const result = await submitProperty(id, form, !uploadAfterCreate);
      if (
        uploadAfterCreate &&
        result.propertyId &&
        result.destination?.startsWith("/admin/imoveis/")
      ) {
        await uploadAndContinue({ id: result.propertyId, destination: result.destination });
      }
      return result;
    },
    {} as ActionState,
  );
  const values = state.values ?? initial;
  if (created) {
    return (
      <section id="fotografias" className="form-section photo-editor">
        <h2>Fotografias</h2>
        <p className="notice">Imóvel cadastrado. Você pode tentar enviar as fotos restantes.</p>
        <PhotoPicker
          uploader={uploader}
          capacity={remaining}
          disabled={Boolean(uploader.progress)}
        />
        <div className="form-submit">
          <Button
            disabled={Boolean(uploader.progress) || !uploader.queue.length}
            onClick={() => uploadAndContinue(created)}
          >
            Tentar envio novamente
          </Button>
          {!uploader.progress && <a href={created.destination}>Ir para a edição do imóvel</a>}
        </div>
      </section>
    );
  }
  return (
    <form action={action} className="property-form">
      {sections.map(({ title, fields }) => (
        <section className="form-section" key={title}>
          <h2>{title}</h2>
          {title === "Proprietário e contato" && (
            <p className="muted">
              Imóveis com o mesmo WhatsApp compartilham os dados do proprietário.
            </p>
          )}
          <div className="form-grid">
            {fields.map(
              ({ name, label, long, wide, required, placeholder, options, mode, max }) => {
                const error = state.errors?.[name]?.[0];
                const props = {
                  id: name,
                  name,
                  required,
                  defaultValue: String(values[name] ?? ""),
                  "aria-invalid": Boolean(error),
                  "aria-describedby": error ? name + "-erro" : undefined,
                };
                return (
                  <div className={long || wide ? "field full-field" : "field"} key={name}>
                    <label htmlFor={name}>
                      {label}
                      {required && <span aria-hidden="true"> *</span>}
                    </label>
                    {options ? (
                      <select {...props}>
                        {Object.entries(options).map(([key, value]) => (
                          <option key={key} value={key}>
                            {value}
                          </option>
                        ))}
                      </select>
                    ) : long ? (
                      <textarea {...props} placeholder={placeholder} maxLength={max} rows={4} />
                    ) : (
                      <input
                        {...props}
                        placeholder={placeholder}
                        maxLength={max}
                        inputMode={mode}
                      />
                    )}
                    {error && (
                      <p className="form-error" id={name + "-erro"}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              },
            )}
            {title === "Localização" && (
              <label className="checkbox full-field">
                <input
                  type="checkbox"
                  name="showAddress"
                  defaultChecked={Boolean(values.showAddress)}
                />{" "}
                Mostrar endereço e CEP no anúncio público
              </label>
            )}
          </div>
        </section>
      ))}
      {!id && (
        <section id="fotografias" className="form-section photo-editor">
          <h2>Fotografias</h2>
          <PhotoPicker uploader={uploader} capacity={remaining} disabled={pending} />
        </section>
      )}
      <div className="form-submit">
        <Button disabled={pending}>
          <Save size={18} />
          {pending
            ? uploader.progress
              ? "Enviando fotos…"
              : "Salvando…"
            : id
              ? "Salvar alterações"
              : "Cadastrar imóvel"}
        </Button>
        {state.message && (
          <p
            role={state.success ? "status" : "alert"}
            className={state.success ? "notice" : "form-error"}
          >
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
