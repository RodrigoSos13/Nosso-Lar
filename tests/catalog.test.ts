import { describe, expect, it } from "vitest";
import {
  canContact,
  filtersSchema,
  money,
  normalizePhone,
  parseMoney,
  propertyInput,
  slugify,
  whatsappLink,
} from "@/lib/catalog";

import { validForm } from "./fixtures";

describe("regras do catálogo", () => {
  it("valida o cadastro e transforma opcionais e moeda", () => {
    const parsed = propertyInput.parse(validForm);
    expect(parsed).toMatchObject({
      rentCents: 125055,
      depositCents: null,
      area: 72,
      state: "PA",
      features: ["Varanda", "Jardim"],
      whatsapp: "5593999990000",
    });
    expect(
      propertyInput.safeParse({ ...validForm, rentCents: "0", state: "XX", bedrooms: "1.5" })
        .success,
    ).toBe(false);
  });
  it("formata BRL e interpreta somente valores brasileiros", () => {
    expect(money(125055)).toBe("R$\u00a01.250,55");
    expect(parseMoney("950,2")).toBe(95020);
    expect(parseMoney("9.50")).toBeNaN();
  });
  it("normaliza telefone nacional ou internacional e rejeita DDD e formatos inválidos", () => {
    expect(normalizePhone("+55 (93) 99999-0000")).toBe("5593999990000");
    expect(normalizePhone("(55) 3222-1010")).toBe("555532221010");
    expect(normalizePhone("+1 212 555 0100")).toBeNull();
    expect(normalizePhone("(00) 99999-1234")).toBeNull();
    expect(normalizePhone("(93) 09999-1234")).toBeNull();
  });
  it("codifica título, valor e URL na mensagem WhatsApp", () => {
    const href = whatsappLink(
      "(93) 99999-0000",
      "Casa & varanda",
      125055,
      "https://example.test/imoveis/casa",
    );
    expect(href).not.toBeNull();
    const url = new URL(href!);
    expect(url.origin + url.pathname).toBe("https://wa.me/5593999990000");
    expect(url.searchParams.get("text")).toContain(
      "Casa & varanda, anunciado por R$\u00a01.250,55",
    );
    expect(url.searchParams.get("text")).toContain("\nhttps://example.test/imoveis/casa");
  });
  it("restringe contato a imóveis reais e disponíveis", () => {
    expect(canContact("AVAILABLE", false)).toBe(true);
    expect(canContact("AVAILABLE", true)).toBe(false);
    expect(canContact("NEGOTIATING", false)).toBe(false);
    expect(canContact("RENTED", false)).toBe(false);
  });
  it("gera slugs legíveis e mantém filtros inválidos seguros", () => {
    expect(slugify("  Apartamento São José – 03!")).toBe("apartamento-sao-jose-03");
    expect(slugify("🏠")).toBe("imovel");
    expect(filtersSchema.parse({ q: ["a", "b"], status: "draft", min: "x" })).toMatchObject({
      q: "",
      status: "AVAILABLE",
      min: null,
    });
  });
});
