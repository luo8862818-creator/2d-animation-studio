(() => {
  "use strict";

  const ns = "http://www.w3.org/2000/svg";
  const nodes = new Map();
  const byId = (id) => {
    if (!nodes.has(id)) nodes.set(id, document.getElementById(id));
    return nodes.get(id);
  };
  const attr = (id, name, value) => byId(id).setAttribute(name, value);
  const transform = (id, value) => attr(id, "transform", value);
  const opacity = (id, value) => attr(id, "opacity", value);
  const element = (tag, attributes, parent) => {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  };

  const point = (x, y) => ({ x, y });
  const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
  const mix = (a, b, p) => a + (b - a) * p;
  const ease = (p) => {
    p = clamp(p);
    return p * p * (3 - 2 * p);
  };
  const between = (t, start, end) => ease((t - start) / (end - start));
  const blend = (a, b, p) => point(mix(a.x, b.x, p), mix(a.y, b.y, p));
  const radians = (angle) => angle * Math.PI / 180;
  const degrees = (angle) => angle * 180 / Math.PI;
  const rotate = (p, angle, x = 0, y = 0) => {
    const cos = Math.cos(radians(angle));
    const sin = Math.sin(radians(angle));
    return point(x + (p.x - x) * cos - (p.y - y) * sin,
      y + (p.x - x) * sin + (p.y - y) * cos);
  };
  const translate = (p) => "translate(" + p.x + " " + p.y + ")";
  const turn = (angle, x = 0, y = 0) => "rotate(" + angle + " " + x + " " + y + ")";
  const heading = (a, b) => degrees(Math.atan2(b.y - a.y, b.x - a.x));
  const polar = (p, length, angle) => rotate(point(p.x + length, p.y), angle, p.x, p.y);
  const track = (t, keys) => {
    const next = keys.findIndex(([at]) => at > t);
    if (next === -1) return keys.at(-1)[1];
    if (next === 0) return keys[0][1];
    const [start, a] = keys[next - 1];
    const [end, b] = keys[next];
    const p = between(t, start, end);
    return typeof a === "number" ? mix(a, b, p) : blend(a, b, p);
  };

  function limb(id, lengths, widths, colors, tip) {
    const holder = byId(id);
    const [upperLength, lowerLength] = lengths;
    const [upperWidth, lowerWidth] = widths;
    const [fill, outline, highlight] = colors;
    const feather = id.includes("wing");
    const upper = element("g", { id: id + "-upper" }, holder);
    const lower = element("g", { id: id + "-lower" }, holder);
    const width = (upperWidth + lowerWidth) / 2;
    const line = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
    const border = element("path", { ...line, stroke: outline, "stroke-width": width + 5 }, holder);
    const skin = element("path", { ...line, stroke: fill, "stroke-width": width }, holder);
    const sheen = element("path", {
      d: feather ? "M6 -3Q" + (lowerLength * .62) + " -6 " + (lowerLength + 5) + " -3"
        : "M10 " + (-lowerWidth * .24) + "Q" + (lowerLength * .6) + " " + (-lowerWidth * .4) + " " + (lowerLength - 11) + " " + (-lowerWidth * .22),
      ...line, stroke: highlight, "stroke-width": 2, opacity: feather ? .7 : .32
    }, holder);
    const end = element("g", { id: id + "-tip" }, holder);
    if (feather) {
      element("path", { d: "M-12 -6Q-1 -10 10 -5Q17 -1 8 2Q16 5 6 8Q0 12 -12 6Z",
        fill, stroke: outline, "stroke-width": 2.4, "stroke-linejoin": "round" }, end);
    } else {
      element("ellipse", { ...tip, fill, stroke: outline, "stroke-width": 3.5 }, end);
      const isFoot = "cx" in tip;
      const mark = isFoot ? "M" + (tip.cx + 3) + " -2q4 -1 8 0m-10 5q4 -1 8 0"
        : "M2 -4q3 -4 7 -3m-5 7q4 -2 7 -1";
      element("path", { ...line, d: mark, stroke: outline, opacity: .65, "stroke-width": 1.8 }, end);
      element("path", { ...line, d: isFoot ? "M-7 -3q4 -3 9 -4" : "M-9 2q-2 -4 0 -7",
        stroke: highlight, opacity: .68, "stroke-width": 2 }, end);
    }

    function draw(start, midpoint, endpoint, tipAngle) {
      upper.setAttribute("transform", translate(start) + turn(heading(start, midpoint)));
      lower.setAttribute("transform", translate(midpoint) + turn(heading(midpoint, endpoint)));
      const roundIn = blend(midpoint, start, .52);
      const roundOut = blend(midpoint, endpoint, .55);
      const pair = (p) => p.x + " " + p.y;
      const surface = "M" + pair(start) + "L" + pair(roundIn) +
        "Q" + pair(midpoint) + " " + pair(roundOut) + "L" + pair(endpoint);
      border.setAttribute("d", surface);
      skin.setAttribute("d", surface);
      sheen.setAttribute("transform", lower.getAttribute("transform"));
      end.setAttribute("transform", translate(endpoint) + turn(tipAngle));
      return endpoint;
    }
    return {
      reach(start, target, bend, tipAngle = 0) {
        const length = clamp(Math.hypot(target.x - start.x, target.y - start.y),
          Math.abs(upperLength - lowerLength) + .01, upperLength + lowerLength - .01);
        const axis = heading(start, target);
        const cosine = (upperLength ** 2 + length ** 2 - lowerLength ** 2) / (2 * upperLength * length);
        const elbow = polar(start, upperLength, axis + bend * degrees(Math.acos(cosine)));
        return draw(start, elbow, polar(start, length, axis), tipAngle);
      },
      pose(start, shoulder, elbow) {
        const midpoint = polar(start, upperLength, shoulder);
        return draw(start, midpoint, polar(midpoint, lowerLength, shoulder + elbow), shoulder + elbow);
      }
    };
  }

  // Each stride has one world-space planted foot. The other foot eases to its
  // next contact while tracing a lifted arc. Distance drives gait on seeks.
  function walk(distance, stride, direction) {
    if (distance <= 0) return { far: point(stride * direction * .5, 0), near: point(-stride * direction * .5, 0), bob: 0 };
    const step = Math.ceil(distance / stride) - 1;
    const phase = (distance - step * stride) / stride;
    const farSwings = step % 2 === 1;
    const planted = point((.5 - phase) * stride * direction, 0);
    const swing = point((mix(-.5, 1.5, ease(phase)) - phase) * stride * direction,
      -(Math.sin(Math.PI * phase) ** 2) * 20);
    return { far: farSwings ? swing : planted, near: farSwings ? planted : swing,
      bob: Math.sin(Math.PI * phase) ** 2 * 4 };
  }

  window.Rig = { byId, attr, transform, opacity, element, point, clamp, mix, ease,
    between, blend, rotate, translate, turn, track, limb, walk };
})();
