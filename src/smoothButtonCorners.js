const BUTTON_SELECTOR = [
  ".header-button", ".header-icon-button",
  ".primary-action", ".secondary-action", ".tertiary-action", ".danger-action",
  ".choice-action", ".source-tabs button", ".drop-card",
  ".theme-options span", ".setting-choice",
].join(", ");

const CORNER_SMOOTHING = 0.6;

// Figma's cubic Bézier transitions join a circular arc at each corner.
// https://www.figma.com/blog/desperately-seeking-squircles/
function smoothRectanglePath(width, height, radius) {
  const halfSide = Math.min(width, height) / 2;
  radius = Math.min(radius, halfSide);
  const extent = Math.min(radius * (1 + CORNER_SMOOTHING), halfSide);
  const smoothingAngle = (Math.PI / 4) * (extent / radius - 1);
  const arcOffset = radius * Math.SQRT2 * Math.sin(Math.PI / 4 - smoothingAngle);
  const tangent = radius * Math.tan(smoothingAngle / 2);
  const tangentX = tangent * Math.cos(smoothingAngle);
  const tangentY = tangent * Math.sin(smoothingAngle);
  const transitionX = extent - arcOffset - tangentY;
  const firstControlX = (2 / 3) * (transitionX - tangentX);

  // Rotate the top-right corner's local coordinates clockwise around the rectangle.
  const corners = [
    ([x, y]) => [width - extent + x, y],
    ([x, y]) => [width - y, height - extent + x],
    ([x, y]) => [extent - x, height - y],
    ([x, y]) => [y, extent - x],
  ];
  const commands = corners.map((rotate, index) => {
    const point = (x, y) => rotate([x, y]).map((value) => Number(value.toFixed(4))).join(" ");
    return [
      `${index === 0 ? "M" : "L"} ${point(0, 0)}`,
      `C ${point(firstControlX, 0)} ${point(transitionX - tangentX, 0)} ${point(transitionX, tangentY)}`,
      `A ${radius} ${radius} 0 0 1 ${point(extent - tangentY, extent - transitionX)}`,
      `C ${point(extent, extent - transitionX + tangentX)} ${point(extent, extent - firstControlX)} ${point(extent, extent)}`,
    ].join(" ");
  });

  return `${commands.join(" ")} Z`;
}

function maskImage(width, height, markup) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${markup}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function observeSmoothButtonCorners(root) {
  if (!window.ResizeObserver || !window.CSS?.supports("mask-image", "url(\"\")")) return;

  const resize = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const { inlineSize: width, blockSize: height } = borderBoxSize?.[0] ?? {};
      if (!width || !height) continue;

      const style = getComputedStyle(target);
      const radius = parseFloat(style.borderTopLeftRadius);
      if (!radius) continue;
      const border = parseFloat(style.borderTopWidth);
      const path = smoothRectanglePath(width, height, radius);
      target.style.setProperty("--corner-fill-mask", maskImage(width, height, `<path d="${path}"/>`));
      if (border) {
        const dash = style.borderTopStyle === "dashed" ? ` stroke-dasharray="${border * 3}"` : "";
        const stroke = `<path d="${path}" fill="none" stroke="black" stroke-width="${border * 2}"${dash}/>`;
        const clippedStroke = `<clipPath id="edge"><path d="${path}"/></clipPath><g clip-path="url(#edge)">${stroke}</g>`;
        target.style.setProperty("--corner-border-mask", maskImage(width, height, clippedStroke));
      }
      target.style.setProperty("--corner-border-inset", `${-border}px`);
      target.setAttribute("data-smooth-corners", "");
    }
  });
  const observed = new Set();
  const sync = () => {
    const buttons = new Set(root.querySelectorAll(BUTTON_SELECTOR));
    for (const button of observed) {
      if (!buttons.has(button)) {
        resize.unobserve(button);
        observed.delete(button);
      }
    }
    for (const button of buttons) {
      if (!observed.has(button)) {
        observed.add(button);
        resize.observe(button, { box: "border-box" });
      }
    }
  };

  const mutations = new MutationObserver(sync);
  mutations.observe(root, { childList: true, subtree: true });
  sync();

  return () => {
    mutations.disconnect();
    resize.disconnect();
    for (const button of observed) {
      button.removeAttribute("data-smooth-corners");
      button.style.removeProperty("--corner-fill-mask");
      button.style.removeProperty("--corner-border-mask");
      button.style.removeProperty("--corner-border-inset");
    }
  };
}
