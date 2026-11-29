(() => {
  // Carpeta de assets según dónde se cargue este script (web estática o tema de WordPress)
  const ASSETS = ((document.currentScript && document.currentScript.src) || "").replace(/main\.js(\?.*)?$/, "") || "assets/";
  const root = document.documentElement;
  const q = new URLSearchParams(location.search);
  if (q.has("static")) root.classList.add("static");
  const theme = q.get("theme");
  if (theme === "light" || theme === "dark") root.dataset.theme = theme;
  root.classList.add("js");

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || q.has("static");

  // Nav: sólida en cuanto el hero deja de verse
  const nav = document.querySelector(".nav");
  const hero = document.querySelector(".hero");
  if (hero) new IntersectionObserver(([e]) => nav.classList.toggle("is-solid", !e.isIntersecting), {
    rootMargin: `-${nav.offsetHeight}px 0px 0px 0px`,
  }).observe(hero);
  else nav.classList.add("is-solid"); // páginas sin foto de cabecera (legales)

  // Menú móvil
  const menu = document.querySelector(".menu");
  const burger = document.querySelector(".nav__burger");
  const setMenu = (open) => {
    menu.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open);
    document.body.style.overflow = open ? "hidden" : "";
  };
  burger.addEventListener("click", () => setMenu(true));
  menu.querySelector(".menu__close").addEventListener("click", () => setMenu(false));
  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

  // Manifiesto: cada palabra en su span para el revelado ligado al scroll
  document.querySelectorAll(root.classList.contains("flat") ? "[data-none]" : "[data-words]").forEach((el) => {
    el.childNodes.forEach((node) => {
      if (node.nodeType !== 3 || !node.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.append(part);
        const s = document.createElement("span");
        s.className = "w";
        s.textContent = part;
        frag.append(s);
      });
      node.replaceWith(frag);
    });
  });

  // Apariciones al entrar en pantalla
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
    { rootMargin: "0px 0px -12% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Visita virtual (fichas de casa): el vídeo solo se carga al pulsar reproducir
  document.querySelectorAll(".tour").forEach((t) => {
    const v = t.querySelector("video");
    t.querySelector(".tour__play").addEventListener("click", () => {
      t.classList.add("is-playing");
      v.controls = true;
      v.play().catch(() => {});
    });
  });

  // Aviso de temporada de nieve (octubre-abril, una vez por visita). No tapa la presentación:
  // sale al terminar la locución, a los 26 s de entrar si no hay sonido, o al dejar atrás la portada.
  const snow = document.querySelector(".snowcard");
  if (snow && !root.classList.contains("flat")) {
    const mes = new Date().getMonth() + 1, KEYS = "mll-invierno-visto";
    let visto = false, hecho = false, t = 0;
    try { visto = sessionStorage.getItem(KEYS) === "1"; } catch (e) {}
    const marcar = () => { try { sessionStorage.setItem(KEYS, "1"); } catch (e) {} };
    const cerrar = () => { snow.classList.remove("is-on"); marcar(); setTimeout(() => { snow.hidden = true; }, 600); };
    const mostrar = () => {
      if (hecho) return; hecho = true; clearTimeout(t); removeEventListener("scroll", alBajar);
      snow.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => snow.classList.add("is-on")));
      snow.querySelector(".snowcard__x").focus({ preventScroll: true });
    };
    const alBajar = () => { if (scrollY > innerHeight * 0.6) mostrar(); };
    const armar = () => {
      if (root.classList.contains("static")) return mostrar();
      document.addEventListener("mll:locucion-fin", mostrar, { once: true });
      t = setTimeout(mostrar, 26000);
      addEventListener("scroll", alBajar, { passive: true });
    };
    if ((mes >= 10 || mes <= 4) && !visto) {
      if (root.classList.contains("entered")) armar();
      else new MutationObserver((_, o) => { if (root.classList.contains("entered")) { o.disconnect(); armar(); } })
        .observe(root, { attributes: true, attributeFilter: ["class"] });
    }
    snow.querySelector(".snowcard__x").addEventListener("click", cerrar);
    snow.addEventListener("click", (e) => { if (e.target === snow) cerrar(); });
    snow.querySelectorAll("a").forEach((a) => a.addEventListener("click", marcar));
    addEventListener("keydown", (e) => e.key === "Escape" && snow.classList.contains("is-on") && cerrar());
  }

  // Vídeo de portada: arranca al entrar (o al cargar si no hay pantalla de entrada)
  const vid = document.querySelector(".hero__video");
  const playVideo = () => {
    if (!vid || reduce || root.classList.contains("flat") || (navigator.connection && navigator.connection.saveData)) return;
    if (!vid.src) {
      // móvil vertical: recorte propio; pantallas grandes o retina: 1080p; resto: 720p
      const big = innerWidth * (devicePixelRatio || 1) >= 1700;
      vid.src = ASSETS + "video/" + (matchMedia("(max-width: 700px)").matches ? "portada-movil.mp4" : big ? "portada-1080.mp4" : "portada.mp4");
    }
    vid.addEventListener("playing", () => vid.classList.add("is-on"), { once: true });
    vid.play().catch(() => {});
  };

  // Sonido: ambiente del valle en bucle y, al entrar, música + saludo con el nombre + locución.
  const sb = document.querySelector(".sound");
  if (sb && !root.classList.contains("flat")) {
    const KEY = "mll-sonido-2", DIR = ASSETS + "audio/";
    const get = (st, k) => { try { return st.getItem(k); } catch (e) { return null; } };
    const set = (st, k, v) => { try { st.setItem(k, v); } catch (e) {} };
    const mk = (f, loop) => { const a = new Audio(DIR + f); a.preload = "auto"; a.loop = !!loop; return a; };
    const amb = mk("ambiente.mp3", true), mus = mk("musica.mp3"), loc = mk("locucion.mp3");
    amb.volume = 0;
    // Saludos pregrabados ("Hola… Nombre."). Todos duran lo mismo y acaban en el mismo instante,
    // así que música, saludo y locución arrancan a la vez en el mismo gesto y quedan sincronizados.
    let names = new Set(), sal = mk("saludos/generico.mp3"), salKey = "generico";
    fetch(DIR + "saludos/index.json").then((r) => r.json()).then((l) => { names = new Set(l); }).catch(() => {});
    const keyOf = (txt) => {
      const k = (txt || "").trim().split(/\s+/)[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
      return names.has(k) ? k : "generico";
    };
    const useGreeting = (txt) => {
      const k = keyOf(txt);
      if (k !== salKey) { salKey = k; sal = mk("saludos/" + k + ".mp3"); }
    };
    let on = false, muted = get(localStorage, KEY) === "off", fade = 0, lvl = 0;
    // El nivel se lleva en `lvl` y no se lee de amb.volume: en iOS el volumen es de solo lectura.
    const fadeTo = (target) => {
      clearInterval(fade);
      fade = setInterval(() => {
        const d = target - lvl;
        lvl = Math.abs(d) < 0.03 ? target : lvl + Math.sign(d) * 0.03;
        amb.volume = lvl;
        if (lvl === target) { clearInterval(fade); if (!target) amb.pause(); }
      }, 60);
    };
    const ui = () => {
      sb.classList.toggle("is-on", on);
      sb.setAttribute("aria-pressed", on);
      sb.setAttribute("aria-label", on ? "Silenciar sonido" : "Activar sonido");
      sb.querySelector(".sound__label").textContent = on ? "" : "Activar sonido";
    };
    // Todos los play() se lanzan en la misma llamada, sin esperar entre ellos:
    // Safari solo permite arrancar un audio dentro del propio gesto del usuario.
    // Un toque dispara varios eventos seguidos y los primeros aún no cuentan como gesto:
    // cada intento lleva su número para que uno fallido no pare lo que otro posterior ya arrancó.
    let attempt = 0, vozDone = false;
    loc.addEventListener("ended", () => { vozDone = true; document.dispatchEvent(new Event("mll:locucion-fin")); });
    const seq = () => [mus, sal, loc];
    const start = () => {
      if (on) return Promise.resolve(true);
      if (muted) return Promise.resolve(false);
      const id = ++attempt;
      const pa = amb.play();
      if (!vozDone) seq().forEach((a) => { if (!a.ended) a.play().catch(() => {}); });
      return pa.then(() => { if (!on) { on = true; fadeTo(0.45); ui(); } return true; })
               .catch(() => { if (id === attempt && !on) seq().forEach((a) => { a.pause(); a.currentTime = 0; }); return false; });
    };
    const stop = () => { on = false; vozDone = true; seq().forEach((a) => a.pause()); fadeTo(0); ui(); };
    sb.addEventListener("click", () => {
      if (on) { muted = true; set(localStorage, KEY, "off"); stop(); }
      else { muted = false; set(localStorage, KEY, "on"); start(); }
    });
    // Si el navegador bloquea el sonido al cargar, arranca con el primer toque o tecla
    const autoStart = () => start().then((ok) => {
      if (ok || muted) return;
      const evs = ["pointerdown", "pointerup", "mousedown", "touchend", "click", "keydown"];
      const first = (e) => {
        if (e.target.closest && e.target.closest(".sound")) return;
        start().then((ok2) => { if (ok2) evs.forEach((n) => removeEventListener(n, first, true)); });
      };
      evs.forEach((n) => addEventListener(n, first, true));
    });
    // Pantalla de entrada: el clic en "Entrar" es el gesto que los navegadores exigen para sonar
    const intro = document.querySelector(".intro");
    if (intro && !root.classList.contains("entered")) {
      const input = intro.querySelector(".intro__input"), hello = document.querySelector(".hero__hello");
      let t = 0;
      input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => useGreeting(input.value), 250); });
      const enter = (withSound) => {
        const name = input.value.trim().replace(/\s+/g, " ").slice(0, 24);
        useGreeting(name);
        root.classList.add("entered");
        muted = !withSound;
        set(localStorage, KEY, withSound ? "on" : "off");
        if (withSound) start(); else ui();
        playVideo();
        if (name && hello && /^[\p{L} .'-]+$/u.test(name)) {
          hello.textContent = "Hola, " + name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) + ".";
          setTimeout(() => hello.classList.add("is-on"), 900);
        }
        input.blur();
        setTimeout(() => intro.remove(), 1100);
      };
      intro.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); enter(true); });
      intro.querySelector(".intro__mute").addEventListener("click", () => enter(false));
    } else { autoStart(); playVideo(); }
    document.addEventListener("visibilitychange", () => {
      if (!on) return;
      if (document.hidden) { amb.pause(); seq().forEach((a) => a.pause()); }
      else { amb.play().catch(() => {}); if (!vozDone) seq().forEach((a) => { if (!a.ended && a.currentTime > 0) a.play().catch(() => {}); }); }
    });
    ui();
  } else playVideo();


  /* Mapas de rutas: la línea se dibuja al entrar en pantalla, el punto avanza y los sitios aparecen a su paso */
  document.querySelectorAll(".rmap").forEach((m) => {
    const ruta = m.querySelector(".rmap__ruta"), sombra = m.querySelector(".rmap__sombra"), yo = m.querySelector(".rmap__yo");
    const kmEl = m.querySelector(".rmap__km"), kmTot = parseFloat(m.dataset.km), L = ruta.getTotalLength();
    const fmt = (k) => k.toFixed(1).replace(".", ",") + " km";
    // posición de cada marca a lo largo de la línea
    const mks = [...m.querySelectorAll(".rmap__mk")].map((g) => {
      const x = +g.dataset.x, y = +g.dataset.y; let best = 0, bd = Infinity;
      for (let s = 0; s <= L; s += L / 400) { const p = ruta.getPointAtLength(s), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = s; } }
      return { g, at: best / L };
    });
    const pintar = (f) => {
      [ruta, sombra].forEach((p) => { p.style.strokeDasharray = L; p.style.strokeDashoffset = L * (1 - f); });
      const p = ruta.getPointAtLength(L * f); yo.setAttribute("cx", p.x); yo.setAttribute("cy", p.y);
      if (!m.classList.contains("is-3d")) kmEl.textContent = "num" in kmEl.dataset ? fmt(kmTot * f).replace(" km", "") : fmt(kmTot * f);
      mks.forEach((k) => k.g.classList.toggle("is-on", f >= k.at - 0.01));
    };
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches || root.classList.contains("static");
    let raf;
    const animar = () => {
      cancelAnimationFrame(raf); m.classList.add("is-anim");
      const dur = 2600 + Math.min(kmTot, 20) * 160, t0 = performance.now();
      const paso = (t) => { const x = Math.min(1, (t - t0) / dur), f = x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; pintar(f); if (x < 1) raf = requestAnimationFrame(paso); };
      raf = requestAnimationFrame(paso);
    };
    if (quieto) { pintar(1); m.querySelector(".rmap__otra").hidden = true; return; }
    pintar(0); m.classList.add("is-anim");
    new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { animar(); io.disconnect(); } }), { threshold: 0.45 }).observe(m);
    m.querySelector(".rmap__otra").addEventListener("click", animar);
  });
})();
