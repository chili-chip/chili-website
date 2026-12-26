/** Calls back with the data-pose of the step in view, whenever that changes. */
export function followScroll(steps, onChange) {
  let current;
  const check = () => {
    const line = window.innerHeight * 0.65;
    const step = steps.findLast((element) => element.getBoundingClientRect().top < line) ?? steps[0];
    if (step !== current) {
      current = step;
      steps.forEach((element) => element.classList.toggle('is-current', element === step));
      onChange(step.dataset.step);
    }
  };
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  check();
}
