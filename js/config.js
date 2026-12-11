// Punto unico para el nombre del negocio: cambialo solo aqui.
export const NOMBRE_EMPRESA = "Reformas Pladur RyA";
export const LEMA = "Todo en pladur y reformas";
export const ZONA = "Sevilla y provincia";
export const TELEFONO = "691 84 84 96";
export const TELEFONO_INTL = "+34691848496";
export const TELEFONO_WA = "34691848496";

export const prefiereMenosMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// alineado con el breakpoint CSS que convierte la nav en hamburguesa y el
// carrusel de servicios en columna (ver css/estilos.css, @media max-width: 900px)
export const esMovil = window.matchMedia("(max-width: 900px)").matches;
export const esTactil = esMovil || window.matchMedia("(pointer: coarse)").matches;
