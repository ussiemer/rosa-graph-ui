// static/js/utils/constants.js

export const ZOOM_DEFAULTS = { initial: 1.4, duration: 42, step: 0.77, animation: 210 };
export const PAN_DEFAULTS = { step: 49, animation: 140 };
export const NODE_SIZE_BASE = 7;
export const NODE_PADDING_FACTOR = 0.07;
export const NODE_RADIUS_FACTOR = 0.14;

export const EMOJI_MAP = {
    'page': '🗎',
    'category': '🗂️',
    'tag': '🏷️',
    'keyword': '⚿',
    'author': '✍️',
    'location': '📍',
    'person': '👤',
    'organization': '⊛',
    'norp': '👥',
    'time': 'time',
    'money': '💸',
    'rosa': 'rosa',
    'custom_meta': '🛈',
    'default': '🌐'
};

export const INFO_PANEL_EXCLUDE_PROPS = [
    'id', 'name', 'type', 'author', 'path', 'numConnections',
    'x', 'y', 'vx', 'vy', 'fx', 'fy', 'color',
    '__bckgDimensions', '__radius', '__indexColor', 'content', 'index', 'size'
];

// Graph Force Simulation Settings
export const DEFAULT_PAGE_SIZE = 0.21;
export const DEFAULT_CATEGORY_SIZE = 0.07;
export const DEFAULT_TAG_SIZE = 0.07;
export const DEFAULT_AUTHOR_SIZE = 0.07;
export const DEFAULT_KEYWORD_SIZE = 2.1;
export const DEFAULT_PERSON_SIZE = 2.1;
export const DEFAULT_LOCATION_SIZE = 2.1;
export const DEFAULT_ORGANIZATION_SIZE = 2.1;
export const DEFAULT_NORP_SIZE = 2.8;
export const DEFAULT_TIME_SIZE = 0.77;
export const DEFAULT_ROSA_SIZE = 5.3;
export const DEFAULT_CUSTOM_META_SIZE = 2.1;
export const DEFAULT_TEXT_FONT_SIZE_MULTIPLIER = 0.35;
export const DEFAULT_LINK_DISTANCE_MULTIPLIER = 0.42;
export const DEFAULT_CATEGORY_LINK_DISTANCE_MULTIPLIER = 0.77;
export const DEFAULT_LINK_WIDTH = 0.28;
export const DEFAULT_CHARGE_STRENGTH = -7777;
export const DEFAULT_LINK_STRENGTH = 0.7;
export const DEFAULT_CHARGE_DISTANCE_MIN = 1;
export const DEFAULT_CHARGE_DISTANCE_MAX = 7777;
export const DEFAULT_VELOCITY_DECAY = 0.098;
export const DEFAULT_ALPHA_DECAY = 0.98;
export const DEFAULT_COOLDOWN_TIME = 600000;
export const DEFAULT_NUM_CONNECTIONS_THRESHOLD = 7;
