/** Make SVG marks work like buttons: click, Enter and Space. name(d) = text for screen readers. */
export function pressable(sel, fn, name) {
  sel.attr("tabindex", 0).attr("role", "button").attr("aria-label", name).style("cursor", "pointer").on("click", fn)
    .on("keydown", function (ev, d) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn.call(this, ev, d); } });
  return sel;
}
