from flask import Flask, render_template, request, redirect, url_for, session, send_from_directory, jsonify
import os
from datetime import timedelta
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_talisman import Talisman
from werkzeug.middleware.proxy_fix import ProxyFix

# Configure application
# Place your React build at ./client/build (index.html + static/)
app = Flask(__name__, static_folder='client/build/static', template_folder='client/build')
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)

# Security & session
app.secret_key = os.environ.get('SECRET_KEY', 'dev-secret-change-me')
app.permanent_session_lifetime = timedelta(minutes=30)
LOCK_PASS = os.environ.get('LOCK_PASS', 'quantum-lock')  # change in prod via env var

# Content Security Policy - adjust for your needs (allows self & inline for small app)
csp = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'https:'],
}

# Enforce HTTPS, HSTS, CSP, etc.
Talisman(app, content_security_policy=csp, force_https=True, strict_transport_security=True)

# Rate limiting to prevent brute force
limiter = Limiter(app, key_func=get_remote_address, default_limits=["200 per day", "50 per hour"])

# Routes
@app.route('/')
def index():
    if session.get('unlocked'):
        # Serve React index if available
        try:
            return render_template('index.html')
        except Exception:
            return "React build not found. Put your production build in ./client/build", 404
    return redirect(url_for('lock'))

@app.route('/lock')
def lock():
    # A minimal lock UI served from templates/lock.html
    # If you place a lock.html into client/build it will be used; else use our fallback in templates folder.
    # For simplicity this route expects a template named lock.html in the Flask templates folder.
    # We'll include a provided template file in templates/lock.html (not the React build).
    return render_template('lock.html')

@app.route('/unlock', methods=['POST'])
@limiter.limit("6 per minute")
def unlock():
    payload = request.get_json(force=True, silent=True) or {}
    code = payload.get('code', '')
    # constant-time comparison would be better for production
    if code and code == LOCK_PASS:
        session['unlocked'] = True
        session.permanent = True
        return jsonify({"status": "ok", "redirect": url_for('index')})
    return jsonify({"status": "fail"}), 401

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('lock'))

@app.route('/health')
def health():
    return jsonify({"status": "ok", "env": os.environ.get('FLASK_ENV', 'development')})

# Serve React files (if unlocked). Any unmatched path will try to serve index.html so React routing works.
@app.route('/<path:path>')
def catch_all(path):
    if not session.get('unlocked'):
        return redirect(url_for('lock'))
    build_dir = os.path.join(app.root_path, 'client', 'build')
    target = os.path.join(build_dir, path)
    if os.path.exists(target):
        return send_from_directory(build_dir, path)
    # fallback to index.html for SPA routes
    try:
        return render_template('index.html')
    except Exception:
        return "React build not found. Put your production build in ./client/build", 404

if __name__ == '__main__':
    # If cert.pem/key.pem exist in project root, the app starts with HTTPS for local testing
    ssl_context = None
    cert = os.path.join(os.getcwd(), 'cert.pem')
    key = os.path.join(os.getcwd(), 'key.pem')
    if os.path.exists(cert) and os.path.exists(key):
        ssl_context = (cert, key)
        print("Starting with HTTPS using cert.pem/key.pem")
    else:
        print("Starting without HTTPS (recommended to create cert.pem/key.pem for local HTTPS)")

    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)), ssl_context=ssl_context)