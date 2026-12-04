// Desktop fork (hitbox editor mode): the costume's hitboxes drawn over the faded costume, and every mouse action of
// the hitbox mode (add a box, a circle, a pill or a polygon, select, move, drag a corner). Lines are whole screen pixels at
// any display scale and zoom: `--pm-hairline` wide, their points snapped to the screen's pixel grid.
import paper from '@turbowarp/paper';
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';
import bindAll from 'lodash.bindall';

import {CENTER} from '../../helper/view';
import {pointInOutline, shapeOutline} from '../../helper/hitbox-shapes';
import HitboxSession from '../../helper/hitbox-session';
import styles from './hitbox-mode.css';

const HANDLE = 7; // CSS px, made a whole number of screen pixels
const GRAB = 6; // CSS px around a handle that still grabs it
const MIN_DRAG = 3; // CSS px: less is a click
const DEFAULT_SIZE = 40; // stage units of a shape added by a click
const MIN_SIZE = 1; // stage units: a box or circle never loses its area (the engine would drop it)

// A pill's unit direction across its middle (straight up when both ends are one point)
const pillNormal = shape => {
    const dx = shape.x2 - shape.x1;
    const dy = shape.y2 - shape.y1;
    const length = Math.sqrt((dx * dx) + (dy * dy));
    return length === 0 ? [0, 1] : [-dy / length, dx / length];
};

