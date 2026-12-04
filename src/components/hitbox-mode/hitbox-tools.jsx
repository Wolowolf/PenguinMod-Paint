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

// "Automatic": back to the costume's outline (below the canvas, beside the Done button)
const HitboxResetButton = injectIntl(props => (
    <button
        className={styles.resetButton}
        disabled={props.session.shapes === null}
        title={props.intl.formatMessage(messages.automaticTitle)}
        onClick={() => props.session.reset()}
    >
        {props.intl.formatMessage(messages.automatic)}
    </button>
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
