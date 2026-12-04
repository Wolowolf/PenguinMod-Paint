// Desktop fork (hitbox editor mode): the hitbox mode's tools, in the column of the paint tools.
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, injectIntl, intlShape} from 'react-intl';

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

// Section 381: the tolerance slider's end, stage units
const MAX_TOLERANCE = 20;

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
        defaultMessage: 'Fit boxes, circles, pills and polygons to the costume again',
        description: 'Tooltip of the hitbox mode button that goes back to the automatic hitbox',
        id: 'paint.hitbox.automaticTitle'
    },
    tolerance: {
        defaultMessage: 'Tolerance',
        description: 'Label of the slider (stage pixels) that says how far the automatic hitbox may stray from the ' +
            'costume outline',
        id: 'paint.hitbox.tolerance'
    },
    toleranceTitle: {
        defaultMessage: 'How far the automatic hitbox may stray from the costume: more gives fewer, simpler shapes',
        description: 'Tooltip of the automatic hitbox tolerance slider',
        id: 'paint.hitbox.toleranceTitle'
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

// "Automatic": back to the fitted shapes (below the canvas, beside the Done button); its tolerance slider beside it
// (section 381), only while the automatic hitbox is used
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
        <label
            className={styles.tolerance}
            data-disabled={props.session.shapes !== null}
            title={props.intl.formatMessage(messages.toleranceTitle)}
        >
            {props.intl.formatMessage(messages.tolerance)}
            <input
                className={styles.slider}
                disabled={props.session.shapes !== null}
                max={MAX_TOLERANCE}
                min={1}
                step={1}
                type="range"
                value={props.session.tolerance}
                onChange={e => props.session.setTolerance(Number(e.target.value))}
            />
            <span className={styles.toleranceValue}>{props.session.tolerance}</span>
        </label>
    </React.Fragment>
));

HitboxResetButton.propTypes = {
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number
};

export {HitboxResetButton};

HitboxTools.propTypes = {
    className: PropTypes.string,
    intl: intlShape.isRequired,
    session: PropTypes.instanceOf(HitboxSession).isRequired,
    // eslint-disable-next-line react/no-unused-prop-types
    version: PropTypes.number
};

export default injectIntl(HitboxTools);
