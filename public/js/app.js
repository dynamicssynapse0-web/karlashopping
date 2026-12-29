/* Interactions légères du storefront */
(function () {
  "use strict";

  /* Menu mobile */
  const header = document.querySelector(".site-header");
  const navToggle = document.querySelector(".nav-toggle");

  if (header && navToggle) {
    navToggle.addEventListener("click", function () {
      const isOpen = header.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
      navToggle.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
    });
  }

  /* Fermer le menu compte au clic extérieur / Échap */
  document.addEventListener("click", function (event) {
    document.querySelectorAll("details.account-menu[open]").forEach(function (details) {
      if (!details.contains(event.target)) details.removeAttribute("open");
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    document.querySelectorAll("details.account-menu[open]").forEach(function (details) {
      details.removeAttribute("open");
    });
    if (header) header.classList.remove("is-open");
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "Ouvrir le menu");
    }
  });

  /* Messages flash */
  document.querySelectorAll("[data-dismiss]").forEach(function (button) {
    button.addEventListener("click", function () {
      const target = document.getElementById(button.getAttribute("data-dismiss"));
      if (target) target.remove();
    });
  });

  const flash = document.getElementById("flash");
  if (flash) {
    window.setTimeout(function () {
      flash.style.opacity = "0";
      flash.style.transform = "translateY(-6px)";
      flash.style.transition = "opacity .3s ease, transform .3s ease";
      window.setTimeout(function () {
        flash.remove();
      }, 320);
    }, 6000);
  }

  /* Sélecteur de quantité */
  document.querySelectorAll("[data-qty]").forEach(function (wrapper) {
    const input = wrapper.querySelector('input[name="quantity"]');
    if (!input) return;

    function step(delta) {
      const min = Number(input.min) || 1;
      const max = Number(input.max) || 99;
      const current = Number(input.value) || min;
      input.value = String(Math.min(max, Math.max(min, current + delta)));
    }

    const minus = wrapper.querySelector("[data-qty-minus]");
    const plus = wrapper.querySelector("[data-qty-plus]");
    if (minus) minus.addEventListener("click", function () { step(-1); });
    if (plus) plus.addEventListener("click", function () { step(1); });
  });

  /* Soumission automatique des selects (tri, statut) */
  document.querySelectorAll("[data-auto-submit]").forEach(function (field) {
    field.addEventListener("change", function () {
      if (field.form) field.form.requestSubmit();
    });
  });

  /* Confirmation avant suppression */
  document.querySelectorAll("form[data-confirm]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      if (!window.confirm(form.getAttribute("data-confirm"))) event.preventDefault();
    });
  });

  /* Aperçu de l'image dans le formulaire produit */
  const imageInput = document.querySelector("[data-image-input]");
  const imagePreview = document.querySelector("[data-image-preview]");
  if (imageInput && imagePreview) {
    imageInput.addEventListener("input", function () {
      const value = imageInput.value.trim();
      imagePreview.src = value || "/img/placeholder.svg";
    });
  }

  /* ===== Prévisualisation upload + retrait avant upload ===== */
  const mainImageUrlField = document.querySelector("[data-image-input]");

  /* Image PRINCIPALE : prévisu fichier + retirer pour remplacer */
  const imageFile = document.querySelector("[data-image-file]");
  const mainFilePreview = document.querySelector("[data-main-file-preview]");
  if (imageFile) {
    imageFile.addEventListener("change", function () {
      const file = imageFile.files && imageFile.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (e) {
        if (imagePreview) imagePreview.src = e.target.result;
        if (mainFilePreview) {
          mainFilePreview.innerHTML =
            '<div class="preview-chip"><img alt=""><button type="button" class="preview-chip__remove" aria-label="Retirer l’image principale">✕</button></div>';
          mainFilePreview.querySelector("img").src = e.target.result;
          mainFilePreview.querySelector(".preview-chip__remove").addEventListener("click", function () {
            imageFile.value = "";
            mainFilePreview.innerHTML = "";
            // restaurer l'aperçu : URL saisie ou image existante
            const fallback = (mainImageUrlField && mainImageUrlField.value.trim()) ||
              imagePreview.getAttribute("data-original-src") || "/img/placeholder.svg";
            if (imagePreview) imagePreview.src = fallback;
          });
        }
      };
      reader.readAsDataURL(file);
    });
  }

  /* Images SECONDAIRES : liste multi + retrait avant upload (DataTransfer) */
  const imageFiles = document.querySelector("[data-image-files]");
  const secondaryPreview = document.querySelector("[data-secondary-preview]");
  if (imageFiles && secondaryPreview) {
    let selected = []; // File[] géré côté client

    function syncInput() {
      const dt = new DataTransfer();
      selected.forEach(function (f) { dt.items.add(f); });
      imageFiles.files = dt.files;
    }

    function renderSecondary() {
      secondaryPreview.innerHTML = "";
      selected.forEach(function (file, index) {
        const reader = new FileReader();
        reader.onload = function (e) {
          const chip = document.createElement("div");
          chip.className = "preview-chip";
          const img = document.createElement("img");
          img.src = e.target.result;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "preview-chip__remove";
          btn.setAttribute("aria-label", "Retirer cette image secondaire");
          btn.textContent = "✕";
          btn.addEventListener("click", function () {
            selected.splice(index, 1);
            syncInput();
            renderSecondary();
          });
          chip.appendChild(img);
          chip.appendChild(btn);
          secondaryPreview.appendChild(chip);
        };
        reader.readAsDataURL(file);
      });
    }

    imageFiles.addEventListener("change", function () {
      Array.prototype.forEach.call(imageFiles.files || [], function (file) {
        if (file.type.startsWith("image/")) selected.push(file);
      });
      syncInput();
      renderSecondary();
    });
  }

  /* Retrait des images secondaires DÉJÀ enregistrées */
  document.querySelectorAll("[data-remove-saved-secondary]").forEach(function (button) {
    button.addEventListener("click", function () {
      const chip = button.closest("[data-saved-secondary]");
      if (!chip) return;
      // masquer + marquer pour suppression côté serveur
      chip.hidden = true;
      const url = button.getAttribute("data-url") || "";
      const removed = document.querySelector("[data-removed-secondary]");
      if (removed && url) {
        const list = (removed.value ? removed.value.split("\\n") : []);
        list.push(url);
        removed.value = list.join("\\n");
      }
    });
  });

  /* Voir / masquer le mot de passe */
  document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
    button.addEventListener("click", function () {
      const wrapper = button.closest(".password-wrap");
      const input = wrapper ? wrapper.querySelector("[data-password-input]") : null;
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      button.textContent = show ? "🙈 Masquer" : "👁️ Voir";
    });
  });

  /* Confirmation du mot de passe (inscription) */
  const confirmPassword = document.querySelector("[data-confirm-password]");
  if (confirmPassword) {
    const password = confirmPassword.form ? confirmPassword.form.querySelector('input[name="password"]') : null;
    const check = function () {
      if (password && confirmPassword.value && confirmPassword.value !== password.value) {
        confirmPassword.setCustomValidity("Les mots de passe ne correspondent pas.");
      } else {
        confirmPassword.setCustomValidity("");
      }
    };
    confirmPassword.addEventListener("input", check);
    if (password) password.addEventListener("input", check);
  }

  /* Newsletter (interface de démonstration) */
  const newsletter = document.querySelector("[data-newsletter]");
  const newsletterMessage = document.querySelector("[data-newsletter-message]");
  if (newsletter && newsletterMessage) {
    newsletter.addEventListener("submit", function (event) {
      event.preventDefault();
      const email = String(new FormData(newsletter).get("email") || "");
      if (!email.includes("@") || email.length < 5) {
        newsletterMessage.textContent = "Merci d’indiquer une adresse email valide.";
        return;
      }
      newsletterMessage.textContent =
        "Merci ! L’envoi de la lettre sera activé lors du branchement de Supabase.";
      newsletter.reset();
    });
  }
})();
