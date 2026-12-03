import Link from "next/link";
import { ArrowRight, BellRing, CalendarCheck, ClipboardList, MessageCircle, Palette, PawPrint, Search, Syringe } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HuellaWordmark } from "@/components/ui/logo";
import { PortalPhoneMock, ReminderListMock, VaccineChip } from "@/components/portal/landing-mocks";
import { readableOn } from "@/lib/format";

const STEPS = [
  { icon: Syringe, title: "Registrás lo que hiciste", text: "Una vacuna, una desparasitación, una consulta. Dos toques en la ficha de la mascota." },
  { icon: BellRing, title: "Huella agenda lo que viene", text: "Según el plan sanitario de tu clínica, la próxima dosis queda anotada sola y la anterior se cierra." },
  { icon: MessageCircle, title: "Avisás con un toque", text: "Cuando se acerca la fecha, el mensaje de WhatsApp sale escrito. Solo apretás enviar." },
];

const THEMES = [
  { name: "Veterinaria San Roque", color: "#4aa8e8" },
  { name: "Patitas del Parque", color: "#3d9a5f" },
  { name: "Clínica Lila", color: "#7c5cc4" },
  { name: "Vet Coral", color: "#e8705a" },
];

export default function Landing() {
  const demo = process.env.DEMO_MODE === "true";
  return (
    <div className="min-h-dvh">
      <div className="mx-auto max-w-[1180px] px-6 sm:px-10">
        <header className="flex items-center justify-between py-6">
          <HuellaWordmark />
          <nav aria-label="Principal" className="flex items-center gap-2">
            <Link href="/c/san-roque/portal" className={buttonClass("ghost", "sm", "hidden sm:inline-flex")}>Portal de dueños</Link>
            <Link href="/login" className={buttonClass("secondary", "sm")}>Ingresar</Link>
          </nav>
        </header>

        <main>
          {/* Hero */}
          <section className="grid items-center gap-14 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-16">
            <div className="rise">
              <h1 className="text-[44px] leading-[1.03] sm:text-[64px]">Que ninguna mascota se quede sin su próxima vacuna.</h1>
              <p className="mt-6 max-w-[34rem] text-[19px] leading-relaxed text-ink-2">
                Huella ordena fichas, vacunas y turnos de tu veterinaria, avisa a los dueños por WhatsApp y les da un portal en el celular para que vean todo ellos mismos.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/login" className={buttonClass("primary", "lg")}>
                  Entrar al panel <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/c/san-roque/portal" className={buttonClass("secondary", "lg")}>
                  Portal de dueños (demo)
                </Link>
              </div>
              <p className="mt-5 text-sm text-ink-2">Hecho para veterinarias de barrio. Sin instalar nada: funciona en la compu, la tablet y el celular.</p>
            </div>

            <div className="rise relative mx-auto w-full max-w-[560px] lg:mx-0" style={{ ["--i" as string]: 3 }}>
              <div className="relative z-10 sm:w-[78%]"><ReminderListMock /></div>
              <div className="relative z-20 mx-auto mt-6 hidden w-[250px] sm:absolute sm:-right-2 sm:top-14 sm:mt-0 sm:w-[44%] sm:block sm:min-w-[216px]"><PortalPhoneMock /></div>
              <div className="relative z-30 mt-6 sm:absolute sm:-bottom-6 sm:left-3 sm:mt-0 sm:w-[300px]"><VaccineChip /></div>
              <div className="hidden h-24 sm:block" />
            </div>
          </section>

          {/* Cómo funciona */}
          <section aria-labelledby="como" className="py-16 lg:py-20">
            <h2 id="como" className="max-w-2xl text-[34px] leading-[1.1] sm:text-[44px]">Lo que antes se anotaba en una libreta, ahora se cuida solo.</h2>
            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[1.4rem] bg-surface p-6 shadow-sm ring-1 ring-line" style={{ ["--i" as string]: i }}>
                  <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-700"><s.icon className="size-6" aria-hidden /></span>
                  <h3 className="mt-5 text-[22px] leading-snug">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Portal */}
          <section aria-labelledby="portal" className="grid items-center gap-12 rounded-[2rem] bg-brand-50 px-6 py-14 sm:px-12 lg:grid-cols-[1fr_auto] lg:gap-20">
            <div className="max-w-xl">
              <h2 id="portal" className="text-[34px] leading-[1.1] sm:text-[44px]">Tus clientes ven las vacunas de su mascota sin llamarte.</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-ink-2">
                Cada dueño entra con su email, sin contraseña, y encuentra todo con el nombre y los colores de tu clínica: qué vacuna le toca, el historial, la curva de peso y los próximos turnos. Y un botón fijo para escribirte por WhatsApp.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] text-ink-2">
                {["Solo lectura: nadie puede tocar la ficha", "Enlace de acceso de un solo uso, vale 30 minutos", "Cada dueño ve únicamente a sus mascotas"].map((t) => (
                  <li key={t} className="flex items-start gap-2.5"><PawPrint className="mt-1 size-4 shrink-0 text-brand-700" aria-hidden />{t}</li>
                ))}
              </ul>
              <Link href="/c/san-roque/portal" className={buttonClass("primary", "lg", "mt-8")}>Probar el portal <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            <div className="mx-auto w-[260px] lg:w-[270px]"><PortalPhoneMock /></div>
          </section>

          {/* Todo el consultorio */}
          <section aria-labelledby="todo" className="py-16 lg:py-24">
            <h2 id="todo" className="max-w-2xl text-[34px] leading-[1.1] sm:text-[44px]">Todo lo del mostrador, en un solo lugar.</h2>
            <div className="mt-12 grid gap-5 md:grid-cols-6">
              {[
                { span: "md:col-span-3", icon: PawPrint, title: "Una ficha clara por mascota", text: "Línea de tiempo de eventos, curva de peso, dueños y recordatorios. Sin revolver carpetas." },
                { span: "md:col-span-3", icon: ClipboardList, title: "Plan sanitario propio", text: "Definís las vacunas y controles de tu clínica y cada cuánto se repiten. Huella hace el resto." },
                { span: "md:col-span-2", icon: CalendarCheck, title: "Agenda de turnos", text: "El día y la semana a la vista, con estados." },
                { span: "md:col-span-2", icon: Search, title: "Buscador instantáneo", text: "Mascota o dueño en un segundo con Ctrl+K." },
                { span: "md:col-span-2", icon: Palette, title: "Tu marca", text: "Tu nombre, tu logo y tu color en todo." },
              ].map((f) => (
                <div key={f.title} className={`${f.span} rounded-[1.4rem] border border-line bg-surface p-6 shadow-sm`}>
                  <span className="grid size-11 place-items-center rounded-xl bg-sunken text-ink-2"><f.icon className="size-5" aria-hidden /></span>
                  <h3 className="mt-4 text-xl">{f.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{f.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Marca por clínica */}
          <section aria-labelledby="marca" className="pb-16 lg:pb-24">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-center">
              <div>
                <h2 id="marca" className="text-[34px] leading-[1.1] sm:text-[44px]">Cada clínica se ve como ella misma.</h2>
                <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-2">Elegís el color y subís el logo: el panel y el portal de tus clientes se visten con tu marca, con vista previa antes de guardar.</p>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                {THEMES.map((t) => (
                  <li
                    key={t.name}
                    className="brand-scope rounded-[1.25rem] border border-line bg-surface p-4 shadow-sm"
                    style={{ ["--brand" as string]: t.color, ["--brand-fg" as string]: readableOn(t.color) }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-9 place-items-center rounded-[0.7rem] bg-brand text-brand-fg"><PawPrint className="size-[18px]" strokeWidth={2.1} aria-hidden /></span>
                      <span className="font-display text-[15px] font-semibold leading-tight">{t.name}</span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 items-center rounded-[0.5rem] bg-brand px-3 text-[13px] font-medium text-brand-fg">Registrar evento</span>
                      <Badge tone="brand" dot>Al día</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Cierre + demo */}
          <section aria-labelledby="probar" className="mb-16 rounded-[2rem] bg-brand-800 px-6 py-14 text-white sm:px-12">
            <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <h2 id="probar" className="text-[34px] leading-[1.1] text-white sm:text-[44px]">Mirá cómo queda con una clínica de ejemplo.</h2>
                <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/80">Hay dueños, mascotas, vacunas y turnos cargados para que lo recorras como si fuera tu veterinaria.</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/login" className={buttonClass("secondary", "lg")}>Entrar al panel <ArrowRight className="size-4" aria-hidden /></Link>
                  <Link href="/c/san-roque/portal" className={buttonClass("ghost", "lg", "text-white hover:bg-white/10 hover:text-white")}>Portal de dueños (demo)</Link>
                </div>
              </div>
              {demo && (
                <dl className="space-y-5 rounded-[1.25rem] bg-white/10 p-5 text-sm ring-1 ring-white/15">
                  <div>
                    <dt className="font-semibold">Panel de la veterinaria</dt>
                    <dd className="mt-1 text-white/85"><code className="font-mono text-[13px]">admin@sanroque.vet</code> · <code className="font-mono text-[13px]">demo1234</code></dd>
                    <dd className="mt-0.5 text-white/70">También vet@sanroque.vet y recepcion@sanroque.vet</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Portal del dueño</dt>
                    <dd className="mt-1 text-white/85"><code className="font-mono text-[13px]">dueno@demo.vet</code> en <Link className="underline underline-offset-4" href="/c/san-roque/portal">/c/san-roque/portal</Link></dd>
                    <dd className="mt-0.5 text-white/70">El enlace de acceso aparece en pantalla, sin correo.</dd>
                  </div>
                </dl>
              )}
            </div>
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-7 text-sm text-ink-2">
          <HuellaWordmark />
          <p>Huella · gestión para veterinarias</p>
        </footer>
      </div>
    </div>
  );
}
