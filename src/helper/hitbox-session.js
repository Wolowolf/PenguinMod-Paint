// Desktop fork (hitbox editor mode): what the hitbox mode edits for the open costume: its shapes (null = the
// automatic hitbox, at its level: section 383), the chosen tool and shape, a polygon being clicked, and its own
// undo history. Every finished edit is saved into the costume at once through `save` (the engine's
// `vm.setCostumeHitboxes`).
import {autoLevel, fromEngine, toEngine} from './hitbox-shapes';

const MAX_UNDO = 100;
// The engine's level for the automatic hitbox (scratch-render pm-hitbox-trace.js DEFAULT_LEVEL), where the level
// slider starts: a copy, the paint editor does not depend on the renderer
const DEFAULT_LEVEL = 8;

class HitboxSession {
    /**
     * @param {function} save - called with the engine's shapes (null for the automatic outline)
     * @param {function} changed - called after anything shown changes
     * @param {function} fitAuto - (level) -> the costume's automatic hitbox at that level, as shapes, or (section
     * 389) while it is still searched {shapes: the best so far, progress: 0 .. 1}
     * @param {?function} scoreOf - (engine shapes) -> their touching cost (section 385), 1 = the cheapest shape
     */
    constructor (save, changed, fitAuto, scoreOf) {
        this.save = save;
        this.changed = changed;
        this.fitAuto = fitAuto;
        this.scoreOf = scoreOf;
        this.shapes = null;
        this.level = DEFAULT_LEVEL; // section 383: the automatic hitbox's, 1 (tight) .. 20 (cheap)
        this.auto = []; // the automatic hitbox's shapes, as shown
        this.progress = null; // section 389: 0 .. 1 while the automatic hitbox is still searched, else null
        this.tool = 'select';
        this.selected = -1;
        this.draft = null;
        this.undoStack = [];
        this.redoStack = [];
        this.sliding = null; // the state right after the last level change (the next one joins its undo step)
    }

    /**
     * Start on a costume: its saved shapes and automatic outline; the history starts again.
     * @param {?Array<object>} engineShapes - the costume's `hitboxes`
     */
    load (engineShapes) {
        this.shapes = fromEngine(engineShapes);
        this.level = autoLevel(engineShapes, DEFAULT_LEVEL) || DEFAULT_LEVEL;
        this.loadAuto();
        this.sliding = null;
        this.selected = -1;
        this.draft = null;
        this.undoStack = [];
        this.redoStack = [];
        this.changed();
    }

    /** The automatic hitbox's shapes at the level. */
    loadAuto () {
        const result = this.fitAuto(this.level);
        const shapes = result && !Array.isArray(result) ? result.shapes : result;
        this.auto = Array.isArray(shapes) ? shapes : [];
        this.progress = result && !Array.isArray(result) ? Math.min(1, Math.max(0, Number(result.progress) || 0)) :
            null;
    }

    snapshot () {
        return JSON.stringify({shapes: this.shapes, level: this.level});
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
        if (this.shapes === null) {
            this.save(this.level === DEFAULT_LEVEL ? null : [{type: 'auto', level: this.level}]);
        }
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
        if (state.level !== this.level) {
            this.level = state.level;
            this.loadAuto();
        }
        this.shapes = state.shapes;
        this.selected = -1;
        this.draft = null;
        this.commit();
    }

    /** Section 385: the touching cost of the hitbox shown (drawn or automatic), or null when it is not known. */
    get score () {
        if (!this.scoreOf) return null;
        return this.scoreOf(this.shapes === null ? this.auto : toEngine(this.shapes));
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
     * Section 383: the automatic hitbox's level (only while the automatic hitbox is used). Changes made one after
     * another with nothing else between are one undo step, so sliding is one edit.
     * @param {number} level - 1 (tight) .. 20 (cheap)
     */
    setLevel (level) {
        if (this.shapes !== null || !(level >= 1 && level <= 20) || level === this.level) return;
        if (this.sliding !== this.snapshot()) this.remember();
        this.level = level;
        this.loadAuto();
        this.commit();
        this.sliding = this.snapshot();
    }

    /** Back to the automatic outline. */
    reset () {
        if (this.shapes === null) return;
        this.draft = null;
        this.apply(null, -1);
    }
}

export default HitboxSession;
