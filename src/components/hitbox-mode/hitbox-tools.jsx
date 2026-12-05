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
    tight: {
        defaultMessage: 'Tight',
        description: 'Left end of the automatic hitbox slider: shapes that follow the costume closely',
        id: 'paint.hitbox.tight'
    },
    cheap: {
        defaultMessage: 'Cheap',
        description: 'Right end of the automatic hitbox slider: fewer, simpler shapes that are quicker to test',
        id: 'paint.hitbox.cheap'
    },
    cost: {
        defaultMessage: 'Cost {cost}',
        description: 'Touching cost of the hitbox shown; 1 is one shape of the cheapest kind, more costs more',
        id: 'paint.hitbox.cost'
    },
    costTitle: {
        defaultMessage: 'How long touching tests take with this hitbox: 1 is one shape of the cheapest kind ' +
            '(a triangle); higher costs more.',
        description: 'Tooltip of the hitbox cost',
        id: 'paint.hitbox.costTitle'
    },
    searching: {
        defaultMessage: 'Finding the automatic hitbox: {percent} % (the best shapes so far are shown)',
        description: 'Tooltip of the progress bar shown while the automatic hitbox is still being searched',
        id: 'paint.hitbox.searching'
    },
    levelTitle: {
        defaultMessage: 'Left: shapes that follow the costume closely. Right: fewer, simpler shapes, quicker to ' +
            'test for touching.',
        description: 'Tooltip of the automatic hitbox slider',
        id: 'paint.hitbox.levelTitle'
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

// "Automatic": back to the fitted shapes (below the canvas, beside the Done button); its level slider beside it
// (section 381), only while the automatic hitbox is used; section 389: a progress bar while it is still searched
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
            className={styles.level}
            data-disabled={props.session.shapes !== null}
            title={props.intl.formatMessage(messages.levelTitle)}
        >
            {props.intl.formatMessage(messages.tight)}
            <input
                className={styles.slider}
                disabled={props.session.shapes !== null}
                max={20}
                min={1}
                step={1}
                type="range"
                value={props.session.level}
                onChange={e => props.session.setLevel(Number(e.target.value))}
            />
            {props.intl.formatMessage(messages.cheap)}
        </label>
        {props.session.shapes === null && props.session.progress !== null ? (
            <span
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={Math.round(props.session.progress * 100)}
                className={styles.progress}
                role="progressbar"
                title={props.intl.formatMessage(messages.searching,
                    {percent: Math.round(props.session.progress * 100)})}
            >
                <span style={{width: `${props.session.progress * 100}%`}} />
            </span>
        ) : null}
        {props.session.score === null ? null : (
            <span
                className={styles.cost}
                title={props.intl.formatMessage(messages.costTitle)}
            >
                {props.intl.formatMessage(messages.cost, {cost: props.session.score.toFixed(2)})}
            </span>
        )}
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
