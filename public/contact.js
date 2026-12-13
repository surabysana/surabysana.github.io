(() => {
  const mount = document.querySelector("[data-contact-form]");
  const input = window.suraContactForm;
  if (!mount || typeof input !== "string" || !input) return;
  try {
    const url = new URL(input);
    if (url.origin !== "https://docs.google.com" ||
        !/^\/forms\/d\/e\/[a-zA-Z0-9_-]+\/viewform\/?$/.test(url.pathname) ||
        url.username || url.password) return;
    url.search = "?embedded=true";
    url.hash = "";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary";
    button.textContent = "Open contact form";
    button.addEventListener("click", () => {
      const frame = document.createElement("iframe");
      frame.src = url.toString();
      frame.title = "Contact Sana";
      frame.referrerPolicy = "no-referrer";
      button.replaceWith(frame);
    }, { once: true });
    mount.append(button);
    mount.hidden = false;
  } catch (_) { /* The public email link remains available. */ }
})();
