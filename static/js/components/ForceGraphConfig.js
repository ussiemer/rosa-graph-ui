import { EMOJI_MAP, DEFAULT_TEXT_FONT_SIZE_MULTIPLIER, DEFAULT_LINK_WIDTH,
         DEFAULT_ALPHA_DECAY, DEFAULT_VELOCITY_DECAY, DEFAULT_COOLDOWN_TIME,
         NODE_PADDING_FACTOR, NODE_RADIUS_FACTOR, ZOOM_DEFAULTS, DEFAULT_CHARGE_DISTANCE_MAX, DEFAULT_CHARGE_DISTANCE_MIN, DEFAULT_LINK_STRENGTH, DEFAULT_CHARGE_STRENGTH, DEFAULT_LINK_DISTANCE_MULTIPLIER, DEFAULT_CATEGORY_LINK_DISTANCE_MULTIPLIER } from '../utils/constants.js';
import { calculateNodeDisplaySize } from '../utils/helpers.js';
import InfoPanel from './InfoPanel.js';
import elementResizeDetector from "../libs/element-resize-detector.mjs";

import {
  forceCollide,
  forceManyBody,
  forceLink,
  forceX,
  forceY,
  forceCenter,
  forceSimulation
} from '../libs/d3-force.mjs';

class ForceGraphConfig {
    constructor(graphContainer, typeSizeMultipliers, graphInstanceRef) {
        this.graphContainer = graphContainer;
        this.typeSizeMultipliers = typeSizeMultipliers;
        this.graphInstanceRef = graphInstanceRef;
        this.erd = elementResizeDetector({ strategy: 'scroll' });

        // D3 Forces (if you decide to use them explicitly, currently commented out in main)
        this.forceCollide = forceCollide;
        this.forceManyBody = forceManyBody;
        this.forceLink = forceLink;
        this.forceX = forceX;
        this.forceY = forceY;
        this.forceCenter = forceCenter;
        this.simulation = forceSimulation;

    }

    /**
     * Initializes the ForceGraph instance with common configurations.
     * @param {Object} graphData - The initial graph data (nodes and links).
     * @returns {Object} The ForceGraph instance.
     */
    init(graphData) {
        const GraphInstance = ForceGraph()(this.graphContainer)
            .graphData(graphData)
            .zoom(ZOOM_DEFAULTS.initial)
            .nodeLabel(node => `<h2 style="color:var(--primary, #007bff);">${EMOJI_MAP[node.type] || ''} ${node.name}</h2><p>Connections: ${node.numConnections}</p>`)
            .nodeCanvasObject(this.drawNodeCanvasObject.bind(this))
            .nodePointerAreaPaint(this.paintNodePointerArea.bind(this))
            .linkWidth(DEFAULT_LINK_WIDTH)
            .linkColor('type')
            .linkAutoColorBy('type')
            .d3AlphaDecay(DEFAULT_ALPHA_DECAY)
            .d3VelocityDecay(DEFAULT_VELOCITY_DECAY)
            .cooldownTime(DEFAULT_COOLDOWN_TIME)
            .onBackgroundClick(() => {
                InfoPanel.hide();
            })
            .onNodeClick(node => InfoPanel.update(node))
            .onNodeHover(node => {
                this.graphContainer.style.cursor = node ? 'pointer' : null;
            })
            .onLinkClick(link => {
                if (link) {
                    console.log(link);
                }
            })
            .onNodeDrag( node => {
                // Do something
                if(node){
                    console.log(node);
                }
            })
            .onNodeDragEnd(node => {
                if(node){
                    console.log('DRAG END')
                }
            });

        // Store the instance in the reference
        this.graphInstanceRef.current = GraphInstance;

        // Apply D3 Forces (if uncommented)
        GraphInstance.d3Force('collide', this.forceCollide(node => node.size * 0.77 || 7));

        // Element Resize Detector for the graphContainer
        this.erd.listenTo(this.graphContainer, el => {
            GraphInstance.width(el.offsetWidth);
            GraphInstance.height(el.offsetHeight);
            GraphInstance.centerAt(0, 0, 1000);
        });

        return GraphInstance;
    }

    /**
     * Draws a node on the canvas, including background and text.
     * @param {Object} node - The node object.
     * @param {CanvasRenderingContext2D} ctx - The canvas rendering context.
     * @param {number} globalScale - The current zoom level.
     */
    drawNodeCanvasObject(node, ctx, globalScale) {
        const emoji = EMOJI_MAP[node.type] || EMOJI_MAP['default'];
        const labelText = `${emoji}`; // Include node name here for label

        const baseNodeSize = calculateNodeDisplaySize(node, this.typeSizeMultipliers);
        let fontSize = baseNodeSize / globalScale;
        fontSize = fontSize * DEFAULT_TEXT_FONT_SIZE_MULTIPLIER;

        ctx.font = `${fontSize}px Sans-Serif`;

        const textWidth = ctx.measureText(labelText).width;
        const padding = fontSize * NODE_PADDING_FACTOR;
        const bckgDimensions = [textWidth + padding, fontSize + padding];
        const radius = baseNodeSize * NODE_RADIUS_FACTOR / globalScale;

        // Draw background rectangle (with rounded corners)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.77)';
        ctx.beginPath();
        ctx.roundRect(node.x - bckgDimensions[0] / 2, node.y - bckgDimensions[1] / 2, bckgDimensions[0], bckgDimensions[1], radius);
        ctx.fill();

        // Draw the text (emoji + name)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = node.color;
        ctx.fillText(labelText, node.x, node.y);

        // Store dimensions for hit detection
        node.__bckgDimensions = bckgDimensions;
        node.__radius = radius;
    }

    /**
     * Defines the hit area for nodes.
     * @param {Object} node - The node object.
     * @param {string} color - The color to paint the hit area.
     * @param {CanvasRenderingContext2D} ctx - The canvas rendering context.
     */
    paintNodePointerArea(node, color, ctx) {
        const size = node.__bckgDimensions;
        const radius = node.__radius;
        if (size && radius !== undefined) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(node.x - size[0] / 2, node.y - size[1] / 2, size[0], size[1], radius);
            ctx.fill();
        }
    }
}

export default ForceGraphConfig;
