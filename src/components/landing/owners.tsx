import Image from "next/image";
import { SCENES } from "@/lib/assets";
import { OwnerPhone } from "./mocks";
import { Reveal } from "./reveal";
import { Container, Sheet, SheetHeader } from "./sheet";

const PHOTOS = [
  { src: SCENES.hogarVentana, alt: "Una mujer lee junto a la ventana con su perro", label: "En casa", pos: "70% 50%", lift: "" },
  { src: SCENES.consultaCercana, alt: "Un veterinario revisa a un perro de cerca", label: "En la consulta", pos: "62% 50%", lift: "sm:translate-y-10" },
  { src: SCENES.gatoVentana, alt: "Un gato naranja asomado a la ventana a contraluz", label: "En el día a día", pos: "50% 40%", lift: "sm:translate-y-3" },
];

export function Owners() {
  return (
    <Sheet tone="night" id="para-los-duenos" labelledBy="duenos-titulo">
      <Container>
        <Reveal>
          <SheetHeader id="duenos-titulo" dark title="Los dueños ven todo desde el celular.">
            Vacunas al día, próximas fechas y un botón para escribirle a la clínica. Entran con un enlace al email, sin contraseña y sin instalar nada.
          </SheetHeader>
        </Reveal>

        <div className="mt-16 grid grid-cols-1 items-center gap-14 sm:mt-24 lg:grid-cols-[1.5fr_1fr] lg:gap-12">
          <Reveal className="relative">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {PHOTOS.map((p) => (
                <figure key={p.label} className={`relative aspect-[3/4.4] overflow-hidden rounded-[18px] sm:rounded-[28px] ${p.lift}`}>
                  <Image src={p.src} alt={p.alt} fill sizes="(min-width:1024px) 280px, 33vw" className="object-cover" style={{ objectPosition: p.pos }} />
                  <figcaption className="absolute bottom-2 left-2 rounded-full bg-night/85 px-2.5 py-1 text-[11px] font-medium text-night-fg sm:bottom-4 sm:left-4 sm:px-3 sm:text-[13px]">
                    {p.label}
                  </figcaption>
                </figure>
              ))}
            </div>
            <svg aria-hidden viewBox="0 0 800 200" preserveAspectRatio="none" className="wave-draw pointer-events-none absolute inset-x-[-4%] top-[38%] h-[26%] w-[108%]">
              <path d="M0 110 C 90 10, 170 10, 260 100 S 430 190, 520 100 S 700 10, 800 90" pathLength={1} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </Reveal>

          <Reveal delay={150} className="mx-auto w-full max-w-[300px] lg:max-w-[320px]">
            <OwnerPhone />
          </Reveal>
        </div>
      </Container>
    </Sheet>
  );
}
