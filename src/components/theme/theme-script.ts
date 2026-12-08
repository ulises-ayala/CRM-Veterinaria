/** Clave de la preferencia de tema en localStorage ("light" | "dark"; sin valor = sigue al sistema). */
export const THEME_KEY = "huella-theme";

/** Script inline de <head>: pone `.dark` en <html> antes de pintar, sin parpadeo. Las hojas de impresión quedan claras. */
export const themeScript = `(function(){try{if(location.pathname.indexOf('/imprimir')===0)return;var t=localStorage.getItem('${THEME_KEY}');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;
