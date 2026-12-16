import { iniciarEscenaHero } from "./escena-3d.js";
import { prefiereMenosMovimiento, esMovil } from "./config.js";

gsap.registerPlugin(ScrollTrigger, SplitText);

function mapaRango(valor, inicio, fin) {
	if (fin === inicio) return valor >= fin ? 1 : 0;
	return Math.min(1, Math.max(0, (valor - inicio) / (fin - inicio)));
}

/* ===== SCROLL SUAVE (LENIS + GSAP) ===== */
let lenis = null;
function iniciarScrollSuave() {
	// en movil dejamos el scroll tactil nativo del sistema (mas fluido, sin tirones)
	if (prefiereMenosMovimiento || esMovil) return;
	lenis = new Lenis({ autoRaf: false });
	lenis.on("scroll", ScrollTrigger.update);
	gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000));
	gsap.ticker.lagSmoothing(0);
}

function iniciarNavegacionSuave() {
	document.querySelectorAll('a[href^="#"]:not([href="#"])').forEach((enlace) => {
		enlace.addEventListener("click", (evento) => {
			const destino = document.querySelector(enlace.getAttribute("href"));
			if (!destino) return;
			evento.preventDefault();
			if (lenis) lenis.scrollTo(destino);
			else destino.scrollIntoView({ behavior: "smooth" });
		});
	});
}

/* ===== PRECARGA ===== */
function iniciarPrecarga(callback) {
	const numero = document.querySelector(".precarga-numero");
	const relleno = document.querySelector(".precarga-nivel-relleno");
	const burbuja = document.querySelector(".precarga-nivel-burbuja");
	const contador = { valor: 0 };

	gsap.to(contador, {
		valor: 100,
		duration: prefiereMenosMovimiento ? 0 : 1.6,
		ease: "power1.inOut",
		onUpdate: () => {
			const v = Math.round(contador.valor);
			numero.textContent = `${v}%`;
			relleno.style.width = `${v}%`;
			burbuja.style.left = `${v}%`;
		},
		onComplete: () => {
			const tl = gsap.timeline({
				onComplete: () => {
					document.querySelector(".precarga").style.display = "none";
					callback();
				},
			});
			tl.to([".precarga-logo", ".precarga-nivel", ".precarga-numero"], { opacity: 0, duration: 0.35 })
				.to(".precarga-placa-izq", { xPercent: -100, duration: 0.7, ease: "power3.inOut" }, "<")
				.to(".precarga-placa-der", { xPercent: 100, duration: 0.7, ease: "power3.inOut" }, "<");
		},
	});
}

/* ===== TEXTO DENTRO DEL HUECO DE TV (posicion/escala por proyeccion 3D) ===== */
const FUENTE_NOMBRE_DISENO = 90; // px, coincide con .hueco-nombre en el CSS
const MINIMO_NOMBRE_ESCRITORIO = 64;
const MINIMO_NOMBRE_MOVIL = 36;

function iniciarHuecoTexto(escenaHero) {
	const contenedor = document.getElementById("hueco-texto");
	if (!contenedor) return;

	// tamano real del bloque de texto a escala 1 (90px de titulo), medido una vez:
	// asi la escala para que "quepa en el hueco" se calcula sobre el tamano real,
	// no sobre un numero inventado que podia desbordar la pantalla.
	contenedor.style.transformOrigin = "0 0";
	let anchoNatural = 0;
	let altoNatural = 0;
	function medirTamanoNatural() {
		const transformPrevio = contenedor.style.transform;
		contenedor.style.transform = "scale(1)";
		anchoNatural = contenedor.offsetWidth || anchoNatural;
		altoNatural = contenedor.offsetHeight || altoNatural;
		contenedor.style.transform = transformPrevio;
	}
	medirTamanoNatural();
	document.fonts?.ready.then(medirTamanoNatural);
	window.addEventListener("resize", medirTamanoNatural);

	escenaHero.registrarProyeccion(({ centroX, centroY, ancho, alto, anchoContenedor }) => {
		if (!anchoNatural) return;
		const minimo = esMovil ? MINIMO_NOMBRE_MOVIL : MINIMO_NOMBRE_ESCRITORIO;
		const escalaMinima = minimo / FUENTE_NOMBRE_DISENO;

		// el hueco no siempre esta centrado en la pantalla (camara en 3/4): el limite
		// real es el hueco MENOR de los dos lados desde el centro hasta cada borde
		const espacioMitad = Math.min(centroX, anchoContenedor - centroX) * 0.92;
		const escalaMaxima = (espacioMitad * 2) / anchoNatural;

		// cabe tanto a lo ancho como a lo alto del hueco (antes solo miraba el ancho
		// y el texto se salia por arriba del mueble)
		let escala = Math.min(ancho / anchoNatural, alto / altoNatural, escalaMaxima);
		escala = Math.max(escala, escalaMinima);

		const x = centroX - (anchoNatural * escala) / 2;
		const y = centroY - (altoNatural * escala) / 2;
		contenedor.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
	});
}

