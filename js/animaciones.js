import { iniciarEscenaHero } from "./escena-3d.js";

gsap.registerPlugin(ScrollTrigger, SplitText);

const prefiereMenosMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esMovil = window.matchMedia("(max-width: 768px)").matches;

function mapaRango(valor, inicio, fin) {
	if (fin === inicio) return valor >= fin ? 1 : 0;
	return Math.min(1, Math.max(0, (valor - inicio) / (fin - inicio)));
}

/* ===== SCROLL SUAVE (LENIS + GSAP) ===== */
let lenis = null;
function iniciarScrollSuave() {
	if (prefiereMenosMovimiento) return;
	lenis = new Lenis({ autoRaf: false });
	lenis.on("scroll", ScrollTrigger.update);
	gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000));
	gsap.ticker.lagSmoothing(0);
}

function iniciarNavegacionSuave() {
	document.querySelectorAll('a[href^="#"]').forEach((enlace) => {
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

/* ===== TEXTOS DEL HERO (letra a letra, ligados al scroll) ===== */
function prepararTextosHero() {
	return [...document.querySelectorAll("[data-texto-hero]")].map((elemento) => ({
		elemento,
		caracteres: new SplitText(elemento, { type: "chars", charsClass: "caracter" }).chars,
	}));
}

const RANGOS_TEXTO_HERO = [
	{ entrada: [0.02, 0.12], salida: [0.18, 0.23] },
	{ entrada: [0.27, 0.35], salida: [0.44, 0.49] },
	{ entrada: [0.74, 0.85], salida: [1, 1] },
];

function actualizarTextosHero(textos, progreso) {
	textos.forEach(({ caracteres }, indice) => {
		const [entradaIni, entradaFin] = RANGOS_TEXTO_HERO[indice].entrada;
		const [salidaIni, salidaFin] = RANGOS_TEXTO_HERO[indice].salida;
		const salida = 1 - mapaRango(progreso, salidaIni, salidaFin);

		caracteres.forEach((caracter, i) => {
			const umbral = entradaIni + (i / caracteres.length) * (entradaFin - entradaIni) * 0.7;
			const entrada = mapaRango(progreso, umbral, umbral + (entradaFin - entradaIni) * 0.3);
			const visibilidad = entrada * salida;
			caracter.style.opacity = visibilidad;
			caracter.style.transform = `translateY(${(1 - entrada) * 60}%)`;
		});
	});
}

/* ===== HERO 3D LIGADO AL SCROLL ===== */
function iniciarHero() {
	const contenedor = document.getElementById("hero-canvas");
	const escenaHero = iniciarEscenaHero({ contenedor, prefiereMenosMovimiento, esMovil });
	const textosHero = prepararTextosHero();

	if (prefiereMenosMovimiento) {
		actualizarTextosHero(textosHero, 1);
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
			escenaHero.actualizarDesdeScroll({
				esqueleto: mapaRango(p, 0, 0.25),
				placas: mapaRango(p, 0.22, 0.5),
				juntas: mapaRango(p, 0.45, 0.55),
				pintura: mapaRango(p, 0.52, 0.68),
				retirada: mapaRango(p, 0.68, 0.92),
				luces: mapaRango(p, 0.8, 1),
			});
			actualizarTextosHero(textosHero, p);
		},
	});

	window.addEventListener("pointermove", (evento) => {
		const x = evento.clientX / window.innerWidth - 0.5;
		const y = evento.clientY / window.innerHeight - 0.5;
		escenaHero.actualizarParalaje(x, y);
	});

	const observador = new IntersectionObserver(
		([entrada]) => escenaHero.establecerVisible(entrada.isIntersecting),
		{ threshold: 0 }
	);
	observador.observe(document.querySelector(".seccion-hero-pin"));

	window.addEventListener("resize", () => escenaHero.alRedimensionar());

	return escenaHero;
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
	iniciarPieAnio();
	iniciarHero();

	iniciarPrecarga(() => {
		ScrollTrigger.refresh();
	});
}
