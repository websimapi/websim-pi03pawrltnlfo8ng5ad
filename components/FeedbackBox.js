const React = window.React;
const { useState, useEffect } = React;
const DOMPurify = window.DOMPurify;
const { useRoom } = window;

const FeedbackBox = ({ minimized, onToggle }) => {
  const room = useRoom();
  const [feedback, setFeedback] = useState('');
  const [feedbackList, setFeedbackList] = useState([]);
  const [patchNotes, setPatchNotes] = useState([]);
  const [view, setView] = useState('feedback');
  const [patchVersion, setPatchVersion] = useState('');
  const isRickDeckard = room?.party.client.username === 'Rick_Deckard';

  // Subscribe to feedback and patch notes
  useEffect(() => {
    if (!room) return;

    const feedbackUnsubscribe = room.collection('feedback').subscribe(items => {
      setFeedbackList([...items].sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
      ));
    });

    const patchUnsubscribe = room.collection('patch_note').subscribe(notes => {
      setPatchNotes([...notes].sort((a, b) => 
        b.version.localeCompare(a.version)
      ));
    });

    return () => {
      feedbackUnsubscribe();
      patchUnsubscribe();
    };
  }, [room]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const content = DOMPurify.sanitize(feedback.trim());
    if (!content) return;

    try {
      if (view === 'patchnotes') {
        await room.collection('patch_note').create({
          version: patchVersion,
          content,
          timestamp: new Date().toISOString()
        });
        setPatchVersion('');
      } else {
        await room.collection('feedback').create({
          content,
          timestamp: new Date().toISOString(),
          username: room.party.client.username
        });
      }
      setFeedback('');
    } catch (error) {
      console.error('Error submitting:', error);
    }
  };

  const handleDelete = async (id, collectionType) => {
    try {
      await room.collection(collectionType).delete(id);
    } catch (error) {
      console.error('Error deleting:', error);
    }
  };

  if (minimized) {
    return (
      <div className="feedback-minimized" onClick={onToggle}>
        <span className="rainbow-text">💡❗</span>
      </div>
    );
  }

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const currentItems = view === 'patchnotes' ? patchNotes : feedbackList;
  const itemCount = currentItems.length;

  return (
    <div className="feedback-box">
      <div className="feedback-header">
        <div className="view-toggle">
          <span className="rainbow-text">
            {view === 'patchnotes' ? 'Patch Notes' : `Feedback (${itemCount})`}
          </span>
          {isRickDeckard && (
            <button onClick={() => setView(view === 'patchnotes' ? 'feedback' : 'patchnotes')}>{view === 'patchnotes' ? 'View Feedback' : 'View Patch Notes'}</button>
          )}
        </div>
        <button className="minimize-btn" onClick={onToggle}>—</button>
      </div>

      <form onSubmit={handleSubmit}>
        {view === 'patchnotes' && (
          <input 
            type="text" 
            value={patchVersion} 
            onChange={(e) => setPatchVersion(e.target.value)} 
            placeholder="Patch Version" 
            className="patch-version-input"
          />
        )}
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder={view === 'patchnotes' ? "Enter patch notes..." : "Share your feedback or suggestion..."}
          className="feedback-input"
        />
        <button type="submit" className="feedback-submit">Submit</button>
      </form>

      <div className="feedback-messages">
        {currentItems.length === 0 ? (
          <div className="feedback-item" style={{ textAlign: 'center', opacity: 0.7 }}>
            No {view === 'patchnotes' ? 'patch notes' : 'feedback'} yet. Be the first to share your thoughts!
          </div>
        ) : (
          currentItems.map(item => (
            <div key={item.id} className="feedback-item">
              <div className="feedback-item-header">
                {view !== 'patchnotes' && (
                  <img 
                    src={`https://images.websim.ai/avatar/${item.username}`}
                    className="avatar small"
                    alt={item.username}
                  />
                )}
                {view !== 'patchnotes' && (
                  <span className="username rainbow-text">{item.username}</span>
                )}
                <span className="timestamp">{formatTimestamp(item.timestamp)}</span>
                {(view === 'patchnotes' ? isRickDeckard : item.username === room.party.client.username) && (
                  <button 
                    onClick={() => handleDelete(item.id, view === 'patchnotes' ? 'patch_note' : 'feedback')}
                    className="delete-button small"
                    title="Delete"
                  >
                    🗑️
                  </button>
                )}
              </div>
              <div 
                className="feedback-content"
                dangerouslySetInnerHTML={{ 
                  __html: DOMPurify.sanitize(item.content) 
                }}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
};

window.FeedbackBox = FeedbackBox;