// Desktop fork (hitbox editor mode): what the hitbox mode edits for the open costume: its shapes (null = the
// automatic outline), the chosen tool and shape, a polygon being clicked, and its own undo history. Every finished
// edit is saved into the costume at once through `save` (the engine's `vm.setCostumeHitboxes`).
import {fromEngine, isRoundedAuto, toEngine} from './hitbox-shapes';

const MAX_UNDO = 100;
// The engine's tolerance for the automatic hitbox (scratch-render pm-hitbox-trace.js DEFAULT_TOLERANCE), where the
// tolerance input starts: a copy, the paint editor does not depend on the renderer
const DEFAULT_TOLERANCE = 2;

class HitboxSession {
    /**
     * @param {function} save - called with the engine's shapes (null for the automatic outline)
     * @param {function} changed - called after anything shown changes
     * @param {function} traceOutlines - (tolerance, roundCorners) -> {outlines, shapes}: the costume's traced
     * outlines, flat loops in stage units, and the same parts as shapes (no tolerance: the automatic hitbox's)
     */
    constructor (save, changed, traceOutlines) {
        this.save = save;
        this.changed = changed;
        this.traceOutlines = traceOutlines;
        this.shapes = null;
        this.rounded = false; // section 380: the automatic hitbox with rounded corners
        this.auto = [];
        this.tool = 'select';
        this.selected = -1;
        this.draft = null;
        this.undoStack = [];
        this.redoStack = [];
        this.tolerance = DEFAULT_TOLERANCE; // stage units, for Trace
        this.traced = null; // the shapes the last Trace made, as text (a later Trace replaces them in place)
    }

    /**
     * Start on a costume: its saved shapes and automatic outline; the history starts again.
     * @param {?Array<object>} engineShapes - the costume's `hitboxes`
     */
    load (engineShapes) {
        this.shapes = fromEngine(engineShapes);
        this.rounded = isRoundedAuto(engineShapes);
        this.loadAuto();
        this.traced = null;
        this.selected = -1;
        this.draft = null;
        this.undoStack = [];
        this.redoStack = [];
        this.changed();
    }

    /** The automatic hitbox's outlines as it looks (rounded or not), one flat loop per part. */
    loadAuto () {
        const trace = this.traceOutlines(undefined, this.rounded); // eslint-disable-line no-undefined
        this.auto = (trace && trace.outlines) || [];
    }

    snapshot () {
        return JSON.stringify({shapes: this.shapes, rounded: this.rounded});
    }

    /** Remember the shapes before an edit (call once per edit, before changing them). */
    remember () {
        this.undoStack.push(this.snapshot());
        if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
        this.redoStack = [];
    }

    /** Show shapes while an edit is under way, without saving or remembering. */
    preview (shapes) {
        this.shapes = shapes;
        this.changed();
    }

    /** Save the shapes shown into the costume. */
    commit () {
        if (this.shapes === null) this.save(this.rounded ? [{type: 'auto', rounded: true}] : null);
        else this.save(toEngine(this.shapes));
        this.changed();
    }

    /** One whole edit: remember, change, save. */
    apply (shapes, selected) {
        this.remember();
        this.shapes = shapes;
        if (typeof selected === 'number') this.selected = selected;
        this.commit();
    }

    restore (text) {
        const state = JSON.parse(text);
        if (state.rounded !== this.rounded) {
            this.rounded = state.rounded;
            this.loadAuto();
        }
        this.shapes = state.shapes;
        this.selected = -1;
        this.draft = null;
        this.commit();
    }

    get canUndo () {
        return this.undoStack.length > 0;
    }

    get canRedo () {
        return this.redoStack.length > 0;
    }

    undo () {
        if (this.draft) {
            this.draft = null;
            this.changed();
            return;
        }
        if (!this.canUndo) return;
        this.redoStack.push(this.snapshot());
        this.restore(this.undoStack.pop());
    }

    redo () {
        if (!this.canRedo) return;
        this.undoStack.push(this.snapshot());
        this.restore(this.redoStack.pop());
    }

    setTool (tool) {
        this.tool = tool;
        this.draft = null;
        if (tool !== 'select') this.selected = -1;
        this.changed();
    }

    select (index) {
        if (this.selected === index) return;
        this.selected = index;
        this.changed();
    }

    deleteSelected () {
        if (!this.shapes || this.selected < 0 || this.selected >= this.shapes.length) return;
        const shapes = this.shapes.slice();
        shapes.splice(this.selected, 1);
        this.apply(shapes, -1);
    }

    /**
     * The costume's outline as polygons. Right after a Trace (shapes unchanged since) the new one replaces it
     * without another undo step, so trying tolerances is one edit.
     */
    trace () {
        const trace = this.traceOutlines(this.tolerance);
        const shapes = (trace && trace.shapes) || [];
        if (!shapes.length) return;
        this.draft = null;
        if (this.shapes && this.traced === this.snapshot()) {
            this.shapes = shapes;
            this.selected = -1;
            this.commit();
        } else {
            this.apply(shapes, -1);
        }
        this.traced = this.snapshot();
    }

    /** A new Trace tolerance; traces again when the shapes are still the last Trace's. */
    setTolerance (tolerance) {
        this.tolerance = tolerance;
        if (this.shapes && this.traced === this.snapshot()) this.trace();
        else this.changed();
    }

    /**
     * Section 380: the automatic hitbox's corners rounded or not (only while the automatic hitbox is used).
     * @param {boolean} rounded - rounded
     */
    setRounded (rounded) {
        if (this.shapes !== null || this.rounded === rounded) return;
        this.remember();
        this.rounded = rounded;
        this.loadAuto();
        this.commit();
    }

    /** Back to the automatic outline. */
    reset () {
        if (this.shapes === null) return;
        this.draft = null;
        this.apply(null, -1);
    }
}

export default HitboxSession;