class HitboxOverlay extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handlePointerDown',
            'handlePointerMove',
            'handlePointerUp',
            'handleDoubleClick',
            'handleKeyDown',
            'handleResize',
            'setRoot'
        ]);
        this.drag = null;
        this.hover = null;
        this.root = null;
    }
    componentDidMount () {
        window.addEventListener('keydown', this.handleKeyDown, true);
        window.addEventListener('resize', this.handleResize);
    }
    componentWillUnmount () {
        window.removeEventListener('keydown', this.handleKeyDown, true);
        window.removeEventListener('resize', this.handleResize);
        this.endDrag();
    }
    setRoot (element) {
        this.root = element;
        if (element) this.forceUpdate(); // the canvas offset is known now
    }
    handleResize () {
        this.forceUpdate();
    }
    // Hitbox units (stage units at 100 %, y up, around the rotation centre) <-> CSS px over the canvas
    toView (x, y) {
        // the view's own matrix: always current (the redux copy only tells when to draw again)
        const p = paper.view.projectToView(new paper.Point(CENTER.x + (2 * x), CENTER.y - (2 * y)));
        return [p.x + this.offsetX, p.y + this.offsetY];
    }
    fromView (vx, vy) {
        const p = paper.view.viewToProject(new paper.Point(vx - this.offsetX, vy - this.offsetY));
        return [(p.x - CENTER.x) / 2, (CENTER.y - p.y) / 2];
    }
    eventPoint (event) {
        const rect = this.root.getBoundingClientRect();
        return [event.clientX - rect.left, event.clientY - rect.top];
    }
    measure () {
        this.offsetX = 0;
        this.offsetY = 0;
        this.originX = 0;
        this.originY = 0;
        if (!this.root) return;
        const own = this.root.getBoundingClientRect();
        this.originX = own.left; // the overlay's place on the page: lines snap to the page's pixel grid
        this.originY = own.top;
        const canvas = paper.view && paper.view.element;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        this.offsetX = rect.left - own.left;
        this.offsetY = rect.top - own.top;
    }
    // Handles of a shape in hitbox units: [x, y, what]
    handles (shape) {
        if (shape.type === 'box') {
            const w = Math.abs(shape.w) / 2;
            const h = Math.abs(shape.h) / 2;
            return [[shape.x - w, shape.y - h, 0], [shape.x + w, shape.y - h, 1],
                [shape.x + w, shape.y + h, 2], [shape.x - w, shape.y + h, 3]];
        }
        if (shape.type === 'circle') {
            const r = Math.abs(shape.r);
            return [[shape.x + r, shape.y, 0], [shape.x, shape.y + r, 1],
                [shape.x - r, shape.y, 2], [shape.x, shape.y - r, 3]];
        }
        if (shape.type === 'pill') {
            // both ends, and the radius beside the middle
            const [nx, ny] = pillNormal(shape);
            const r = Math.abs(shape.r);
            return [[shape.x1, shape.y1, 0], [shape.x2, shape.y2, 1],
                [((shape.x1 + shape.x2) / 2) + (nx * r), ((shape.y1 + shape.y2) / 2) + (ny * r), 2]];
        }
        const out = [];
        for (let i = 0; i < shape.points.length; i += 2) out.push([shape.points[i], shape.points[i + 1], i / 2]);
        return out;
    }
    findHandle (vx, vy) {
        const session = this.props.session;
        if (!session.shapes || session.selected < 0) return null;
        const shape = session.shapes[session.selected];
        if (!shape) return null;
        const reach = (HANDLE / 2) + GRAB;
        for (const [x, y, which] of this.handles(shape)) {
            const [hx, hy] = this.toView(x, y);
            if (Math.abs(hx - vx) <= reach && Math.abs(hy - vy) <= reach) return which;
        }
        return null;
    }
    findShape (x, y) {
        const shapes = this.props.session.shapes;
        if (!shapes) return -1;
        for (let i = shapes.length - 1; i >= 0; i--) {
            if (pointInOutline(shapeOutline(shapes[i]), x, y)) return i;
        }
        return -1;
    }
    handlePointerDown (event) {
        if (event.button !== 0 || !this.root) return;
        event.preventDefault();
        event.stopPropagation();
        const session = this.props.session;
        const [vx, vy] = this.eventPoint(event);
        const [x, y] = this.fromView(vx, vy);
        const tool = session.tool;
        if (tool === 'polygon') {
            const draft = session.draft || [];
            if (draft.length >= 6) {
                const [fx, fy] = this.toView(draft[0], draft[1]);
                if (Math.abs(fx - vx) <= (HANDLE / 2) + GRAB && Math.abs(fy - vy) <= (HANDLE / 2) + GRAB) {
                    this.finishPolygon();
                    return;
                }
            }
            session.draft = draft.concat([x, y]);
            this.hover = [x, y];
            session.changed();
            return;
        }
        if (tool === 'box' || tool === 'circle' || tool === 'pill') {
            this.startDrag({kind: 'create', tool, startView: [vx, vy], start: [x, y]});
            return;
        }
        // select tool: a handle of the chosen shape, else a shape, else the automatic outline
        const handle = this.findHandle(vx, vy);
        if (handle !== null) {
            this.startDrag({kind: 'handle', handle, index: session.selected, startView: [vx, vy], start: [x, y],
                original: JSON.parse(JSON.stringify(session.shapes[session.selected]))});
            return;
        }
        const index = this.findShape(x, y);
        if (index >= 0) {
            session.select(index);
            this.startDrag({kind: 'move', index, startView: [vx, vy], start: [x, y],
                original: JSON.parse(JSON.stringify(session.shapes[index]))});
            return;
        }
        const part = session.shapes === null ?
            session.auto.findIndex(shape => pointInOutline(shapeOutline(shape), x, y)) : -1;
        if (part >= 0) {
            // The automatic hitbox's shapes become shapes of their own, to edit (the clicked one chosen)
            session.apply(JSON.parse(JSON.stringify(session.auto)), part);
            return;
        }
        session.select(-1);
    }
    startDrag (drag) {
        this.drag = drag;
        this.drag.moved = false;
        window.addEventListener('pointermove', this.handlePointerMove);
        window.addEventListener('pointerup', this.handlePointerUp);
        window.addEventListener('pointercancel', this.handlePointerUp);
    }
    endDrag () {
        window.removeEventListener('pointermove', this.handlePointerMove);
        window.removeEventListener('pointerup', this.handlePointerUp);
        window.removeEventListener('pointercancel', this.handlePointerUp);
        this.drag = null;
    }
    dragShape (x, y) {
        const drag = this.drag;
        const dx = x - drag.start[0];
        const dy = y - drag.start[1];
        if (drag.kind === 'create') {
            if (drag.tool === 'box') {
                return {type: 'box', x: (drag.start[0] + x) / 2, y: (drag.start[1] + y) / 2,
                    w: Math.max(MIN_SIZE, Math.abs(dx)), h: Math.max(MIN_SIZE, Math.abs(dy))};
            }
            if (drag.tool === 'pill') {
                return {type: 'pill', x1: drag.start[0], y1: drag.start[1], x2: x, y2: y, r: DEFAULT_SIZE / 4};
            }
            return {type: 'circle', x: drag.start[0], y: drag.start[1],
                r: Math.max(MIN_SIZE, Math.sqrt((dx * dx) + (dy * dy)))};
        }
        const shape = JSON.parse(JSON.stringify(drag.original));
        if (drag.kind === 'move') {
            if (shape.type === 'polygon') {
                for (let i = 0; i < shape.points.length; i += 2) {
                    shape.points[i] += dx;
                    shape.points[i + 1] += dy;
                }
            } else if (shape.type === 'pill') {
                shape.x1 += dx;
                shape.y1 += dy;
                shape.x2 += dx;
                shape.y2 += dy;
            } else {
                shape.x += dx;
                shape.y += dy;
            }
            return shape;
        }
        // a handle
        if (shape.type === 'box') {
            const corners = this.handles(drag.original);
            const opposite = corners[(drag.handle + 2) % 4];
            return {type: 'box', x: (opposite[0] + x) / 2, y: (opposite[1] + y) / 2,
                w: Math.max(MIN_SIZE, Math.abs(x - opposite[0])), h: Math.max(MIN_SIZE, Math.abs(y - opposite[1]))};
        }
        if (shape.type === 'circle') {
            const rx = x - shape.x;
            const ry = y - shape.y;
            shape.r = Math.max(MIN_SIZE, Math.sqrt((rx * rx) + (ry * ry)));
            return shape;
        }
        if (shape.type === 'pill') {
            if (drag.handle === 0) {
                shape.x1 = x;
                shape.y1 = y;
            } else if (drag.handle === 1) {
                shape.x2 = x;
                shape.y2 = y;
            } else {
                const [nx, ny] = pillNormal(shape);
                const mx = (shape.x1 + shape.x2) / 2;
                const my = (shape.y1 + shape.y2) / 2;
                shape.r = Math.max(MIN_SIZE / 2, Math.abs(((x - mx) * nx) + ((y - my) * ny)));
            }
            return shape;
        }
        shape.points[drag.handle * 2] = x;
        shape.points[(drag.handle * 2) + 1] = y;
        return shape;
    }
    handlePointerMove (event) {
        const drag = this.drag;
        if (!drag || !this.root) return;
        const [vx, vy] = this.eventPoint(event);
        if (!drag.moved && Math.abs(vx - drag.startView[0]) < MIN_DRAG && Math.abs(vy - drag.startView[1]) < MIN_DRAG) {
            return;
        }
        const session = this.props.session;
        const [x, y] = this.fromView(vx, vy);
        const shape = this.dragShape(x, y);
        const base = drag.moved ? drag.base : (session.shapes || []);
        if (!drag.moved) {
            drag.moved = true;
            drag.base = base;
            session.remember();
        }
        const shapes = base.slice();
        if (drag.kind === 'create') {
            shapes.push(shape);
            session.selected = shapes.length - 1;
        } else {
            shapes[drag.index] = shape;
        }
        session.preview(shapes);
    }
    handlePointerUp () {
        const drag = this.drag;
        if (!drag) return;
        this.endDrag();
        const session = this.props.session;
        if (drag.moved) {
            session.commit();
        } else if (drag.kind === 'create') {
            // A click adds a shape of the default size around the click
            const [x, y] = drag.start;
            const half = DEFAULT_SIZE / 2;
            const shape = drag.tool === 'box' ? {type: 'box', x, y, w: DEFAULT_SIZE, h: DEFAULT_SIZE} :
                drag.tool === 'pill' ? {type: 'pill', x1: x - half, y1: y, x2: x + half, y2: y, r: DEFAULT_SIZE / 4} :
                    {type: 'circle', x, y, r: half};
            const shapes = (session.shapes || []).concat([shape]);
            session.apply(shapes, shapes.length - 1);
        }
        if (drag.kind === 'create') session.setTool('select');
        if (drag.kind === 'create') session.select((session.shapes || []).length - 1);
    }
    finishPolygon () {
        const session = this.props.session;
        const draft = session.draft;
        session.draft = null;
        this.hover = null;
        if (draft && draft.length >= 6) {
            const shapes = (session.shapes || []).concat([{type: 'polygon', points: draft}]);
            session.apply(shapes, shapes.length - 1);
        }
        session.setTool('select');
        if (session.shapes) session.select(session.shapes.length - 1);
    }
    handleDoubleClick (event) {
        if (this.props.session.tool !== 'polygon') return;
        event.preventDefault();
        // The double click's two clicks added the same point twice: drop the copy
        const draft = this.props.session.draft;
        if (draft && draft.length >= 4 &&
            Math.abs(draft[draft.length - 2] - draft[draft.length - 4]) < 1e-6 &&
            Math.abs(draft[draft.length - 1] - draft[draft.length - 3]) < 1e-6) {
            this.props.session.draft = draft.slice(0, -2);
        }
        this.finishPolygon();
    }
    handleKeyDown (event) {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
        if (target && target.isContentEditable) return;
        const session = this.props.session;
        const key = event.key.toLowerCase();
        let handled = true;
        if (event.key === 'Escape') {
            if (session.draft) {
                session.draft = null;
                this.hover = null;
                session.setTool('select');
            } else {
                session.select(-1);
            }
        } else if (event.key === 'Enter' && session.draft) {
            this.finishPolygon();
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
            session.deleteSelected();
        } else if ((event.ctrlKey || event.metaKey) && ((event.shiftKey && key === 'z') || key === 'y')) {
            session.redo();
        } else if ((event.ctrlKey || event.metaKey) && key === 'z') {
            session.undo();
        } else if ((event.ctrlKey || event.metaKey) && ['a', 'c', 'v', 'x', 'g'].includes(key)) {
            // the paint tools' own shortcuts would act on the hidden drawing
        } else {
            handled = false;
            // plain keys choose paint tools: not while the hitbox mode is on
            if (!event.ctrlKey && !event.metaKey && !event.altKey) event.stopImmediatePropagation();
        }
        if (handled) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }
    handleHover (event) {
        const session = this.props.session;
        if (session.tool !== 'polygon' || !session.draft || !this.root) return;
        const [vx, vy] = this.eventPoint(event);
        this.hover = this.fromView(vx, vy);
        this.forceUpdate();
    }
    render () {
        const session = this.props.session;
        this.measure();
        const ratio = window.devicePixelRatio || 1;
        const hair = Math.max(1, Math.round(ratio)); // screen px, as --pm-hairline
        const lineShift = hair % 2 ? 0.5 : 0;
        // a line's middle on the page's pixel grid, so that it covers whole screen pixels on every side
        const ox = this.originX;
        const oy = this.originY;
        const snapX = value => ((Math.round(((value + ox) * ratio) - lineShift) + lineShift) / ratio) - ox;
        const snapY = value => ((Math.round(((value + oy) * ratio) - lineShift) + lineShift) / ratio) - oy;
        const handleSize = Math.max(hair * 3, Math.round(HANDLE * ratio)); // screen px
        const points = flat => {
            const out = [];
            for (let i = 0; i < flat.length; i += 2) {
                const [vx, vy] = this.toView(flat[i], flat[i + 1]);
                out.push(`${snapX(vx)},${snapY(vy)}`);
            }
            return out.join(' ');
        };
        const handle = (x, y, key) => {
            const [vx, vy] = this.toView(x, y);
            const left = Math.round(((vx + ox) * ratio) - (handleSize / 2));
            const top = Math.round(((vy + oy) * ratio) - (handleSize / 2));
            return (
                <rect
                    className={styles.handle}
                    height={handleSize / ratio}
                    key={key}
                    width={handleSize / ratio}
                    x={(left / ratio) - ox}
                    y={(top / ratio) - oy}
                />
            );
        };
        const shapes = session.shapes;
        const children = [];
        if (this.root && this.props.viewBounds) {
            if (shapes === null) {
                session.auto.forEach((shape, i) => {
                    children.push(
                        <polygon
                            className={styles.outline}
                            key={`auto${i}`}
                            points={points(shapeOutline(shape))}
                        />
                    );
                });
            } else {
                shapes.forEach((shape, i) => {
                    children.push(
                        <polygon
                            className={styles.outline}
                            key={`s${i}`}
                            points={points(shapeOutline(shape))}
                        />
                    );
                });
                const chosen = shapes[session.selected];
                if (chosen) this.handles(chosen).forEach(([x, y], i) => children.push(handle(x, y, `h${i}`)));
            }
            const draft = session.draft;
            if (draft && draft.length) {
                const line = this.hover ? draft.concat(this.hover) : draft;
                children.push(
                    <polyline
                        className={styles.outline}
                        key="draft"
                        points={points(line)}
                    />
                );
                for (let i = 0; i < draft.length; i += 2) children.push(handle(draft[i], draft[i + 1], `d${i}`));
            }
        }
        return (
            <div
                className={styles.overlay}
                data-tool={session.tool}
                ref={this.setRoot}
                onDoubleClick={this.handleDoubleClick}
                onPointerDown={this.handlePointerDown}
                onPointerMove={event => this.handleHover(event)}
            >
                <svg className={styles.drawing}>
                    {children}
                </svg>
            </div>
        );
    }
}

HitboxOverlay.propTypes = {
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number,
    viewBounds: PropTypes.instanceOf(paper.Matrix).isRequired
};

const mapStateToProps = state => ({
    viewBounds: state.scratchPaint.viewBounds
});

export default connect(mapStateToProps)(HitboxOverlay);
