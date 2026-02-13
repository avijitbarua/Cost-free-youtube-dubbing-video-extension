import json
import time
import requests
from io import BytesIO
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api._errors import NoTranscriptFound, TranscriptsDisabled

app = Flask(__name__)
CORS(app, resources={r"/generate_subtitles": {"origins": "*"}})

# Google TTS API URL
TTS_BASE_URL = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl="

def generate_audio_for_subtitle(text, output_lang):
    """Generate and return audio content for each subtitle."""
    try:
        audio_url = f"{TTS_BASE_URL}{output_lang}&q={requests.utils.quote(text)}"
        print(f"Fetching audio from URL: {audio_url}")  # Debugging line
        response = requests.get(audio_url)

        if response.status_code == 200:
            print("Audio successfully fetched")  # Debugging line
            audio_content = response.content
            return audio_content
        else:
            print(f"Failed to fetch TTS audio. Status Code: {response.status_code}")  # Debugging line
            return None
    except Exception as e:
        print(f"Error generating audio for subtitle: {str(e)}")  # Debugging line
        return None


@app.route('/generate_subtitles', methods=['POST'])
def generate_subtitles():
    start_time = time.time()
    try:
        data = request.get_json()

        # Get the input data from the request
        video_id = data.get('video_id')
        input_lang = data.get('input_lang', 'en')
        output_lang = data.get('output_lang', 'bn')

        if not video_id:
            return jsonify({'error': 'Missing video_id'}), 400

        # Fetch transcript from YouTube
        print(f"Fetching transcript for video: {video_id}")
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        transcript = None
        for t in transcript_list:
            if t.language_code == input_lang:
                if input_lang == output_lang:
                    transcript = t.fetch()
                elif t.is_translatable:
                    transcript = t.translate(output_lang).fetch()
                break

        if not transcript:
            return jsonify({'error': f"No transcript available for {input_lang} or translation to {output_lang}"}), 404

        # Format subtitles
        subtitles = [
            {
                'index': i,
                'text': entry['text'],
                'start': entry['start'] * 1000,
                'end': (entry['start'] + entry['duration']) * 1000
            }
            for i, entry in enumerate(transcript)
        ]

        print(f"Subtitles adjusted: {len(subtitles)}")

        # Generate audio for each subtitle
        audio_files = []
        for i, subtitle in enumerate(subtitles, start=1):
            print(f"Generating audio for subtitle {i}: {subtitle['text']}")
            audio_content = generate_audio_for_subtitle(subtitle['text'], output_lang)
            if audio_content:
                # Prepare the audio file as a response
                audio_files.append({
                    'index': subtitle['index'],
                    'audio': audio_content
                })
            else:
                print(f"Error generating audio for subtitle {i}")

        # Calculate processing time
        processing_time = time.time() - start_time

        # Return subtitles and audio in the response
        return jsonify({
            'subtitles': subtitles,
            'lang': output_lang,
            'subtitle_count': len(subtitles),
            'audio_files': [
                {
                    'index': file['index'],
                    'audio': f"data:audio/mpeg;base64,{file['audio'].encode('base64')}"
                }
                for file in audio_files
            ],
            'processing_time': f"{processing_time:.2f} seconds"
        }), 200

    except NoTranscriptFound:
        return jsonify({'error': f"No transcript found for video {video_id}"}), 404
    except TranscriptsDisabled:
        return jsonify({'error': f"Transcripts are disabled for video {video_id}"}), 403
    except Exception as e:
        print(f"Error occurred: {str(e)}")
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
