import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEmailChannel } from ".";
import { renderEmailHtml } from "./email-html";
import { fromAddress, ResendEmailChannel } from "./resend-email";

const clinic = { slug: "patitas", name: "Patitas", email: "hola@patitas.vet", phone: "11 5555-0000", address: null };
const demo = { ...clinic, slug: "san-roque" };
const message = { subject: "Turno", body: "Hola Ana!\n\nConfirmá que vienen: https://huella.test/t?a=1&b=2", buttons: [{ url: "https://huella.test/t?a=1&b=2", label: "Confirmar turno" }] };

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();
const sentBody = (call = 0) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body));

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => reply(200, { id: "1" }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const key of ["RESEND_API_KEY", "EMAIL_FROM", "DEMO_MODE", "DEMO_EMAIL_ALLOWLIST"]) vi.stubEnv(key, "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const configure = () => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "Huella <avisos@huella.test>");
};

describe("getEmailChannel", () => {
  it("con Resend configurado manda de verdad, a nombre de la clínica y con respuesta a la clínica", async () => {
    configure();
    expect(await getEmailChannel(clinic).send("ana@mail.com", message)).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentBody()).toMatchObject({ from: '"Patitas" <avisos@huella.test>', to: ["ana@mail.com"], reply_to: "hola@patitas.vet", subject: "Turno", text: message.body });
  });

  it("la clínica demo nunca manda de verdad, salvo a las direcciones habilitadas", async () => {
    configure();
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("DEMO_EMAIL_ALLOWLIST", "yo@mail.com, otro@mail.com");
    expect(await getEmailChannel(demo).send("victima@mail.com", message)).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
    await getEmailChannel(demo).send("YO@mail.com", message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // El modo demo no frena a una clínica real del mismo despliegue
    await getEmailChannel(clinic).send("ana@mail.com", message);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sin configurar: simulado en desarrollo, deshabilitado en producción", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await getEmailChannel(clinic).send("ana@mail.com", message)).toEqual({ ok: true });
    vi.stubEnv("NODE_ENV", "production");
    expect(getEmailChannel(clinic).disabled).toBe(true);
    expect((await getEmailChannel(clinic).send("ana@mail.com", message)).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("ResendEmailChannel", () => {
  const channel = (sender = clinic) => new ResendEmailChannel({ apiKey: "re_test", from: "avisos@huella.test", sender, retryDelayMs: 0 });

  it("reintenta los fallos pasajeros con la misma clave de idempotencia", async () => {
    fetchMock
      .mockImplementationOnce(async () => reply(429, { name: "rate_limit_exceeded" }))
      .mockImplementationOnce(async () => { throw new Error("red"); });
    expect(await channel().send("ana@mail.com", message)).toEqual({ ok: true });
    const keys = fetchMock.mock.calls.map((c) => (c[1]?.headers as Record<string, string>)["Idempotency-Key"]);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
  });

  it("no insiste con el cupo agotado ni con un dominio sin verificar, y no registra datos del dueño", async () => {
    fetchMock.mockImplementation(async () => reply(429, { name: "daily_quota_exceeded" }));
    expect(await channel().send("ana@mail.com", message)).toEqual({ ok: false, error: "429 daily_quota_exceeded" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(async () => reply(403, { name: "validation_error", message: "ana@mail.com" }));
    expect((await channel().send("ana@mail.com", message)).ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("ana@mail.com");
  });

  it("el nombre de la clínica no puede alterar los encabezados", async () => {
    await channel({ ...clinic, name: 'Vet "X" <otro@mal.com>\r\nBcc: z@mal.com', email: "no es un email" }).send("ana@mail.com", message);
    const { from, reply_to } = sentBody();
    expect(from).toMatch(/^"[^"<>\r\n@:]+" <avisos@huella\.test>$/);
    expect(reply_to).toBeUndefined();
  });
});

describe("contenido", () => {
  it("fromAddress acepta la dirección sola o con nombre", () => {
    expect(fromAddress("avisos@h.com")).toBe("avisos@h.com");
    expect(fromAddress("Huella <avisos@h.com>")).toBe("avisos@h.com");
    expect(fromAddress("nada")).toBeNull();
    expect(fromAddress(undefined)).toBeNull();
  });

  it("el HTML escapa los datos y muestra los enlaces como botón", () => {
    const html = renderEmailHtml({ ...clinic, name: "Patitas & <b>Co</b>" }, { ...message, body: `<script>x</script>\n\n${message.body}` });
    expect(html).not.toContain("<script>");
    expect(html).toContain("Patitas &amp; &lt;b&gt;Co&lt;/b&gt;");
    expect(html).toContain('href="https://huella.test/t?a=1&amp;b=2"');
    expect(html).toContain(">Confirmar turno</a>");
    expect(html).toContain("Confirmá que vienen.");
  });
});
