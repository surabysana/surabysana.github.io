(() => {
  const gallery = document.querySelector("#gallery");
  const links = gallery ? [...gallery.querySelectorAll("[data-gallery-link]")] : [];
  const dialog = document.querySelector("#photo-viewer");
  if (!links.length) return;

  const controls = gallery.querySelector(".photo-controls");
  const buttons = [...controls.querySelectorAll("[data-photo-filter]")];
  const result = controls.querySelector(".photo-results");
  const cards = links.map(link => link.closest("figure"));
  let visibleLinks = links;
  let current = 0;
  let opener = null;

  function setFilter(button) {
    const group = button.dataset.photoFilter;
    for (const card of cards) {
      card.hidden = group !== "all" && card.dataset.photoGroup !== group;
    }
    visibleLinks = links.filter((_, index) => !cards[index].hidden);
    for (const option of buttons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    result.textContent = visibleLinks.length === 1 ? "1 photo" : `${visibleLinks.length} photos`;
  }

  buttons.forEach(button => button.addEventListener("click", () => setFilter(button)));
  controls.hidden = false;

  if (!dialog || typeof dialog.showModal !== "function") return;

  const photo = dialog.querySelector("img");
  const caption = dialog.querySelector("[data-photo-caption]");
  const position = dialog.querySelector("[data-photo-position]");
  const prev = dialog.querySelector("[data-photo-prev]");
  const next = dialog.querySelector("[data-photo-next]");

  function show(index) {
    const total = visibleLinks.length;
    if (!total) return;
    current = (index + total) % total;
    const link = visibleLinks[current];
    const figure = link.closest("figure");
    photo.alt = link.querySelector("img").alt;
    photo.src = link.href;
    const source = figure.querySelector(".photo-source")?.textContent.trim();
    caption.textContent = figure.querySelector("[data-caption]").textContent + (source ? ` · ${source}` : "");
    position.textContent = `Photo ${current + 1} of ${total}`;
    prev.disabled = next.disabled = total === 1;
  }

  links.forEach(link => link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const index = visibleLinks.indexOf(link);
    if (index < 0) return;
    event.preventDefault();
    opener = link;
    show(index);
    dialog.showModal();
  }));

  prev.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  dialog.addEventListener("keydown", event => {
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && visibleLinks.length > 1) {
      event.preventDefault();
      show(current + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  dialog.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus();
  });
})();
