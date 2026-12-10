import * as THREE from "three";

gsap.registerPlugin(ScrollTrigger, SplitText);

const prefiereMenosMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ===== SCROLL SUAVE (LENIS + GSAP) ===== */
let lenis = null;
if (!prefiereMenosMovimiento) {
	lenis = new Lenis({ autoRaf: false });
	lenis.on("scroll", ScrollTrigger.update);
	gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000));
	gsap.ticker.lagSmoothing(0);
}

document.querySelectorAll('a[href^="#"]').forEach((enlace) => {
	enlace.addEventListener("click", (evento) => {
		const destino = document.querySelector(enlace.getAttribute("href"));
		if (!destino) return;
		evento.preventDefault();
		if (lenis) lenis.scrollTo(destino);
		else destino.scrollIntoView({ behavior: "smooth" });
	});
});

/* ===== PRECARGA ===== */
function iniciarPrecarga(callback) {
	const numero = document.querySelector(".precarga-numero");
	const contador = { valor: 0 };

	gsap.to(contador, {
		valor: 100,
		duration: prefiereMenosMovimiento ? 0 : 1.4,
		ease: "power1.inOut",
		onUpdate: () => (numero.textContent = Math.round(contador.valor)),
		onComplete: () => {
			gsap.to(".precarga", {
				opacity: 0,
				duration: 0.6,
				onComplete: () => {
					document.querySelector(".precarga").style.display = "none";
					callback();
				},
			});
		},
	});
}

/* ===== TÍTULOS CON SPLITTEXT ===== */
function prepararSplits() {
	const splits = [];
	document.querySelectorAll("[data-split]").forEach((elemento) => {
		const split = new SplitText(elemento, { type: "chars" });
		gsap.set(split.chars, { yPercent: 120, opacity: 0 });
		splits.push({ elemento, split });
	});
	return splits;
}

function animarEntradaHero(splits) {
	const heroSplit = splits.find((s) => s.elemento.classList.contains("hero-titulo"));
	if (heroSplit) {
		gsap.to(heroSplit.split.chars, {
			yPercent: 0,
			opacity: 1,
			duration: 1,
			stagger: 0.03,
			ease: "power3.out",
		});
	}
	gsap.from(".hero-subtitulo, .hero-cta, .hero-scroll", {
		opacity: 0,
		y: 20,
		duration: 0.8,
		stagger: 0.1,
		delay: 0.4,
		ease: "power2.out",
	});
}

function animarSplitsEnScroll(splits) {
	splits.forEach(({ elemento, split }) => {
		if (elemento.classList.contains("hero-titulo")) return;
		gsap.to(split.chars, {
			yPercent: 0,
			opacity: 1,
			duration: 0.8,
			stagger: 0.02,
			ease: "power3.out",
			scrollTrigger: { trigger: elemento, start: "top 80%" },
		});
	});
}

/* ===== REVELADO DE TARJETAS AL HACER SCROLL ===== */
function animarTarjetas() {
	gsap.to(".tarjeta-servicio", {
		opacity: 1,
		y: 0,
		duration: 0.8,
		stagger: 0.12,
		ease: "power3.out",
		scrollTrigger: { trigger: ".rejilla-servicios", start: "top 75%" },
	});

	gsap.to(".tarjeta-ventaja", {
		opacity: 1,
		y: 0,
		duration: 0.7,
		stagger: 0.1,
		ease: "power3.out",
		scrollTrigger: { trigger: ".rejilla-ventajas", start: "top 80%" },
	});
}

/* ===== BOTONES MAGNÉTICOS ===== */
function iniciarBotonesMagneticos() {
	document.querySelectorAll("[data-magnetico]").forEach((boton) => {
		boton.addEventListener("mousemove", (evento) => {
			const caja = boton.getBoundingClientRect();
			const x = evento.clientX - caja.left - caja.width / 2;
			const y = evento.clientY - caja.top - caja.height / 2;
			gsap.to(boton, { x: x * 0.3, y: y * 0.3, duration: 0.3, ease: "power2.out" });
		});
		boton.addEventListener("mouseleave", () => {
			gsap.to(boton, { x: 0, y: 0, duration: 0.4, ease: "power3.out" });
		});
	});
}

/* ===== ESCENA 3D DEL HERO (PANELES DE PLADUR) ===== */
function iniciarEscena3D() {
	const contenedor = document.getElementById("hero-canvas");

	const escena = new THREE.Scene();
	const camara = new THREE.PerspectiveCamera(45, contenedor.clientWidth / contenedor.clientHeight, 0.1, 100);
	camara.position.set(0, 0, 9);

	const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true });
	renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderizador.setSize(contenedor.clientWidth, contenedor.clientHeight);
	contenedor.appendChild(renderizador.domElement);

	const grupoPaneles = new THREE.Group();
	escena.add(grupoPaneles);

	const materialPanel = new THREE.MeshStandardMaterial({ color: 0xd9d6d1, roughness: 0.8, metalness: 0.05 });
	const materialLed = new THREE.MeshStandardMaterial({ color: 0xff7a3d, emissive: 0xff7a3d, emissiveIntensity: 1.6 });

	const totalPaneles = 7;
	for (let i = 0; i < totalPaneles; i++) {
		const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.08), materialPanel);
		panel.position.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
		panel.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * 0.3);
		grupoPaneles.add(panel);

		if (i % 2 === 0) {
			const led = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.02), materialLed);
			led.position.copy(panel.position);
			led.position.y += 0.5;
			led.rotation.copy(panel.rotation);
			grupoPaneles.add(led);
		}
	}

	escena.add(new THREE.AmbientLight(0xffffff, 0.6));
	const luzDireccional = new THREE.DirectionalLight(0xffffff, 1.2);
	luzDireccional.position.set(4, 6, 6);
	escena.add(luzDireccional);

	let objetivoX = 0;
	let objetivoY = 0;
	window.addEventListener("pointermove", (evento) => {
		objetivoX = (evento.clientX / window.innerWidth - 0.5) * 0.6;
		objetivoY = (evento.clientY / window.innerHeight - 0.5) * 0.6;
	});

	if (!prefiereMenosMovimiento) {
		gsap.to(grupoPaneles.rotation, {
			y: Math.PI * 2,
			scrollTrigger: {
				trigger: "#hero",
				start: "top top",
				end: "bottom top",
				scrub: true,
			},
		});
	}

	function alRedimensionar() {
		const ancho = contenedor.clientWidth;
		const alto = contenedor.clientHeight;
		camara.aspect = ancho / alto;
		camara.updateProjectionMatrix();
		renderizador.setSize(ancho, alto);
	}
	window.addEventListener("resize", alRedimensionar);

	renderizador.setAnimationLoop(() => {
		grupoPaneles.rotation.x += (objetivoY - grupoPaneles.rotation.x) * 0.02;
		if (prefiereMenosMovimiento) {
			grupoPaneles.rotation.y += (objetivoX - grupoPaneles.rotation.y) * 0.02;
		}
		renderizador.render(escena, camara);
	});
}

/* ===== PIE: AÑO ACTUAL ===== */
document.querySelector(".pie-year").textContent = `© ${new Date().getFullYear()} Reformas Pladur RyA`;

/* ===== ARRANQUE ===== */
iniciarEscena3D();
iniciarBotonesMagneticos();
const splits = prepararSplits();

iniciarPrecarga(() => {
	animarEntradaHero(splits);
	animarSplitsEnScroll(splits);
	animarTarjetas();
	ScrollTrigger.refresh();
});