/* ===== HERO 3D LIGADO AL SCROLL ===== */
function iniciarHero() {
	const contenedor = document.getElementById("hero-canvas");
	const escenaHero = iniciarEscenaHero({ contenedor, prefiereMenosMovimiento, esMovil });
	iniciarHuecoTexto(escenaHero);
	const textoHueco = document.getElementById("hueco-texto");

	if (prefiereMenosMovimiento) {
		escenaHero.actualizarDesdeScroll({ esqueleto: 1, placas: 1, juntas: 0, pintura: 1, luces: 1 }, 1);
		if (textoHueco) {
			textoHueco.style.opacity = 1;
			textoHueco.classList.add("hueco-texto-pintado");
		}
		return escenaHero;
	}

	ScrollTrigger.create({
		trigger: ".seccion-hero-pin",
		pin: ".hero-vista",
		start: "top top",
		end: "bottom bottom",
		scrub: 1,
		onUpdate(self) {
			const p = self.progress;
			escenaHero.actualizarDesdeScroll(
				{
					esqueleto: mapaRango(p, 0, 0.22),
					placas: mapaRango(p, 0.2, 0.48),
					juntas: mapaRango(p, 0.44, 0.55),
					pintura: mapaRango(p, 0.52, 0.7),
					luces: mapaRango(p, 0.78, 1),
				},
				p
			);
			if (textoHueco) textoHueco.style.opacity = mapaRango(p, 0.05, 0.14);
		},
	});

	if (!esMovil) {
		window.addEventListener("pointermove", (evento) => {
			const x = evento.clientX / window.innerWidth - 0.5;
			const y = evento.clientY / window.innerHeight - 0.5;
			escenaHero.actualizarParalaje(x, y);
		});
	}

	const observador = new IntersectionObserver(
		([entrada]) => escenaHero.establecerVisible(entrada.isIntersecting),
		{ threshold: 0 }
	);
	observador.observe(document.querySelector(".seccion-hero-pin"));

	return escenaHero;
}

/* ===== REDIMENSIONADO Y CAMBIO DE ORIENTACION ===== */
function iniciarRedimensionado(escenaHero) {
	let temporizador = null;
	const alCambiarTamano = () => {
		clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			escenaHero?.alRedimensionar();
			ScrollTrigger.refresh();
		}, 200);
	};
	window.addEventListener("resize", alCambiarTamano);
	window.addEventListener("orientationchange", alCambiarTamano);
}

/* ===== MENÚ MÓVIL (HAMBURGUESA) ===== */
function iniciarMenuMovil() {
	const boton = document.querySelector("[data-menu-boton]");
	const nav = document.querySelector(".cabecera-nav");
	if (!boton || !nav) return;

	boton.addEventListener("click", () => {
		const abierto = nav.classList.toggle("cabecera-nav-abierta");
		boton.classList.toggle("menu-boton-abierto", abierto);
		boton.setAttribute("aria-expanded", String(abierto));
		document.body.classList.toggle("menu-abierto", abierto);
	});

	nav.querySelectorAll("a").forEach((enlace) =>
		enlace.addEventListener("click", () => {
			nav.classList.remove("cabecera-nav-abierta");
			boton.classList.remove("menu-boton-abierto");
			boton.setAttribute("aria-expanded", "false");
			document.body.classList.remove("menu-abierto");
		})
	);
}

/* ===== PIE: AÑO ACTUAL ===== */
function iniciarPieAnio() {
	const elemento = document.querySelector(".pie-year");
	if (elemento) elemento.textContent = `© ${new Date().getFullYear()}`;
}

/* ===== ARRANQUE ===== */
export function iniciarSitio() {
	iniciarScrollSuave();
	iniciarNavegacionSuave();
	iniciarMenuMovil();
	iniciarPieAnio();
	const escenaHero = iniciarHero();
	iniciarRedimensionado(escenaHero);

	iniciarPrecarga(() => {
		ScrollTrigger.refresh();
	});

	return { lenis };
}
