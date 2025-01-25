const React = window.React;
const { useState, useEffect } = React;
const DOMPurify = window.DOMPurify;
const { useKarma } = window;
const { useFriends } = window;
const { useRoom } = window;
const GiphyPicker = window.GiphyPicker;

const getKarmaBadgeClass = (karma) => {
  if (karma >= 50) return 'karma-badge high';
  if (karma <= -50) return 'karma-badge low';
  return 'karma-badge';
};

const Comment = ({ comment, postId }) => {
  const room = useRoom();
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [replies, setReplies] = useState([]);
  const [likes, setLikes] = useState([]);
  const [dislikes, setDislikes] = useState([]);
  const { getUserKarma } = useKarma();
  const userKarma = getUserKarma(comment.username) || 0;
  const currentUsername = room.party.client.username;
  const [showGifPicker, setShowGifPicker] = useState(false);

  const handleGifSelect = (gifUrl) => {
    setReplyContent(prev => `${prev}<img src="${gifUrl}" class="post-gif" />`);
    setShowGifPicker(false);
  };

  useEffect(() => {
    if (room) {
      const likesUnsubscribe = room.collection('comment_like')
        .filter({ comment_id: comment.id })
        .subscribe(setLikes);

      const dislikesUnsubscribe = room.collection('comment_dislike')
        .filter({ comment_id: comment.id })
        .subscribe(setDislikes);

      const repliesUnsubscribe = room.collection('post_comment')
        .filter({ parent_comment_id: comment.id })
        .subscribe(replies => {
          setReplies(replies.sort((a, b) =>
            new Date(a.timestamp) - new Date(b.timestamp)
          ));
        });

      return () => {
        likesUnsubscribe();
        dislikesUnsubscribe();
        repliesUnsubscribe();
      };
    }
  }, [room, comment.id]);

  const handleLike = async () => {
    if (currentUsername === comment.username) {
      alert("You cannot like your own comments");
      return;
    }

    const existing = likes.find(like => like.username === currentUsername);
    if (existing) {
      await room.collection('comment_like').delete(existing.id);
    } else {
      await room.collection('comment_like').create({
        comment_id: comment.id,
        username: currentUsername,
        timestamp: new Date().toISOString()
      });
      const existingDislike = dislikes.find(dislike =>
        dislike.username === currentUsername
      );
      if (existingDislike) {
        await room.collection('comment_dislike').delete(existingDislike.id);
      }
    }
  };

  const handleDislike = async () => {
    if (currentUsername === comment.username) {
      alert("You cannot dislike your own comments");
      return;
    }

    const existing = dislikes.find(dislike =>
      dislike.username === currentUsername
    );
    if (existing) {
      await room.collection('comment_dislike').delete(existing.id);
    } else {
      await room.collection('comment_dislike').create({
        comment_id: comment.id,
        username: currentUsername,
        timestamp: new Date().toISOString()
      });
      const existingLike = likes.find(like =>
        like.username === currentUsername
      );
      if (existingLike) {
        await room.collection('comment_like').delete(existingLike.id);
      }
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyContent.trim()) return;

    await room.collection('post_comment').create({
      post_id: postId,
      parent_comment_id: comment.id,
      content: DOMPurify.sanitize(replyContent),
      timestamp: new Date().toISOString(),
      username: currentUsername
    });

    setReplyContent('');
    setShowReplyForm(false);
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this comment?')) {
      await room.collection('post_comment').delete(comment.id);
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const isLiked = likes.find(like => like.username === currentUsername);
  const isDisliked = dislikes.find(dislike =>
    dislike.username === currentUsername
  );

  return (
    <div className="comment">
      <div className="comment-header">
        <img
          src={`https://images.websim.ai/avatar/${comment.username}`}
          className="avatar small"
          alt={comment.username}
        />
        <span className="username rainbow-text">
          {comment.username}
          <span className={getKarmaBadgeClass(userKarma)} title="Karma">
            {userKarma} ★
          </span>
        </span>
        <span className="timestamp">{formatTimestamp(comment.timestamp)}</span>
        {comment.username === currentUsername && (
          <button
            onClick={handleDelete}
            className="delete-button small"
            title="Delete comment"
          >
            🗑️
          </button>
        )}
      </div>
      <div className="comment-content">{comment.content}</div>

      <div className="comment-actions">
        <button
          className={`comment-action-button ${isLiked ? 'active' : ''}`}
          onClick={handleLike}
        >
          👍 {likes.length}
        </button>
        <button
          className={`comment-action-button ${isDisliked ? 'active' : ''}`}
          onClick={handleDislike}
        >
          👎 {dislikes.length}
        </button>
        <button
          className="comment-action-button"
          onClick={() => setShowReplyForm(!showReplyForm)}
        >
          💬 Reply {replies.length > 0 && `(${replies.length})`}
        </button>
      </div>

      {showReplyForm && (
        <form onSubmit={handleReply} className="reply-form">
          <div className="reply-input-container">
            <input
              type="text"
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              placeholder="Write a reply..."
              className="reply-input"
            />
            <div className="reply-buttons">
              <button
                type="button"
                onClick={() => setShowGifPicker(!showGifPicker)}
                className="gif-picker-button"
              >
                🎬 GIF
              </button>
              <button type="submit" className="reply-button">Reply</button>
            </div>
            {showGifPicker && <GiphyPicker onSelect={handleGifSelect} onClose={() => setShowGifPicker(false)} />}
          </div>
        </form>
      )}

      {replies.length > 0 && (
        <div className="comment-replies">
          {replies.map(reply => (
            <Comment
              key={reply.id}
              comment={reply}
              postId={postId}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const Post = ({ post }) => {
  const room = useRoom();
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [likes, setLikes] = useState([]);
  const [dislikes, setDislikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [isUserFriend, setIsUserFriend] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const currentUsername = room.party.client.username;
  const { isFriend, addFriend } = useFriends();
  const { getUserKarma, isUserShadowbanned } = useKarma();
  const userKarma = getUserKarma(post.username) || 0;

  useEffect(() => {
    if (room) {
      const likesUnsubscribe = room.collection('post_like')
        .filter({ post_id: post.id })
        .subscribe(setLikes);

      const dislikesUnsubscribe = room.collection('post_dislike')
        .filter({ post_id: post.id })
        .subscribe(setDislikes);

      const commentsUnsubscribe = room.collection('post_comment')
        .filter({ post_id: post.id, parent_comment_id: null })
        .subscribe(comments => {
          setComments(comments.sort((a, b) =>
            new Date(a.timestamp) - new Date(b.timestamp)
          ));
        });

      return () => {
        likesUnsubscribe();
        dislikesUnsubscribe();
        commentsUnsubscribe();
      };
    }
  }, [room, post.id]);

  useEffect(() => {
    setIsUserFriend(isFriend(post.username));
  }, [post.username, isFriend]);

  const canInteract = () => {
    if (currentUsername === 'Rick_Deckard') return true;
    if (isUserShadowbanned(currentUsername)) return false;
    if (isUserShadowbanned(post.username)) return false;
    return true;
  };

  const handleAddFriend = async () => {
    try {
      await addFriend(post.username);
      alert('Friend request sent!');
    } catch (error) {
      alert(error.message);
    }
  };

  const handleLike = async () => {
    if (!canInteract()) {
      alert("Interaction restricted due to account status");
      return;
    }

    if (currentUsername === post.username) {
      alert("You cannot like your own posts");
      return;
    }

    const existing = likes.find(like => like.username === currentUsername);
    if (existing) {
      await room.collection('post_like').delete(existing.id);
    } else {
      await room.collection('post_like').create({
        post_id: post.id,
        username: currentUsername
      });
      const existingDislike = dislikes.find(dislike =>
        dislike.username === currentUsername
      );
      if (existingDislike) {
        await room.collection('post_dislike').delete(existingDislike.id);
      }
    }
  };

  const handleDislike = async () => {
    if (!canInteract()) {
      alert("Interaction restricted due to account status");
      return;
    }

    if (currentUsername === post.username) {
      alert("You cannot dislike your own posts");
      return;
    }

    const existing = dislikes.find(dislike =>
      dislike.username === currentUsername
    );
    if (existing) {
      await room.collection('post_dislike').delete(existing.id);
    } else {
      await room.collection('post_dislike').create({
        post_id: post.id,
        username: currentUsername
      });
      const existingLike = likes.find(like =>
        like.username === currentUsername
      );
      if (existingLike) {
        await room.collection('post_like').delete(existingLike.id);
      }
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    
    if (!canInteract()) {
      alert("Interaction restricted due to account status");
      return;
    }

    if (!newComment.trim()) return;

    await room.collection('post_comment').create({
      post_id: post.id,
      parent_comment_id: null,
      content: DOMPurify.sanitize(newComment),
      timestamp: new Date().toISOString(),
      username: currentUsername
    });

    setNewComment('');
  };

  const handleDeletePost = async () => {
    if (confirm('Are you sure you want to delete this post?')) {
      await room.collection('wall_post').delete(post.id);
    }
  };

  const handleEdit = async () => {
    try {
      await room.collection('wall_post').update(post.id, {
        content: DOMPurify.sanitize(editContent),
        edited_at: new Date().toISOString()
      });
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating post:', error);
      alert('Failed to update post');
    }
  };

  const handleCancelEdit = () => {
    setEditContent(post.content);
    setIsEditing(false);
  };

  const renderContent = (content) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return content.replace(urlRegex, (url) => {
      if (url.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
        return `<img src="${url}" class="post-image" alt="Shared image" />`;
      }
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
    });
  };

  const renderImages = (imageUrls) => {
    if (!imageUrls || imageUrls.length === 0) return null;

    return (
      <div className={`image-grid grid-${imageUrls.length}`}>
        {imageUrls.map((url, index) => (
          <img
            key={index}
            src={url}
            alt={`Posted content ${index + 1}`}
            className="post-image"
          />
        ))}
      </div>
    );
  };

  const renderVideos = (videoUrls) => {
    if (!videoUrls || videoUrls.length === 0) return null;

    return (
      <div className={`video-grid grid-${videoUrls.length}`}>
        {videoUrls.map((url, index) => (
          <video
            key={index}
            controls
            className="post-video"
          >
            <source src={url} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        ))}
      </div>
    );
  };

  const renderGifs = (gifUrls) => {
    if (!gifUrls || gifUrls.length === 0) return null;

    return (
      <div className="gif-grid">
        {gifUrls.map((url, index) => (
          <div key={index} className="gif-item">
            <img
              src={url}
              alt={`GIF ${index + 1}`}
              className="post-gif"
            />
            <span className="gif-label">GIF</span>
          </div>
        ))}
      </div>
    );
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const isLiked = likes.find(like => like.username === currentUsername);
  const isDisliked = dislikes.find(dislike =>
    dislike.username === currentUsername
  );

  return (
    <div className={`wall-post ${isUserShadowbanned(post.username) ? 'shadowbanned' : ''}`}>
      <div className="post-header">
        <img
          src={`https://images.websim.ai/avatar/${post.username}`}
          className="avatar"
          alt={post.username}
        />
        <span className="username rainbow-text">
          {post.username}
          {userKarma >= 5 && (
            <span className="verified-badge rainbow-text" title="Verified">
              ✔️
            </span>
          )}
          <span className={getKarmaBadgeClass(userKarma)} title="Karma">
            {userKarma} ★
          </span>
        </span>
        <span className="timestamp">
          {formatTimestamp(post.timestamp)}
          {post.edited_at && (
            <span className="edited-indicator" title={formatTimestamp(post.edited_at)}>
              (edited)
            </span>
          )}
        </span>
        {room.party.client.username === 'Rick_Deckard' && isUserShadowbanned(post.username) && (
          <span className="shadowban-indicator" title="User is shadowbanned">
            🚫
          </span>
        )}
        {post.username !== currentUsername && !isUserFriend && (
          <button
            onClick={handleAddFriend}
            className="add-friend-button"
            title="Add friend"
          >
            👥
          </button>
        )}
        {isUserFriend && (
          <span className="friend-badge" title="Friend">
            ⭐️
          </span>
        )}
        {post.username === currentUsername && (
          <div className="post-actions-dropdown">
            <button
              onClick={() => setIsEditing(true)}
              className="edit-button"
              title="Edit post"
            >
              ✏️
            </button>
            <button
              onClick={handleDeletePost}
              className="delete-button"
              title="Delete post"
            >
              🗑️
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="edit-post-form">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="edit-post-input"
          />
          <div className="edit-post-actions">
            <button onClick={handleEdit} className="save-edit-button">
              Save
            </button>
            <button onClick={handleCancelEdit} className="cancel-edit-button">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            className="post-content"
            dangerouslySetInnerHTML={{
              __html: renderContent(post.content)
            }}
          />

          {post.image_urls && renderImages(post.image_urls)}
          {post.video_urls && renderVideos(post.video_urls)}
          {post.gif_urls && renderGifs(post.gif_urls)}
        </>
      )}

      {canInteract() && (
        <div className="post-actions">
          <button
            className={`action-button ${isLiked ? 'active' : ''}`}
            onClick={handleLike}
          >
            👍 {likes.length}
          </button>
          <button
            className={`action-button ${isDisliked ? 'active' : ''}`}
            onClick={handleDislike}
          >
            👎 {dislikes.length}
          </button>
          <button
            className="action-button"
            onClick={() => setShowComments(!showComments)}
          >
            💬 {comments.length}
          </button>
        </div>
      )}

      {showComments && (
        <div className="comments-section">
          <form onSubmit={handleComment} className="comment-form">
            <input
              type="text"
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="comment-input"
            />
            <button type="submit" className="comment-button">Send</button>
          </form>

          <div className="comments-list">
            {comments.map(comment => (
              <Comment
                key={comment.id}
                comment={comment}
                postId={post.id}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

window.Post = Post;