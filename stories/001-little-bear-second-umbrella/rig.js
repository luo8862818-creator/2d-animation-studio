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
    const skin = [];
    const bone = (name, length, width) => {
      const group = element("g", { id: id + "-" + name }, holder);
      const trace = "M0 0H" + length;
      const outlineWidth = width + 3;
      element("path", { d: trace, stroke: outline, "stroke-width": outlineWidth,
        "stroke-linecap": "round" }, group);
      skin.push(element("path", { d: trace, stroke: fill, "stroke-width": width - .5,
        "stroke-linecap": "round" }, holder));
      return group;
    };
    const upper = bone("upper", upperLength, upperWidth);
    const lower = bone("lower", lowerLength, lowerWidth);
    for (const node of skin) holder.append(node);
    const sheen = element("path", {
      d: feather ? "M3 -3Q" + (lowerLength * .7) + " -7 " + (lowerLength - 4) + " -3M4 2H" + (lowerLength - 8)
        : "M6 " + (-lowerWidth * .24) + "H" + (lowerLength - 5),
      fill: "none", stroke: highlight, "stroke-width": 2, opacity: .55, "stroke-linecap": "round"
    }, holder);
    const end = element("g", { id: id + "-tip" }, holder);
    if (feather) {
      element("path", { d: "M-10 -6Q0 -9 14 -4Q10 4 4 5L-10 7Z",
        fill, stroke: outline, "stroke-width": 2.4, "stroke-linejoin": "round" }, end);
    } else {
      element("ellipse", { ...tip, fill: highlight, stroke: outline, "stroke-width": 3 }, end);
    }

    function draw(start, midpoint, endpoint, tipAngle) {
      upper.setAttribute("transform", translate(start) + turn(heading(start, midpoint)));
      lower.setAttribute("transform", translate(midpoint) + turn(heading(midpoint, endpoint)));
      skin[0].setAttribute("transform", upper.getAttribute("transform"));
      skin[1].setAttribute("transform", lower.getAttribute("transform"));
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
