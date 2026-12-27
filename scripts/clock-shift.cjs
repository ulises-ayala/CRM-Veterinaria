// Corre el reloj del proceso CLOCK_SHIFT_MIN minutos (Date, Date.now). Solo para las capturas del landing: hace que la
// base demo, el servidor y el navegador crean que es un día hábil a la mañana. Uso: NODE_OPTIONS="--require ./scripts/clock-shift.cjs"
const minutes = Number(process.env.CLOCK_SHIFT_MIN || 0);

function shiftClock(ms) {
  if (!ms) return;
  const RealDate = Date;
  globalThis.Date = class Date extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + ms);
      else super(...args);
    }
    static now() {
      return RealDate.now() + ms;
    }
  };
  // Next vuelve a envolver Date copiando solo sus propiedades propias: las heredadas se perderían
  Object.assign(globalThis.Date, { UTC: RealDate.UTC, parse: RealDate.parse });
}

module.exports = { shiftClock, shiftMs: minutes * 60_000 };
shiftClock(minutes * 60_000);
