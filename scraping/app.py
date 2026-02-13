import base64
import json
import random
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from youtube_transcript_api import YouTubeTranscriptApi

import requests
import logging

app = Flask(__name__)
CORS(app, resources={
    r"/generate_subtitles": {"origins": "https://www.youtube.com"},
    r"/api/v1/tts": {"origins": "https://www.youtube.com"}
})

# Logging setup
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# User agents for rotation
USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.101 Safari/537.36'
]

def get_random_user_agent():
    return random.choice(USER_AGENTS)

@app.route('/')
def index():
    return render_template('new.html')  # Ensure you have a new.html in templates/

@app.route('/generate_subtitles', methods=['POST'])
def generate_subtitles():
    try:
        data = request.get_json()
        video_id = data.get('video_id')
        output_lang = data.get('output_lang', 'bn')  # Default to Bangla

        if not video_id:
            return jsonify({'error': 'Missing video_id'}), 400

        # Fetch available transcripts
        try:
            transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        except Exception as e:
            logger.error(f"Error fetching transcripts for video_id: {video_id}. Error: {str(e)}")
            return jsonify({'error': 'No transcripts available for this video or subtitles are disabled.'}), 404

        translated_transcript = None
        for transcript in transcript_list:
            if transcript.is_translatable:
                translated_transcript = transcript.translate(output_lang).fetch()
                break

        if not translated_transcript:
            return jsonify({'error': f"Translation to {output_lang} not available"}), 404

        json_response = {
            'success': True,
            'lang': output_lang,
            'subtitles': translated_transcript
        }
        logger.info(f"Generated subtitles for video_id: {video_id}, lang: {output_lang}")
        return jsonify(json_response), 200

    except Exception as e:
        logger.error(f"Error generating subtitles: {str(e)}")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/v1/tts', methods=['GET'])
def text_to_speech():
    try:
        text = request.args.get('q', '')
        lang = request.args.get('tl', 'en')

        if not text:
            return jsonify({'success': False, 'error': 'Missing text parameter'}), 400

        # Construct Google TTS URL
        base_url = "https://translate.google.com/translate_tts"
        params = {
            'ie': 'UTF-8',
            'tl': lang,
            'client': 'tw-ob',
            'q': text
        }
        tts_url = f"{base_url}?{requests.utils.unquote(requests.compat.urlencode(params))}"

        # Fetch audio from Google TTS
        headers = {
            'User-Agent': get_random_user_agent(),
            'Accept': 'audio/mpeg',
            'Referer': 'https://www.google.com/'
        }
        response = requests.get(tts_url, headers=headers, timeout=10)

        if response.status_code != 200:
            raise Exception(f"Google TTS returned status: {response.status_code}")

        # Convert audio to base64
        audio_base64 = base64.b64encode(response.content).decode('utf-8')
        result = {
            'success': True,
            'data': {
                'audio': audio_base64,
                'format': 'mp3',
                'language': lang
            }
        }
        logger.info(f"TTS generated for text: '{text}', lang: {lang}")
        return jsonify(result), 200

    except Exception as e:
        logger.error(f"Error generating TTS: {str(e)}")
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=False)