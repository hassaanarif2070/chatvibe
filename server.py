import os
from flask import Flask, jsonify, request, send_from_directory
from datetime import datetime
import uuid

app = Flask(__name__, static_folder='public', static_url_path='')

messages = []  
typing_users = {} 

def get_timestamp():
    return datetime.now().strftime("%H:%M")

def clean_old_typing_status():
    current_time = datetime.now().timestamp()
    to_remove = []
    for user, time in typing_users.items():
        if current_time - time > 5:
            to_remove.append(user)
    for user in to_remove:
        del typing_users[user]

@app.route('/')
def index():
    return send_from_directory('public', 'index.html')

@app.route('/messages', methods=['GET'])
def get_messages():
    clean_old_typing_status()
    return jsonify({
        'messages': messages,
        'typing_users': list(typing_users.keys())
    })

@app.route('/messages', methods=['POST'])
def post_message():
    data = request.json
    reply_to_data = data.get('reply_to') if data.get('reply_to') else None
    
    new_message = {
        'id': str(uuid.uuid4()),
        'username': data.get('username', 'Anonymous'),
        'avatar': data.get('avatar', 'https://ui-avatars.com/api/?name=User&background=random'),
        'text': data.get('text', ''),
        'type': data.get('type', 'text'), 
        'reply_to': reply_to_data,
        'timestamp': get_timestamp(),
        'full_time': datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        'seen_by': [],
        'delivered_to': [], 
        'is_starred': False, 
        'reactions': [] 
    }
    messages.append(new_message)
    return jsonify(new_message)

@app.route('/messages/<msg_id>/star', methods=['POST'])
def star_message(msg_id):
    for msg in messages:
        if msg['id'] == msg_id:
            msg['is_starred'] = not msg['is_starred']
            break
    return jsonify({'status': 'toggled'})

@app.route('/messages/<msg_id>', methods=['DELETE'])
def delete_message(msg_id):
    global messages
    messages = [m for m in messages if m['id'] != msg_id]
    return jsonify({'status': 'deleted'})

@app.route('/seen', methods=['POST'])
def mark_seen():
    data = request.json
    username = data.get('username')
    message_id = data.get('message_id')
    for msg in messages:
        if msg['id'] == message_id:
            if username not in msg['seen_by']:
                msg['seen_by'].append(username)
            if username != msg['username'] and username not in msg['delivered_to']:
                 msg['delivered_to'].append(username)
            break
    return jsonify({'status': 'success'})

@app.route('/typing', methods=['POST'])
def update_typing():
    data = request.json
    username = data.get('username')
    is_typing = data.get('typing', False)
    if is_typing:
        typing_users[username] = datetime.now().timestamp()
    else:
        if username in typing_users:
            del typing_users[username]
    return jsonify({'status': 'success'})

@app.route('/react', methods=['POST'])
def add_reaction():
    data = request.json
    message_id = data.get('message_id')
    username = data.get('username')
    emoji = data.get('emoji')
    for msg in messages:
        if msg['id'] == message_id:
            msg['reactions'] = [r for r in msg['reactions'] if r['username'] != username]
            msg['reactions'].append({'emoji': emoji, 'username': username})
            break
    return jsonify({'status': 'success'})

@app.route('/clear', methods=['POST'])
def clear_chat():
    global messages
    messages = []
    return jsonify({'status': 'cleared'})

if __name__ == '__main__':
    print("Fixed UI Server running at: http://localhost:5000")
    app.run(debug=True, port=5000)