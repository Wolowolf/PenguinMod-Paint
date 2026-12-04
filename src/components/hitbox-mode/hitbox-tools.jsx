// Desktop fork (hitbox editor mode): the hitbox mode's tools, in the column of the paint tools.
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, injectIntl, intlShape} from 'react-intl';

import Label from '../forms/label.jsx';
import Input from '../forms/input.jsx';
import LiveInputHOC from '../forms/live-input-hoc.jsx';
import ToolSelectComponent from '../tool-select-base/tool-select-base.jsx';
import HitboxSession from '../../helper/hitbox-session';
import paintMessages from '../../lib/messages.js';
import selectIcon from '../select-mode/select.svg';
import boxIcon from '../rect-mode/rectangle.svg';
import circleIcon from './circle.svg';
import pillIcon from './pill.svg';
import polygonIcon from './polygon.svg';
import deleteIcon from '../mode-tools/icons/delete.svg';
import styles from './hitbox-mode.css';

const LiveInput = LiveInputHOC(Input);

const messages = defineMessages({
    box: {
        defaultMessage: 'Box',
        description: 'Hitbox mode tool that adds a box hitbox',
        id: 'paint.hitbox.box'
    },
    circle: {
        defaultMessage: 'Circle',
        description: 'Hitbox mode tool that adds a circle hitbox',
        id: 'paint.hitbox.circle'
    },
    pill: {
        defaultMessage: 'Pill',
        description: 'Hitbox mode tool that adds a pill hitbox (a bar with round ends)',
        id: 'paint.hitbox.pill'
    },
    rounded: {
        defaultMessage: 'Rounded',
        description: 'Hitbox mode switch: the automatic hitbox with rounded corners',
        id: 'paint.hitbox.rounded'
    },
    roundedTitle: {
        defaultMessage: 'Round the corners of the automatic hitbox, so that sprites slide past each other\'s corners',
        description: 'Tooltip of the hitbox mode switch that rounds the automatic hitbox\'s corners',
        id: 'paint.hitbox.roundedTitle'
    },
    polygon: {
        defaultMessage: 'Polygon (click the corners, then click the first one or press Enter)',
        description: 'Hitbox mode tool that adds a polygon hitbox',
        id: 'paint.hitbox.polygon'
    },
    remove: {
        defaultMessage: 'Delete shape',
        description: 'Hitbox mode button that deletes the chosen hitbox shape',
        id: 'paint.hitbox.delete'
    },
    automatic: {
        defaultMessage: 'Automatic',
        description: 'Hitbox mode button that goes back to the hitbox made from the costume outline',
        id: 'paint.hitbox.automatic'
    },
    automaticTitle: {
        defaultMessage: 'Use the costume\'s outline as its hitbox again',
        description: 'Tooltip of the hitbox mode button that goes back to the automatic hitbox',
        id: 'paint.hitbox.automaticTitle'
    },
    trace: {
        defaultMessage: 'Trace outline',
        description: 'Hitbox mode button that makes hitbox polygons that follow the costume outline',
        id: 'paint.hitbox.trace'
    },
    traceTitle: {
        defaultMessage: 'Make polygons that follow the costume\'s outline, dents included',
        description: 'Tooltip of the hitbox mode button that traces the costume outline',
        id: 'paint.hitbox.traceTitle'
    },
    tolerance: {
        defaultMessage: 'Tolerance',
        description: 'Label of the number (stage pixels) that says how far a traced hitbox may stray from the outline',
        id: 'paint.hitbox.tolerance'
    }
});

const HitboxTools = props => {
    const session = props.session;
    const tool = (name, descriptor, icon) => (
        <ToolSelectComponent
            imgDescriptor={descriptor}
            imgSrc={icon}
            isSelected={session.tool === name}
            onMouseDown={() => session.setTool(name)}
        />
    );
    return (
        <div className={props.className}>
            {tool('select', paintMessages.select, selectIcon)}
            {tool('box', messages.box, boxIcon)}
            {tool('circle', messages.circle, circleIcon)}
            {tool('pill', messages.pill, pillIcon)}
            {tool('polygon', messages.polygon, polygonIcon)}
            <ToolSelectComponent
                disabled={!session.shapes || session.selected < 0}
                imgDescriptor={messages.remove}
                imgSrc={deleteIcon}
                isSelected={false}
                onMouseDown={() => session.deleteSelected()}
            />
        </div>
    );
};

// "Automatic": back to the costume's outline (below the canvas, beside the Done button); "Rounded" beside it
// (section 380): the automatic hitbox's corners rounded, only while it is used
const HitboxResetButton = injectIntl(props => (
    <React.Fragment>
        <button
            className={styles.textButton}
            disabled={props.session.shapes === null}
            title={props.intl.formatMessage(messages.automaticTitle)}
            onClick={() => props.session.reset()}
        >
            {props.intl.formatMessage(messages.automatic)}
        </button>
        <button
            aria-pressed={props.session.rounded}
            className={styles.textButton}
            disabled={props.session.shapes !== null}
            title={props.intl.formatMessage(messages.roundedTitle)}
            onClick={() => props.session.setRounded(!props.session.rounded)}
        >
            {props.intl.formatMessage(messages.rounded)}
        </button>
    </React.Fragment>
));

HitboxResetButton.propTypes = {
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number
};

// "Trace outline" and its tolerance (stage pixels), in the second row above the canvas
const HitboxTraceTools = injectIntl(props => (
    <React.Fragment>
        <button
            className={styles.textButton}
            title={props.intl.formatMessage(messages.traceTitle)}
            onClick={() => props.session.trace()}
        >
            {props.intl.formatMessage(messages.trace)}
        </button>
        <Label text={props.intl.formatMessage(messages.tolerance)}>
            <LiveInput
                range
                small
                max={20}
                min={1}
                type="number"
                value={props.session.tolerance}
                onSubmit={value => props.session.setTolerance(value)}
            />
        </Label>
    </React.Fragment>
));

HitboxTraceTools.propTypes = {
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number
};

export {HitboxResetButton, HitboxTraceTools};

HitboxTools.propTypes = {
    className: PropTypes.string,
    intl: intlShape.isRequired,
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number
};

export default injectIntl(HitboxTools);
