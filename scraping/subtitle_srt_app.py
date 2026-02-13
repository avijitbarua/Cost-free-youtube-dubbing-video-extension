import json
from flask import Flask, request, jsonify
from flask_cors import CORS  # Add CORS support
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api._errors import NoTranscriptFound, TranscriptsDisabled

app = Flask(__name__)
CORS(app, resources={r"/generate_subtitles": {"origins": "https://www.youtube.com"}})  # Allow YouTube origin

@app.route('/generate_subtitles', methods=['POST'])
def generate_subtitles():
    try:
        data = request.get_json()
        video_id = data.get('video_id')
        input_lang = data.get('input_lang', 'en')  # Default to English
        output_lang = data.get('output_lang', 'bn')  # Default to Bangla

        print(f"Video ID: {video_id}")
        print(f"Input Language: {input_lang}")
        print(f"Output Language: {output_lang}")
        print("Processing request...")

        if not video_id:
            return jsonify({'error': 'Missing video_id'}), 400

        # Fetch available transcripts
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

        # Find transcript in input language and translate if needed
        transcript = None
        for t in transcript_list:
            if t.language_code == input_lang:
                if input_lang == output_lang:
                    transcript = t.fetch()
                elif t.is_translatable:
                    transcript = t.translate(output_lang).fetch()
                break

        if not transcript:
            return jsonify({
                'error': f"No transcript available for {input_lang} or translation to {output_lang}"
            }), 404

        # Format subtitles with timestamps
        subtitles = [
            {
                'index': i,
                'text': clean_subtitle_text(entry['text']),
                'start': entry['start'] * 1000,  # Convert to milliseconds
                'end': (entry['start'] + entry['duration']) * 1000  # Convert to milliseconds
            }
            for i, entry in enumerate(transcript)
        ]

        print(f"Generated {len(subtitles)} subtitles")
        print(f"Output Language: {output_lang}")
        print(json.dumps(subtitles, ensure_ascii=False, indent=2))
        
        print("Subtitles generated successfully")

        # Convert subtitles to SRT format
        formatted_srt = convert_to_srt(subtitles)

        # Save subtitles to a .srt file
        with open("subtitles.srt", "w", encoding="utf-8") as f:
            f.write(formatted_srt)

        return jsonify({
            'message': 'Subtitles generated successfully and saved as subtitles.srt',
            'lang': output_lang
        }), 200

    except NoTranscriptFound:
        return jsonify({'error': f"No transcript found for video {video_id}"}), 404
    except TranscriptsDisabled:
        return jsonify({'error': f"Transcripts are disabled for video {video_id}"}), 403
    except Exception as e:
        print(f"Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

def clean_subtitle_text(text):
    """
    Clean up the subtitle text by replacing unwanted newline characters with a space.
    """
    # Replace multiple newlines or extra spaces with a single space.
    return ' '.join(text.splitlines()).strip()

def convert_to_srt(subtitles):
    """
    Convert a list of subtitles (with timestamps) to the SRT format.
    """
    srt_subtitles = []
    
    for subtitle in subtitles:
        # Subtitle index
        index = subtitle['index'] + 1  # SRT index starts from 1, not 0
        
        # Start and end time formatting (SRT format is HH:MM:SS,MS)
        start_time = convert_seconds_to_srt_time(subtitle['start'] / 1000)  # Convert milliseconds to seconds
        end_time = convert_seconds_to_srt_time(subtitle['end'] / 1000)
        
        # Format each subtitle entry in SRT format
        srt_entry = f"{index}\n{start_time} --> {end_time}\n{subtitle['text']}\n"
        srt_subtitles.append(srt_entry)
    
    # Join all the subtitles into a single string (separated by newlines)
    return "\n".join(srt_subtitles)

def convert_seconds_to_srt_time(seconds):
    """
    Converts a float time in seconds to SRT time format (HH:MM:SS,MS)
    """
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    seconds = seconds % 60
    milliseconds = int((seconds % 1) * 1000)

    # Format the time as HH:MM:SS,MS
    return f"{hours:02}:{minutes:02}:{int(seconds):02},{milliseconds:03}"

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
