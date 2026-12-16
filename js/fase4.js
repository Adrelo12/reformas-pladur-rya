import { prefiereMenosMovimiento, esTactil, TELEFONO_WA } from "./config.js";

/* ===== BOTONES MAGNÉTICOS ===== */
function iniciarBotonesMagneticos() {
	if (esTactil || prefiereMenosMovimiento) return;
	document.querySelectorAll("[data-magnetico]").forEach((boton) => {
		boton.addEventListener("pointermove", (evento) => {
			const caja = boton.getBoundingClientRect();
			const x = evento.clientX - caja.left - caja.width / 2;
			const y = evento.clientY - caja.top - caja.height / 2;
			gsap.to(boton, { x: x * 0.3, y: y * 0.3, duration: 0.3, ease: "power2.out" });
		});
		boton.addEventListener("pointerleave", () => {
			gsap.to(boton, { x: 0, y: 0, duration: 0.4, ease: "power3.out" });
		});
	});
}

/* ===== TÍTULO DE CONTACTO: LETRAS QUE REACCIONAN AL RATÓN ===== */
function iniciarTextoMagnetico() {
	const titulo = document.querySelector("[data-texto-magnetico]");
	if (!titulo || esTactil || prefiereMenosMovimiento) return;

	const caracteres = new SplitText(titulo, { type: "chars", charsClass: "caracter" }).chars;
	const radio = 90;

	titulo.addEventListener("pointermove", (evento) => {
		caracteres.forEach((caracter) => {
			const caja = caracter.getBoundingClientRect();
			const cx = caja.left + caja.width / 2;
			const cy = caja.top + caja.height / 2;
			const dx = evento.clientX - cx;
			const dy = evento.clientY - cy;
			const distancia = Math.hypot(dx, dy);
			if (distancia < radio) {
				const fuerza = (1 - distancia / radio) * 18;
				gsap.to(caracter, { x: -(dx / distancia) * fuerza || 0, y: -(dy / distancia) * fuerza || 0, duration: 0.3, ease: "power2.out" });
			} else {
				gsap.to(caracter, { x: 0, y: 0, duration: 0.5, ease: "power3.out" });
			}
		});
	});
	titulo.addEventListener("pointerleave", () => {
		gsap.to(caracteres, { x: 0, y: 0, duration: 0.5, ease: "power3.out" });
	});
}

/* ===== FORMULARIO DE CONTACTO -> WHATSAPP ===== */
function iniciarFormularioContacto() {
	const formulario = document.querySelector("[data-formulario-contacto]");
	if (!formulario) return;

	formulario.addEventListener("submit", (evento) => {
		evento.preventDefault();
		const datos = new FormData(formulario);
		const nombre = datos.get("nombre")?.toString().trim() || "";
		const tipo = datos.get("tipo")?.toString().trim() || "";
		const mensaje = datos.get("mensaje")?.toString().trim() || "";

		const texto = `Hola, soy ${nombre}.\nTipo de trabajo: ${tipo}.\n${mensaje}`;
		const url = `https://wa.me/${TELEFONO_WA}?text=${encodeURIComponent(texto)}`;
		window.open(url, "_blank", "noopener");
	});
}

/* ===== VOLVER ARRIBA ===== */
function iniciarVolverArriba(lenis) {
	document.querySelectorAll("[data-volver-arriba]").forEach((enlace) => {
		enlace.addEventListener("click", (evento) => {
			evento.preventDefault();
			if (lenis) lenis.scrollTo(0);
			else window.scrollTo({ top: 0, behavior: "smooth" });
		});
	});
}

/* ===== TRANSICIÓN DE FONDO + LOGO DE CABECERA SEGÚN LA SECCIÓN ===== */
function iniciarTransicionFondo() {
	const secciones = document.querySelectorAll("[data-fondo]");
	if (!secciones.length) return;

	const observador = new IntersectionObserver(
		(entradas) => {
			entradas.forEach((entrada) => {
				if (!entrada.isIntersecting) return;
				document.body.classList.toggle("fondo-claro", entrada.target.dataset.fondo === "claro");
			});
		},
		{ threshold: 0.5 }
	);
	secciones.forEach((seccion) => observador.observe(seccion));
}

export function iniciarSeccionesFase4(lenis) {
	iniciarBotonesMagneticos();
	iniciarTextoMagnetico();
	iniciarFormularioContacto();
	iniciarVolverArriba(lenis);
	iniciarTransicionFondo();
}
