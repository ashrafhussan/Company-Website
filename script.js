(function(){
  // spotlight overlay (no HTML edits)
  document.body.classList.add("spotlight");
  const spot = document.createElement("div");
  spot.className = "spot";
  document.body.appendChild(spot);

  function setSpot(x, y){
    document.body.style.setProperty("--mx", x + "px");
    document.body.style.setProperty("--my", y + "px");
  }
  window.addEventListener("mousemove", (e) => setSpot(e.clientX, e.clientY), { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches[0]) setSpot(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  // Mobile nav
  const navToggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector("#nav");
  if (navToggle && nav) {
    navToggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Footer year
  const yearEl = document.querySelector("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Active nav
  const page = document.body.dataset.page;
  if (page) {
    document.querySelectorAll(".nav a[data-nav]").forEach((a) => {
      if (a.dataset.nav === page) a.classList.add("is-active");
    });
  }

  // Scroll progress bar (inject)
  const header = document.querySelector(".header");
  if (header && !header.querySelector(".progress")) {
    const bar = document.createElement("div");
    bar.className = "progress";
    header.appendChild(bar);

    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollTop = doc.scrollTop || document.body.scrollTop;
      const scrollHeight = doc.scrollHeight - doc.clientHeight;
      const p = scrollHeight > 0 ? (scrollTop / scrollHeight) : 0;
      header.style.setProperty("--p", String(Math.min(1, Math.max(0, p))));
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
  }

  // Staggered reveal
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  revealEls.forEach((el, idx) => {
    el.style.transitionDelay = (Math.min(idx, 10) * 55) + "ms";
  });

  if (revealEls.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  }

  // Hash offset
  const offset = header ? header.offsetHeight + 12 : 72;
  function scrollToHash(hash){
    const el = document.querySelector(hash);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: y, behavior: "smooth" });
  }

  if (window.location.hash) {
    setTimeout(() => scrollToHash(window.location.hash), 60);
  }

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (ev) => {
      const href = a.getAttribute("href");
      if (!href || href === "#") return;
      ev.preventDefault();
      history.pushState(null, "", href);
      scrollToHash(href);
    });
  });

  // Booking form -> Azure Static Web Apps API (/api/booking)
  const bookingForm = document.querySelector("#bookingForm");
  const bookingStatus = document.querySelector("#booking-status");
  const dateInput = document.querySelector("#b_date");

  if (dateInput) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    dateInput.min = min;
  }

  if (bookingForm) {
    bookingForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const btn = bookingForm.querySelector('button[type="submit"], input[type="submit"]');
      if (btn) btn.disabled = true;
      if (bookingStatus) bookingStatus.textContent = "Submitting booking…";

      const payload = {
        fullName: (bookingForm.querySelector('[name="fullName"]')?.value || "").trim(),
        email: (bookingForm.querySelector('[name="email"]')?.value || "").trim(),
        date: (bookingForm.querySelector('[name="date"]')?.value || "").trim(),
        time: (bookingForm.querySelector('[name="time"]')?.value || "").trim(),
        medium: (bookingForm.querySelector('[name="medium"]:checked')?.value || "").trim(),
        goal: (bookingForm.querySelector('[name="goal"]')?.value || "").trim(),
        sourcePage: window.location.pathname,
        _hp: (bookingForm.querySelector('[name="_hp"]')?.value || "").trim()
      };

      try {
        const res = await fetch("/api/booking", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Booking failed.");

        if (bookingStatus) bookingStatus.textContent = data.message || "Booking request received. We’ll email you shortly.";
        bookingForm.reset();
      } catch (err) {
        if (bookingStatus) bookingStatus.textContent = err.message || "Could not submit. Please try again.";
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

})();
