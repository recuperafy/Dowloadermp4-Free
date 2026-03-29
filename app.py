import os
from flask import Flask, render_template, request, jsonify, send_file
from flask_cors import CORS
import yt_dlp
import uuid

app = Flask(__name__)
CORS(app)

DOWNLOAD_DIR = os.path.join(app.root_path, 'downloads')
os.makedirs(DOWNLOAD_DIR, exist_ok=True)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/info', methods=['POST'])
def get_info():
    data = request.json
    url = data.get('url')
    
    if not url:
        return jsonify({"error": "URL is required"}), 400

    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': 'in_playlist'
    }
    
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            
            # Formatos de extração
            title = info.get('title', 'Unknown Title')
            thumbnail = info.get('thumbnail', '')
            duration = info.get('duration', 0)
            
            return jsonify({
                "title": title,
                "thumbnail": thumbnail,
                "duration": duration,
                "url": url
            })
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route('/api/download', methods=['POST'])
def download():
    data = request.json
    url = data.get('url')
    format_type = data.get('format', 'mp4') # mp4 or mp3
    
    if not url:
        return jsonify({"error": "URL is required"}), 400

    file_id = str(uuid.uuid4())
    filename_template = f'{file_id}.%(ext)s'
    outtmpl = os.path.join(DOWNLOAD_DIR, filename_template)
    
    if format_type == 'mp3':
        ydl_opts = {
            'format': 'bestaudio/best',
            'outtmpl': outtmpl,
            'postprocessors': [{
                'key': 'FFmpegExtractAudio',
                'preferredcodec': 'mp3',
                'preferredquality': '192',
            }],
            'quiet': True,
            'no_warnings': True
        }
    else: # default mp4
        ydl_opts = {
            'format': 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
            'outtmpl': outtmpl,
            'merge_output_format': 'mp4',
            'quiet': True,
            'no_warnings': True
        }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            # We must determine the filename that actually gets created.
            info = ydl.extract_info(url, download=True)
            # The exact filepath might be changed by postprocessors (e.g. .webm -> .mp3)
            # But since we specify outtmpl and preferredcodec, let's glob or deduce.
            if format_type == 'mp3':
                final_file = os.path.join(DOWNLOAD_DIR, f"{file_id}.mp3")
            else:
                # Fallback in case of mp4 merge
                final_file = os.path.join(DOWNLOAD_DIR, f"{file_id}.mp4")
            
            # Verify if the file exists, if not, find the first file with the uuid prefix.
            if not os.path.exists(final_file):
                for f in os.listdir(DOWNLOAD_DIR):
                    if f.startswith(file_id):
                        final_file = os.path.join(DOWNLOAD_DIR, f)
                        break

            # Send file to user
            title = info.get('title', 'downloaded_file')
            # Sanitize filename
            safe_title = "".join([c for c in title if c.isalpha() or c.isdigit() or c==' ']).rstrip()
            extension = 'mp3' if format_type == 'mp3' else 'mp4'
            attachment_filename = f"{safe_title}.{extension}"
            
            return send_file(
                final_file,
                as_attachment=True,
                download_name=attachment_filename
            )
            
    except Exception as e:
        return jsonify({"error": str(e)}), 400

if __name__ == '__main__':
    app.run(debug=True, port=5000)
