(() => {
  const controls = document.querySelector(".project-controls");
  if (!controls) return;
  const buttons = [...controls.querySelectorAll("button[data-filter]")];
  const cards = [...document.querySelectorAll(".project[data-category]")];
  const result = controls.querySelector(".project-result");
  if (!buttons.length || !cards.length || !result) return;

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const category = button.dataset.filter;
      let visible = 0;
      for (const card of cards) {
        card.hidden = category !== "all" && category !== card.dataset.category;
        if (!card.hidden) visible++;
      }
      for (const option of buttons) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      result.textContent = visible === 1 ? "1 project" : `${visible} projects`;
    });
  }
  result.textContent = `${cards.length} projects`;
  controls.hidden = false;
})();
