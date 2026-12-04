// Desktop fork (hitbox editor mode): a costume's hitbox shapes as the editor edits them, and as the engine keeps
// them (section 373: `{type:'box',x,y,w,h}`, `{type:'circle',x,y,r}`, `{type:'polygon',points:[x,y,...]}`, stage
// units at 100 % size around the rotation centre, y up). The engine reads every polygon as convex, so a concave
// polygon is saved as convex pieces that share a `group` number; the first piece also keeps the whole `outline`, which
// lets the editor show and edit it as one polygon again. The engine ignores both fields.

// Section 380: the engine keeps circles and pills exact; the editor draws their ends with this many sides per turn
const OUTLINE_SIDES = 32;

const round = value => Math.round(value * 100) / 100;

/** Twice the signed area of a flat polygon: positive when counter-clockwise (y up). */
const signedArea = points => {
    let area = 0;
    const n = points.length / 2;
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        area += (points[i * 2] * points[(j * 2) + 1]) - (points[j * 2] * points[(i * 2) + 1]);
    }
    return area;
};

const cross = (ax, ay, bx, by, cx, cy) => ((bx - ax) * (cy - ay)) - ((by - ay) * (cx - ax));

/** The points counter-clockwise, without repeated neighbours. */
const cleanPolygon = points => {
    const out = [];
    const n = points.length / 2;
    for (let i = 0; i < n; i++) {
        const x = points[i * 2];
        const y = points[(i * 2) + 1];
        const px = out.length ? out[out.length - 2] : NaN;
        const py = out.length ? out[out.length - 1] : NaN;
        if (x !== px || y !== py) out.push(x, y);
    }
    if (out.length >= 4 && out[0] === out[out.length - 2] && out[1] === out[out.length - 1]) out.length -= 2;
    if (signedArea(out) < 0) {
        const reversed = [];
        for (let i = out.length - 2; i >= 0; i -= 2) reversed.push(out[i], out[i + 1]);
        return reversed;
    }
    return out;
};

/** True when a counter-clockwise polygon (flat, or as point indices into flat) turns left at every corner. */
const isConvexLoop = (flat, indices) => {
    const n = indices.length;
    for (let i = 0; i < n; i++) {
        const a = indices[i];
        const b = indices[(i + 1) % n];
        const c = indices[(i + 2) % n];
        if (cross(flat[a * 2], flat[(a * 2) + 1], flat[b * 2], flat[(b * 2) + 1],
            flat[c * 2], flat[(c * 2) + 1]) < -1e-9) return false;
    }
    return true;
};

const isConvex = points => {
    const clean = cleanPolygon(points);
    const indices = [];
    for (let i = 0; i < clean.length / 2; i++) indices.push(i);
    return isConvexLoop(clean, indices);
};

const insideTriangle = (px, py, ax, ay, bx, by, cx, cy) =>
    cross(ax, ay, bx, by, px, py) >= 0 && cross(bx, by, cx, cy, px, py) >= 0 && cross(cx, cy, ax, ay, px, py) >= 0;

/**
 * Convex pieces of a simple polygon: triangles by ear clipping, then neighbours joined while the result stays convex
 * (Hertel-Mehlhorn). A polygon that crosses itself has no ears to clip: null, the caller keeps its outline instead.
 * @param {Array<number>} clean - counter-clockwise flat points
 * @return {?Array<Array<number>>} pieces as flat point lists
 */
const convexPieces = clean => {
    const n = clean.length / 2;
    const left = [];
    for (let i = 0; i < n; i++) left.push(i);
    const triangles = [];
    let guard = n * n;
    while (left.length > 3 && guard-- > 0) {
        let clipped = false;
        for (let i = 0; i < left.length; i++) {
            const a = left[(i + left.length - 1) % left.length];
            const b = left[i];
            const c = left[(i + 1) % left.length];
            const ax = clean[a * 2]; const ay = clean[(a * 2) + 1];
            const bx = clean[b * 2]; const by = clean[(b * 2) + 1];
            const cx = clean[c * 2]; const cy = clean[(c * 2) + 1];
            if (cross(ax, ay, bx, by, cx, cy) <= 1e-9) continue; // a dent or a straight corner: not an ear
            let blocked = false;
            for (const p of left) {
                if (p === a || p === b || p === c) continue;
                if (insideTriangle(clean[p * 2], clean[(p * 2) + 1], ax, ay, bx, by, cx, cy)) {
                    blocked = true;
                    break;
                }
            }
            if (blocked) continue;
            triangles.push([a, b, c]);
            left.splice(i, 1);
            clipped = true;
            break;
        }
        if (!clipped) return null;
    }
    if (left.length === 3) triangles.push(left.slice());
    // Join two pieces along a shared edge whenever the joined piece is still convex.
    const pieces = triangles;
    let joined = true;
    while (joined) {
        joined = false;
        for (let i = 0; i < pieces.length && !joined; i++) {
            for (let j = i + 1; j < pieces.length && !joined; j++) {
                const p = pieces[i];
                const q = pieces[j];
                for (let e = 0; e < p.length && !joined; e++) {
                    const u = p[e];
                    const v = p[(e + 1) % p.length];
                    const f = q.findIndex((w, k) => w === v && q[(k + 1) % q.length] === u);
                    if (f < 0) continue;
                    // p ... u v ... joined with q's points from after u around to before v
                    const merged = [];
                    for (let k = 0; k < p.length; k++) {
                        merged.push(p[(e + 1 + k) % p.length]);
                    }
                    // merged starts with v and ends with u; add q's points between u and v
                    for (let k = 2; k < q.length; k++) merged.push(q[(f + k) % q.length]);
                    if (isConvexLoop(clean, merged)) {
                        pieces[i] = merged;
                        pieces.splice(j, 1);
                        joined = true;
                    }
                }
            }
        }
    }
    return pieces.map(piece => {
        const flat = [];
        for (const index of piece) flat.push(clean[index * 2], clean[(index * 2) + 1]);
        return flat;
    });
};

