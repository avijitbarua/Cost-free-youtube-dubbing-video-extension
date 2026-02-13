from io import BytesIO
from flask import Flask, render_template, request, jsonify, send_file
from gtts import gTTS
import requests
from youtube_transcript_api import YouTubeTranscriptApi
from flask import Flask, request, jsonify
from youtube_transcript_api import YouTubeTranscriptApi, TranscriptsDisabled, NoTranscriptFound, VideoUnavailable

app = Flask(__name__)


@app.route('/')
def index():
    return render_template('index.html')
@app.route('/generate_subtitles', methods=['POST'])
def generate_subtitles():
    try:
        data = request.get_json()
        video_id = data.get('video_id')
        input_lang = data.get('input_lang')
        output_lang = data.get('output_lang')

        if not video_id or not input_lang or not output_lang:
            return jsonify({'error': 'Missing required parameters: video_id, input_lang, output_lang'}), 400

        # Fetch available transcripts
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

        # Find transcript in input language
        transcript = None
        for t in transcript_list:
            if t.language_code == input_lang:
                transcript = t
                break

        if not transcript:
            return jsonify({'error': f"No transcript available for language code '{input_lang}'."}), 404

        # Translate transcript if necessary
        if input_lang != output_lang:
            if transcript.is_translatable:
                transcript = transcript.translate(output_lang)
            else:
                return jsonify({'error': f"Transcript cannot be translated to '{output_lang}'."}), 400

        # Fetch transcript data
        transcript_data = transcript.fetch()

        # Format as plain text
        subtitle_text = "\n".join([entry['text'] for entry in transcript_data])
        return jsonify({'subtitles': subtitle_text})

    except VideoUnavailable:
        return jsonify({'error': 'The video is unavailable.'}), 404
    except TranscriptsDisabled:
        return jsonify({'error': 'Transcripts are disabled for this video.'}), 403
    except NoTranscriptFound:
        return jsonify({'error': 'No transcript found for the specified language.'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/generate_audio', methods=['POST'])
def generate_audio():
    try:
        data = request.get_json()
        text = data['text']
        lang = data['lang']

        # Generate audio with gTTS
        tts = gTTS(text=text, lang=lang, slow=False)
        audio_file = "static/audio/output.mp3"
        tts.save(audio_file)

        return jsonify({'audio_url': f"/{audio_file}"})
    except Exception as e:
        return jsonify({'error': str(e)})



@app.route('/tts', methods=['GET'])
def tts():
    text = request.args.get('text', '')
    if not text:
        return 'Text is required', 400
    
    # URL for Google Translate TTS
    url = f'https://translate.google.com/translate_tts?ie=UTF-8&tl=bn&client=tw-ob&q={text}'
    
    # Make the request to Google Translate TTS API
    response = requests.get(url)
    
    if response.status_code != 200:
        return 'Failed to fetch audio from Google TTS', 500

    # Send the audio back to the client
    return send_file(BytesIO(response.content), mimetype='audio/mpeg')


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)