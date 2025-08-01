import asyncio
import logging
import markdown
from quart import Quart, render_template, request, jsonify, abort, render_template_string, send_from_directory, websocket
import os
import datetime
import frontmatter
import json
from config import Config
from tasks import Tasks
from utils import Utils

# Logging
logger = logging.getLogger(__name__)

# Initialize the Quart application
app = Quart(__name__)

# Apply configuration settings
app.config.from_object(Config)

# --- Dynamic Route Registration ---
def register_markdown_content_routes(app_instance: Quart, folder_name: str, base_route_prefix: str = '', template_name: str = 'index.html'):
    """
    Registers routes for Markdown files in a specified folder.
    This function remains here as it's directly tied to app's routing logic.
    """
    base_content_path = os.path.join(app_instance.root_path, folder_name)
    if not os.path.exists(base_content_path):
        logger.warning(f"Content folder '{folder_name}' not found at {base_content_path}")
        return

    routes_to_register = {}

    for root, dirs, files in os.walk(base_content_path):
        relative_dir_path = os.path.relpath(root, base_content_path).replace('\\', '/')
        if relative_dir_path == '.':
            relative_dir_path = ''

        for filename in files:
            slug_from_filename = os.path.splitext(filename)[0]
            full_filepath = os.path.join(root, filename)

            current_route_path = None
            current_endpoint_name = None

            if slug_from_filename == 'index':
                if relative_dir_path:
                    current_route_path = os.path.join(base_route_prefix, relative_dir_path) + '/'
                else:
                    current_route_path = os.path.join(base_route_prefix, relative_dir_path)

                endpoint_base_name = relative_dir_path.replace('/', '_').strip('_') or 'home'
                current_endpoint_name = f"{folder_name}_{endpoint_base_name}_index"
            else:
                current_route_path = os.path.join(base_route_prefix, relative_dir_path, slug_from_filename)
                current_endpoint_name = f"{folder_name}_{current_route_path.replace('/', '_').strip('_')}"

            current_route_path = '/' + current_route_path.replace('\\', '/').strip('/')
            if not current_route_path:
                current_route_path = '/'

            if slug_from_filename == 'index' and current_route_path != '/':
                current_route_path += '/'

            if current_route_path in routes_to_register:
                existing_filepath, existing_slug, existing_endpoint_name = routes_to_register[current_route_path]
                if slug_from_filename == 'index' and existing_slug != 'index':
                    logger.info(f"Info: '{current_route_path}' from '{full_filepath}' (index) overwrites existing route from '{existing_filepath}'.")
                    routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)
                elif existing_slug == 'index' and slug_from_filename != 'index':
                    logger.info(f"Info: '{current_route_path}' from '{full_filepath}' (non-index) is ignored, '{existing_filepath}' (index) takes precedence.")
                    continue
                else:
                    logger.info(f"Warning: Route conflict for '{current_route_path}'. Overwriting existing registration from '{existing_filepath}' with '{full_filepath}'.")
                    routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)
            else:
                routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)

    for route_path, (full_filepath, slug, endpoint_name) in routes_to_register.items():
        async def content_view_func_for_route_closure(fp=full_filepath, sl=slug, tn=template_name, current_route_path=route_path):
            try:
                with open(fp, 'r', encoding='utf-8') as f:
                    post = frontmatter.load(f)

                md_template_content = post.content
                page_metadata = post.metadata
                page_metadata.setdefault('type', 'page')
                page_metadata.setdefault('path', current_route_path)
                page_metadata.setdefault('slug', sl)

                raw_date = page_metadata.get('date')
                display_date = Utils.format_datetime(raw_date) if raw_date else None

                jinja_vars = {
                    'app_name': app_instance.config.get('APP_NAME', 'Default App'),
                    'app_config': app_instance.config,
                    'current_year': datetime.datetime.now().year,
                    'page_metadata': page_metadata,
                    'author': page_metadata.get('author'),
                    'date': display_date
                }

                rendered_jinja_markdown = await render_template_string(md_template_content, **jinja_vars)
                html_content = markdown.markdown(rendered_jinja_markdown)
                display_title = page_metadata.get('title', sl.replace('-', ' ').title())

                return await render_template(
                    tn,
                    content=html_content,
                    title=display_title,
                    **jinja_vars,
                    base_url = Config.BASE_URL
                )
            except FileNotFoundError:
                abort(404)
            except Exception as e:
                logger.error(f"Error processing markdown file {os.path.basename(fp)}: {e}")
                abort(500)

        app_instance.add_url_rule(route_path, endpoint=endpoint_name, view_func=content_view_func_for_route_closure)
        logger.info(f"Registered route: {route_path} (endpoint: {endpoint_name})")

# --- App Routes ---
@app.route('/')
async def index():
    """Serves the main graph page."""
    page_metadata = {'type': 'home', 'path': '/'}
    node_locations = [
        node for node in Tasks.graph_data['nodes']
        if node.get('type') == 'location' and node.get('lat') != 0 and node.get('lon') != 0
    ]
    return await render_template(
        'graph.html',
        app_name=app.config.get('APP_NAME', 'My Website'),
        footer_imprint=app.config.get('FOOTER_IMPRINT', ''),
        app_config=app.config,
        current_year=datetime.datetime.now().year,
        page_metadata=page_metadata,
        base_url=Config.BASE_URL,
        locations=node_locations
    )

@app.route('/api/graph-data')
async def get_graph_data():
    """API endpoint to return the cached graph data."""
    return jsonify(Tasks.graph_data)

@app.route('/api/text')
async def get_texts():
    """API endpoint to return a list of processed Markdown pages."""
    return jsonify(Tasks.text_data)

@app.route('/static/<path:filename>')
async def static_files(filename):
    """Serving static files."""
    if filename.endswith(('.js', '.mjs')):
        return await send_from_directory('static/js', filename, mimetype='application/javascript')
    return await send_from_directory(os.path.join(app.root_path, 'static'), filename)

# --- Startup tasks ---
@app.before_serving
async def startup():
    """Initializes the app and its background services before serving requests."""
    Config.create_directories()

    # Register all markdown routes from the PAGES_FOLDER
    register_markdown_content_routes(app, folder_name=Config.PAGES_FOLDER)

    # Load the graph data in a background task
    # This prevents the app from blocking on startup
    await Tasks.load_and_build_graph(app)

if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
    asyncio.run(app.run_task())
