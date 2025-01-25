const React = window.React;
const { useState, useEffect } = React;
const Post = window.Post;
const DOMPurify = window.DOMPurify;
const SkinsPanel = window.SkinsPanel;

const Notification = ({ post, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="notification">
      <div className="notification-header">
        <img 
          src={`https://images.websim.ai/avatar/${post.username}`}
          className="avatar small"
          alt={post.username}
        />
        <span className="username rainbow-text">{post.username}</span>
      </div>
      <div>New post: {post.content.slice(0, 50)}...</div>
    </div>
  );
};

const Wall = () => {
  const room = new WebsimSocket();
  const [posts, setPosts] = useState([]);
  const [newPost, setNewPost] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [selectedGifs, setSelectedGifs] = useState([]);
  const [notification, setNotification] = useState(null);
  const [lastPostId, setLastPostId] = useState(null);
  const [activePanel, setActivePanel] = useState('main');
  const [showShadowbanned, setShowShadowbanned] = useState(false);
  const [showGiphyPicker, setShowGiphyPicker] = useState(false);
  const [giphyUrls, setGiphyUrls] = useState([]);
  const { isUserShadowbanned } = useKarma();
  const currentUsername = room.party.client.username;

  useEffect(() => {
    const unsubscribe = room.collection('wall_post')
      .subscribe(posts => {
        const sortedPosts = posts
          .filter(post => {
            // If viewing bad boy corner (either Rick_Deckard toggle or shadowbanned user)
            if ((currentUsername === 'Rick_Deckard' && showShadowbanned) || 
                isUserShadowbanned(currentUsername)) {
              return isUserShadowbanned(post.username);
            }
            
            // For main wall view, show non-shadowbanned content
            return !isUserShadowbanned(post.username);
          })
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        setPosts(sortedPosts);

        if (sortedPosts.length > 0 && lastPostId !== null) {
          const newestPost = sortedPosts[0];
          if (newestPost.id !== lastPostId && 
              newestPost.username !== currentUsername) {
            setNotification(newestPost);
          }
        }
        if (sortedPosts.length > 0) {
          setLastPostId(sortedPosts[0].id);
        }
      });

    return () => unsubscribe();
  }, [lastPostId, currentUsername, isUserShadowbanned, showShadowbanned]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newPost.trim() && selectedFiles.length === 0 && 
        selectedVideos.length === 0 && selectedGifs.length === 0 && giphyUrls.length === 0) return;

    try {
      const imageUrls = [];
      for (const file of selectedFiles) {
        const imageUrl = await websim.upload(file);
        imageUrls.push(imageUrl);
      }

      const videoUrls = [];
      for (const file of selectedVideos) {
        const videoUrl = await websim.upload(file);
        videoUrls.push(videoUrl);
      }

      const uploadGifUrls = [];
      for (const file of selectedGifs) {
        const url = await websim.upload(file);
        uploadGifUrls.push(url);
      }

      await room.collection('wall_post').create({
        content: DOMPurify.sanitize(newPost),
        image_urls: imageUrls,
        video_urls: videoUrls,
        gif_urls: [...uploadGifUrls, ...giphyUrls],
        timestamp: new Date().toISOString(),
        username: room.party.client.username
      });

      setNewPost('');
      setSelectedFiles([]);
      setSelectedVideos([]);
      setSelectedGifs([]);
      setGiphyUrls([]);
      const fileInput = document.querySelector('.file-input');
      const videoInput = document.querySelector('.video-input');
      const gifInput = document.querySelector('.gif-input');
      if (fileInput) fileInput.value = '';
      if (videoInput) videoInput.value = '';
      if (gifInput) gifInput.value = '';
    } catch (error) {
      console.error('Error creating post:', error);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    
    if (selectedFiles.length + imageFiles.length > 5) {
      alert('Maximum 5 images allowed per post');
      return;
    }

    setSelectedFiles(prev => [...prev, ...imageFiles].slice(0, 5));
  };

  const handleVideoSelect = (e) => {
    const files = Array.from(e.target.files);
    const videoFiles = files.filter(file => file.type.startsWith('video/'));
    
    if (selectedVideos.length + videoFiles.length > 1) {
      alert('Maximum 1 video allowed per post');
      return;
    }

    setSelectedVideos(prev => [...prev, ...videoFiles].slice(0, 1));
  };

  const handleGifSelect = (e) => {
    const files = Array.from(e.target.files);
    const gifFiles = files.filter(file => file.type === 'image/gif');
    
    if (selectedGifs.length + gifFiles.length >= 5) {
      alert('Maximum 5 images/GIFs allowed per post');
      return;
    }
    setSelectedGifs(prev => [...prev, ...gifFiles].slice(0, 5));
  };

  const handleGiphySelect = (gifUrl) => {
    if (selectedGifs.length + giphyUrls.length >= 5) return;
    setGiphyUrls(prev => [...prev, gifUrl]);
  };

  const removeImage = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeVideo = (index) => {
    setSelectedVideos(prev => prev.filter((_, i) => i !== index));
  };

  const removeGif = (index) => {
    setSelectedGifs(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="wall-container">
      {isUserShadowbanned(currentUsername) && (
        <div className="shadowban-notice">
          <h3>🚫 Limited Visibility Mode</h3>
          <p>Your account has been restricted due to community feedback.</p>
          <p>Your posts are currently only visible to moderators and yourself.</p>
          <p>This restriction will be lifted when your karma improves above -12.</p>
        </div>
      )}

      {currentUsername === 'Rick_Deckard' && (
        <div className="mod-controls">
          <label className="shadowban-toggle">
            <input
              type="checkbox"
              checked={showShadowbanned}
              onChange={(e) => setShowShadowbanned(e.target.checked)}
            />
            <span>{showShadowbanned ? '👁️ Viewing Bad Boy Corner' : '👥 Viewing Main Wall'}</span>
          </label>
        </div>
      )}

      <div className="panel-navigation">
        <button 
          className={`panel-button ${activePanel === 'main' ? 'active' : ''}`}
          onClick={() => setActivePanel('main')}
        >
          🏠 Main Feed
        </button>
        <button 
          className={`panel-button ${activePanel === 'best' ? 'active' : ''}`}
          onClick={() => setActivePanel('best')}
        >
          🏆 Daily Best
        </button>
        <button 
          className={`panel-button ${activePanel === 'rankings' ? 'active' : ''}`}
          onClick={() => setActivePanel('rankings')}
        >
          ⭐️ Rankings
        </button>
        <button 
          className={`panel-button ${activePanel === 'skins' ? 'active' : ''}`}
          onClick={() => setActivePanel('skins')}
        >
          🎨 Skins Marketplace
        </button>
      </div>

      {activePanel === 'main' && (
        <>
          {notification && (
            <Notification 
              post={notification} 
              onClose={() => setNotification(null)} 
            />
          )}

          <form onSubmit={handleSubmit} className="post-form">
            <textarea
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              placeholder="What's on your mind?"
              className="post-input"
            />
            
            {selectedFiles.length > 0 && (
              <div className="image-preview">
                {selectedFiles.map((file, index) => (
                  <div key={index} className="image-preview-item">
                    <img src={URL.createObjectURL(file)} alt="Preview" />
                    <button 
                      type="button"
                      className="remove-image"
                      onClick={() => removeImage(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {selectedVideos.length > 0 && (
              <div className="video-preview">
                {selectedVideos.map((file, index) => (
                  <div key={index} className="video-preview-item">
                    <video controls>
                      <source src={URL.createObjectURL(file)} type={file.type} />
                      Your browser does not support the video tag.
                    </video>
                    <button 
                      type="button"
                      className="remove-image"
                      onClick={() => removeVideo(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {(selectedGifs.length > 0 || giphyUrls.length > 0) && (
              <div className="gif-preview">
                {selectedGifs.map((file, index) => (
                  <div key={index} className="gif-preview-item">
                    <img 
                      src={URL.createObjectURL(file)} 
                      alt="GIF preview" 
                      className="gif-thumbnail"
                    />
                    <span className="gif-badge">GIF</span>
                    <button
                      type="button"
                      className="remove-gif"
                      onClick={() => removeGif(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {giphyUrls.map((url, index) => (
                  <div key={`giphy-${index}`} className="gif-preview-item">
                    <img src={url} className="gif-thumbnail" alt="Giphy GIF" />
                    <button
                      className="remove-gif"
                      onClick={() => setGiphyUrls(prev => prev.filter((_, i) => i !== index))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="post-actions">
              <input
                type="file"
                onChange={handleFileSelect}
                accept="image/*"
                className="file-input"
                id="file-input"
                multiple
              />
              <label htmlFor="file-input" className="file-label">
                📷 Add Images ({selectedFiles.length}/5)
              </label>

              <input
                type="file"
                onChange={handleVideoSelect}
                accept="video/*"
                className="video-input"
                id="video-input"
                multiple
              />
              <label htmlFor="video-input" className="file-label">
                🎥 Add Video ({selectedVideos.length}/1)
              </label>

              <input
                type="file"
                onChange={handleGifSelect}
                accept="image/gif"
                className="gif-input"
                id="gif-input"
                multiple
              />
              <label htmlFor="gif-input" className="file-label">
                🎬 Upload GIFs ({selectedGifs.length}/5)
              </label>

              <button type="submit" className="post-button">Post</button>
            </div>
          </form>

          <div className="posts">
            {posts.map(post => (
              <Post key={post.id} post={post} />
            ))}
          </div>
        </>
      )}

      {activePanel === 'best' && <BestPosts />}
      {activePanel === 'rankings' && <UserRankings />}
      {activePanel === 'skins' && <SkinsPanel />}
    </div>
  );
};

window.Wall = Wall;