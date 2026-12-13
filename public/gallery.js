(() => {
  const links = [...document.querySelectorAll("[data-gallery-link]")];
  const dialog = document.querySelector("#photo-viewer");
  if (!links.length || !dialog || typeof dialog.showModal !== "function") return;

  const photo = dialog.querySelector("img");
  const caption = dialog.querySelector("[data-photo-caption]");
  const position = dialog.querySelector("[data-photo-position]");
  let current = 0;
  let opener = null;

  function show(index) {
    current = (index + links.length) % links.length;
    const link = links[current];
    const figure = link.closest("figure");
    photo.alt = link.querySelector("img").alt;
    photo.src = link.href;
    caption.textContent = figure.querySelector("[data-caption]").textContent;
    position.textContent = `Photo ${current + 1} of ${links.length}`;
  }

  links.forEach((link, index) => link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    opener = link;
    show(index);
    dialog.showModal();
  }));

  dialog.querySelector("[data-photo-prev]").addEventListener("click", () => show(current - 1));
  dialog.querySelector("[data-photo-next]").addEventListener("click", () => show(current + 1));
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(current + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  dialog.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus();
  });
})();