/**
 * Shapes as the engine keeps them -> shapes as the editor edits them (a concave polygon's pieces become one polygon).
 * @param {?Array<object>} shapes - the costume's `hitboxes`, or nothing for the automatic outline
 * @return {?Array<object>} null for the automatic outline
 */
const fromEngine = shapes => {
    if (!Array.isArray(shapes) || autoTolerance(shapes) !== null) return null;
    const out = [];
    const groups = new Set();
    for (const shape of shapes) {
        if (!shape || typeof shape !== 'object') continue;
        if (shape.type === 'polygon' && typeof shape.group !== 'undefined') {
            if (groups.has(shape.group)) continue;
            groups.add(shape.group);
            const owner = shapes.find(s => s && s.group === shape.group && Array.isArray(s.outline));
            if (owner) {
                out.push({type: 'polygon', points: owner.outline.slice()});
                continue;
            }
        }
        if (shape.type === 'box' || shape.type === 'circle' || shape.type === 'pill') {
            out.push(Object.assign({}, shape));
        } else if (shape.type === 'polygon' && Array.isArray(shape.points)) {
            out.push({type: 'polygon', points: shape.points.slice()});
        }
    }
    return out;
};

/**
 * Shapes as the editor edits them -> shapes as the engine keeps them.
 * @param {?Array<object>} shapes - null for the automatic outline
 * @return {?Array<object>} null for the automatic outline
 */
const toEngine = shapes => {
    if (!Array.isArray(shapes)) return null;
    const out = [];
    let group = 0;
    for (const shape of shapes) {
        if (shape.type === 'box') {
            out.push({type: 'box', x: round(shape.x), y: round(shape.y), w: round(shape.w), h: round(shape.h)});
        } else if (shape.type === 'circle') {
            out.push({type: 'circle', x: round(shape.x), y: round(shape.y), r: round(shape.r)});
        } else if (shape.type === 'pill') {
            out.push({type: 'pill', x1: round(shape.x1), y1: round(shape.y1), x2: round(shape.x2), y2: round(shape.y2),
                r: round(shape.r)});
        } else if (shape.type === 'polygon') {
            const points = shape.points.map(round);
            const clean = cleanPolygon(points);
            const indices = [];
            for (let i = 0; i < clean.length / 2; i++) indices.push(i);
            const pieces = clean.length >= 6 && !isConvexLoop(clean, indices) ? convexPieces(clean) : null;
            if (!pieces || pieces.length < 2) {
                out.push({type: 'polygon', points});
                continue;
            }
            group++;
            pieces.forEach((piece, i) => {
                const saved = {type: 'polygon', points: piece, group};
                if (i === 0) saved.outline = points;
                out.push(saved);
            });
        }
    }
    return out;
};

/** A shape's outline as flat points (a circle as the engine's polygon). */
const shapeOutline = shape => {
    if (shape.type === 'box') {
        const w = Math.abs(shape.w) / 2;
        const h = Math.abs(shape.h) / 2;
        return [shape.x - w, shape.y - h, shape.x + w, shape.y - h, shape.x + w, shape.y + h, shape.x - w, shape.y + h];
    }
    if (shape.type === 'circle') {
        const r = Math.abs(shape.r);
        const out = [];
        for (let i = 0; i < OUTLINE_SIDES; i++) {
            const angle = i * 2 * Math.PI / OUTLINE_SIDES;
            out.push(shape.x + (r * Math.cos(angle)), shape.y + (r * Math.sin(angle)));
        }
        return out;
    }
    if (shape.type === 'pill') {
        // two half circles joined by straight sides
        const r = Math.abs(shape.r);
        const start = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1) - (Math.PI / 2);
        const out = [];
        const half = OUTLINE_SIDES / 2;
        for (let end = 0; end < 2; end++) {
            const x = end ? shape.x1 : shape.x2;
            const y = end ? shape.y1 : shape.y2;
            for (let i = 0; i <= half; i++) {
                const angle = start + (end * Math.PI) + (i * Math.PI / half);
                out.push(x + (r * Math.cos(angle)), y + (r * Math.sin(angle)));
            }
        }
        return out;
    }
    return shape.points;
};

/** Even-odd test of a point against flat points. */
const pointInOutline = (points, x, y) => {
    let inside = false;
    const n = points.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = points[i * 2]; const yi = points[(i * 2) + 1];
        const xj = points[j * 2]; const yj = points[(j * 2) + 1];
        if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi) / (yj - yi)) + xi)) inside = !inside;
    }
    return inside;
};

/**
 * Section 381: the tolerance of the automatic hitbox the costume's hitboxes ask for ([{type: 'auto', tolerance}]).
 * @param {?Array<object>} shapes - the costume's hitboxes
 * @param {number} [fallback] - the tolerance of the automatic hitbox without one of its own
 * @return {?number} the tolerance; null when the costume has shapes of its own
 */
const autoTolerance = (shapes, fallback = null) => {
    if (!Array.isArray(shapes)) return fallback;
    if (shapes.length !== 1 || !shapes[0] || shapes[0].type !== 'auto') return null;
    const tolerance = Number(shapes[0].tolerance);
    return tolerance > 0 && isFinite(tolerance) ? tolerance : fallback;
};

export {
    autoTolerance,
    convexPieces,
    cleanPolygon,
    fromEngine,
    isConvex,
    pointInOutline,
    shapeOutline,
    toEngine
};
