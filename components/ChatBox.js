const React = window.React;
const { useState, useEffect, useRef } = React;
const { useFriends } = window;
const DOMPurify = window.DOMPurify;
const { useRoom } = window;
const GiphyPicker = window.GiphyPicker;

const ChatBox = ({ minimized, onToggle }) => {
  const room = useRoom();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const messagesEndRef = useRef(null);
  const { currentUsername } = useFriends();
  const [showGiphyPicker, setShowGiphyPicker] = useState(false);

  // Subscribe to messages
  useEffect(() => {
    if (room) {
      const unsubscribe = room.collection('chat_message')
        .subscribe(msgs => {
          setMessages(msgs.sort((a, b) => 
            new Date(a.timestamp) - new Date(b.timestamp)
          ));
        });

      return () => unsubscribe();
    }
  }, [room]);

  // Auto scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    try {
      await room.collection('chat_message').create({
        content: DOMPurify.sanitize(message),
        timestamp: new Date().toISOString(),
        username: currentUsername
      });
      setMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await room.collection('chat_message').delete(messageId);
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const handleGifSelect = (gifUrl) => {
    setMessage(prev => `${prev} <img src="${gifUrl}" class="chat-gif" />`);
    setShowGiphyPicker(false);
  };

  const onlineUsers = Object.values(room?.party?.peers).map(peer => ({
    username: peer.username,
    avatarUrl: peer.avatarUrl
  }));

  if (minimized) {
    return (
      <div className="chat-minimized" onClick={onToggle}>
        <span className="rainbow-text">💬 Chat ({onlineUsers.length} online)</span>
      </div>
    );
  }

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="chat-box">
      <div className="chat-header">
        <span className="rainbow-text">WebChat</span>
        <button className="minimize-btn" onClick={onToggle}>
          —
        </button>
      </div>

      <div className="online-users">
        {onlineUsers.map(user => (
          <div key={user.username} className="user-pill">
            <img 
              src={`https://images.websim.ai/avatar/${user.username}`}
              className="avatar small"
              alt={user.username}
            />
            <span>{user.username}</span>
          </div>
        ))}
      </div>

      <div className="chat-messages">
        {messages.map(msg => (
          <div key={msg.id} className="message">
            <div className="message-header">
              <img 
                src={`https://images.websim.ai/avatar/${msg.username}`}
                className="avatar small"
                alt={msg.username}
              />
              <span className="username rainbow-text">{msg.username}</span>
              <span className="timestamp">{formatTimestamp(msg.timestamp)}</span>
              {msg.username === currentUsername && (
                <button 
                  onClick={() => handleDelete(msg.id)}
                  className="delete-button small"
                  title="Delete message"
                >
                  🗑️
                </button>
              )}
            </div>
            <div dangerouslySetInnerHTML={{__html: msg.content}} />
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit}>
        <div className="chat-input-container">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type a message..."
            className="message-input"
          />
          <div className="chat-buttons">
            <button
              type="button"
              onClick={() => setShowGiphyPicker(!showGiphyPicker)}
              className="giphy-button"
            >
              🌟 GIF
            </button>
            <button type="submit" className="send-button">Send</button>
          </div>
          {showGiphyPicker && <GiphyPicker onSelect={handleGifSelect} onClose={() => setShowGiphyPicker(false)} />}
        </div>
      </form>
    </div>
  );
};

window.ChatBox = ChatBox;