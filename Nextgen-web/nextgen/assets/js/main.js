/* NextGen Digital Hub — shared behavior */
(function () {
  "use strict";

  /* ---------- Theme ---------- */
  const root = document.documentElement;
  const stored = localStorage.getItem("ngdh-theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  root.setAttribute("data-theme", stored || (prefersDark ? "dark" : "light"));

  function toggleTheme() {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("ngdh-theme", next);
    document.querySelectorAll("[data-theme-icon]").forEach((el) => {
      el.textContent = next === "dark" ? "☀" : "☾";
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const mainContent = document.querySelector("main");
    const siteFooter = document.querySelector(".site-footer");
    const robots = document.querySelector('meta[name="robots"]')?.content || "";
    if (mainContent && siteFooter && !robots.toLowerCase().includes("noindex")) {
      const shareSection = document.createElement("section");
      shareSection.className = "section section-alt share-section";
      shareSection.setAttribute("aria-label", "Share this page");
      shareSection.innerHTML = `
        <div class="wrap">
          <div class="share-panel">
            <div class="share-copy">
              <span class="eyebrow">Spread the word</span>
              <h2>Share this page</h2>
              <p>Help more people discover NextGen Digital Hub.</p>
            </div>
            <div class="share-actions">
              <a class="btn btn-ghost" data-share="facebook" target="_blank" rel="noopener noreferrer">Facebook</a>
              <a class="btn btn-ghost" data-share="whatsapp" target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a class="btn btn-ghost" data-share="x" target="_blank" rel="noopener noreferrer">X (Twitter)</a>
            </div>
          </div>
        </div>`;
      siteFooter.before(shareSection);

      const getShareDetails = () => {
        const canonical = document.querySelector('link[rel="canonical"]')?.href;
        const url = new URL(canonical || window.location.href);
        if (url.pathname.endsWith("/post.html")) {
          const slug = new URL(window.location.href).searchParams.get("slug");
          if (slug) url.searchParams.set("slug", slug);
        }
        url.hash = "";
        const title = document.querySelector('meta[property="og:title"]')?.content || document.title;
        return { url: url.toString(), title };
      };

      const updateShareLinks = () => {
        const { url, title } = getShareDetails();
        const facebook = new URL("https://www.facebook.com/sharer/sharer.php");
        facebook.searchParams.set("u", url);
        const whatsapp = new URL("https://wa.me/");
        whatsapp.searchParams.set("text", `${title} ${url}`);
        const x = new URL("https://twitter.com/intent/tweet");
        x.searchParams.set("url", url);
        x.searchParams.set("text", title);
        shareSection.querySelector('[data-share="facebook"]').href = facebook.toString();
        shareSection.querySelector('[data-share="whatsapp"]').href = whatsapp.toString();
        shareSection.querySelector('[data-share="x"]').href = x.toString();
      };

      updateShareLinks();
      shareSection.addEventListener("click", updateShareLinks);
    }

    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", toggleTheme);
    });
    document.querySelectorAll("[data-theme-icon]").forEach((el) => {
      el.textContent = root.getAttribute("data-theme") === "dark" ? "☀" : "☾";
    });

    const donationForm = document.querySelector('form[data-form-type="donation"]');
    if (donationForm) {
      const provider = donationForm.querySelector("#d-provider");
      const phoneField = donationForm.querySelector("#d-msisdn-field");
      const phoneInput = donationForm.querySelector("#d-msisdn");
      const frequency = donationForm.querySelector("#d-freq");
      const monthlyOption = frequency.querySelector('option[value="Monthly"]');
      const updatePaymentFields = () => {
        const mobilePayment = provider.value === "MPESA" || provider.value === "AIRTEL_MONEY";
        phoneField.style.display = mobilePayment ? "block" : "none";
        phoneInput.required = mobilePayment;
        monthlyOption.disabled = provider.value === "MPESA";
        if (monthlyOption.disabled && frequency.value === "Monthly") frequency.value = "One-time";
      };
      provider.addEventListener("change", updatePaymentFields);
      updatePaymentFields();
    }

    /* ---------- Mobile nav ---------- */
    const mToggle = document.querySelector("[data-mobile-toggle]");
    const mNav = document.querySelector("[data-mobile-nav]");
    if (mToggle && mNav) {
      mToggle.addEventListener("click", () => {
        const open = mNav.classList.toggle("open");
        mToggle.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.style.overflow = open ? "hidden" : "";
      });
      mNav.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", () => {
          mNav.classList.remove("open");
          mToggle.setAttribute("aria-expanded", "false");
          document.body.style.overflow = "";
        })
      );
    }

    /* ---------- Active nav link ---------- */
    const path = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-link, .mobile-nav a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (href === path) a.classList.add("active");
    });

    /* ---------- Scroll reveal ---------- */
    const revealEls = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && revealEls.length) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add("in");
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("in"));
    }

    /* ---------- Accordion (FAQ) ---------- */
    document.querySelectorAll(".accordion-item").forEach((item) => {
      const btn = item.querySelector(".q");
      const panel = item.querySelector(".a");
      if (!btn || !panel) return;
      btn.addEventListener("click", () => {
        const isOpen = item.classList.contains("open");
        item.closest(".accordion")?.querySelectorAll(".accordion-item.open").forEach((other) => {
          if (other !== item) {
            other.classList.remove("open");
            other.querySelector(".a").style.maxHeight = null;
            other.querySelector(".q").setAttribute("aria-expanded", "false");
          }
        });
        item.classList.toggle("open", !isOpen);
        btn.setAttribute("aria-expanded", (!isOpen).toString());
        panel.style.maxHeight = !isOpen ? panel.scrollHeight + "px" : null;
      });
    });

    /* ---------- Form handler ----------
       Forms tagged with data-form-type are wired to the real NextGen Digital
       Hub API (see assets/js/api.js + assets/js/config.js). Any other form
       with data-handle but no recognized type falls back to a generic fetch
       against its `action` attribute. */
    document.querySelectorAll("form[data-handle]").forEach((form) => {
      const statusEl = form.querySelector(".form-status");
      const formType = form.getAttribute("data-form-type");

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        const submitBtn = form.querySelector('[type="submit"]');
        const originalLabel = submitBtn ? submitBtn.textContent : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Sending…";
        }
        const showStatus = (ok, msg) => {
          if (!statusEl) return;
          statusEl.textContent = msg;
          statusEl.className = "form-status show " + (ok ? "ok" : "err");
        };
        const fd = Object.fromEntries(new FormData(form).entries());

        try {
          if (formType && window.NGDH_API) {
            await submitToApi(formType, fd, form);
            showStatus(true, successMessage(formType));
            form.reset();
          } else {
            const action = form.getAttribute("action") || "";
            const placeholderActions = ["", "#", "REPLACE_WITH_ENDPOINT"];
            if (placeholderActions.includes(action)) {
              await new Promise((r) => setTimeout(r, 400));
              showStatus(false, "This form isn't connected to an endpoint yet.");
            } else {
              const res = await fetch(action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
              if (res.ok) {
                showStatus(true, "Thank you — your message has been received.");
                form.reset();
              } else {
                showStatus(false, "Something went wrong sending this. Please try again.");
              }
            }
          }
        } catch (err) {
          showStatus(false, err.message || "Something went wrong. Please try again.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
          }
        }
      });
    });

    function successMessage(formType) {
      switch (formType) {
        case "contact":
          return "Thank you — your message has been received. We'll be in touch within two working days.";
        case "volunteer":
          return "Thank you for applying — we'll follow up within a week.";
        case "newsletter":
          return "You're subscribed! Watch your inbox for updates.";
        case "donation":
          return "Thank you — your donation has been recorded. Check the instructions below to complete it.";
        default:
          return "Submitted successfully.";
      }
    }

    async function submitToApi(formType, fd, form) {
      switch (formType) {
        case "contact":
          return window.NGDH_API.submitContact({
            name: fd.name,
            email: fd.email,
            subject: fd.subject,
            message: fd.message,
          });
        case "volunteer":
          return window.NGDH_API.submitVolunteerApplication({
            fullName: fd.name,
            email: fd.email,
            phone: fd.phone,
            role: fd.role,
            skills: fd.skills,
            availability: fd.availability || undefined,
          });
        case "newsletter":
          return window.NGDH_API.subscribeNewsletter(fd.email);
        case "donation": {
          const amountKes = Math.max(1, Math.round(Number(fd.amount || 0)));
          const result = await window.NGDH_API.createDonation({
            donorEmail: fd.email,
            donorName: fd.name || undefined,
            amountCents: amountKes * 100,
            frequency: fd.frequency === "Monthly" ? "MONTHLY" : "ONE_TIME",
            provider: fd.provider || "MANUAL",
            isAnonymousPublic: fd.anonymous === "on",
            msisdn: fd.msisdn || undefined,
          });
          const instructions = result && result.clientInstructions && result.clientInstructions.message;
          if (instructions) {
            const note = form.querySelector("[data-donation-instructions]");
            if (note) {
              note.textContent = instructions;
              note.style.display = "block";
            }
          }
          return result;
        }
        default:
          throw new Error("Unknown form type: " + formType);
      }
    }

    /* ---------- Year stamp ---------- */
    document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

    /* ---------- Cookie consent ----------
       Essential cookies (theme preference, the auth session) always work —
       this banner only gates optional analytics. No analytics script is
       loaded on this site by default; this hook is here so one can be added
       later without silently skipping consent. */
    const banner = document.getElementById("cookie-banner");
    if (banner) {
      const stored = localStorage.getItem("ngdh-cookie-consent");
      if (!stored) {
        banner.classList.add("show");
      } else if (stored === "all") {
        window.NGDH_ANALYTICS_CONSENTED = true;
      }
      document.getElementById("cookie-accept")?.addEventListener("click", () => {
        localStorage.setItem("ngdh-cookie-consent", "all");
        window.NGDH_ANALYTICS_CONSENTED = true;
        banner.classList.remove("show");
      });
      document.getElementById("cookie-essential-only")?.addEventListener("click", () => {
        localStorage.setItem("ngdh-cookie-consent", "essential");
        banner.classList.remove("show");
      });
    }
    /* ---------- Site search ---------- */
    const searchToggle = document.getElementById("search-toggle");
    const searchOverlay = document.getElementById("search-overlay");
    const searchInput = document.getElementById("search-input");
    const searchResults = document.getElementById("search-results");
    if (searchToggle && searchOverlay) {
      const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      let debounceTimer;

      searchToggle.addEventListener("click", () => {
        searchOverlay.classList.add("show");
        searchInput.focus();
      });
      document.getElementById("search-close")?.addEventListener("click", () => searchOverlay.classList.remove("show"));
      searchOverlay.addEventListener("click", (e) => {
        if (e.target === searchOverlay) searchOverlay.classList.remove("show");
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") searchOverlay.classList.remove("show");
      });

      searchInput?.addEventListener("input", () => {
        clearTimeout(debounceTimer);
        const q = searchInput.value.trim();
        if (!q) {
          searchResults.innerHTML = "";
          return;
        }
        debounceTimer = setTimeout(async () => {
          try {
            const results = await window.NGDH_API.search(q);
            if (!results.length) {
              searchResults.innerHTML = '<p class="muted" style="text-align:center;">No results found.</p>';
              return;
            }
            searchResults.innerHTML = results
              .map(
                (r) =>
                  `<a class="search-result-item" href="${r.url}"><span class="type">${r.type === "course" ? "Course" : "Article"}</span><h4>${escapeHtml(r.title)}</h4><p>${escapeHtml(r.excerpt)}</p></a>`,
              )
              .join("");
          } catch {
            searchResults.innerHTML = '<p class="muted" style="text-align:center;">Search is unavailable right now.</p>';
          }
        }, 300);
      });
    }
  });
})();
