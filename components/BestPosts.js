const React = window.React;
const { useState, useEffect, useMemo } = React;
const Post = window.Post;
const { useRoom } = window;

const calculatePostScore = (post, likes, dislikes) => {
  const postLikes = likes.filter(like => like.post_id === post.id);
  const postDislikes = dislikes.filter(dislike => dislike.post_id === post.id);
  return (postLikes.length * 0.2) - (postDislikes.length * 0.3);
};

const BestPosts = () => {
  const room = useRoom();
  const [allPosts, setAllPosts] = useState([]);
  const [likes, setLikes] = useState([]);
  const [dislikes, setDislikes] = useState([]);

  // Subscribe to all posts
  useEffect(() => {
    if (room) {
      const unsubscribe = room.collection('wall_post').subscribe(posts => {
        setAllPosts(posts);
      });
      return () => unsubscribe();
    }
  }, [room]);

  // Subscribe to likes and dislikes
  useEffect(() => {
    if (room) {
      const likesUnsub = room.collection('post_like').subscribe(setLikes);
      const dislikesUnsub = room.collection('post_dislike').subscribe(setDislikes);
      return () => {
        likesUnsub();
        dislikesUnsub();
      };
    }
  }, [room]);

  const bestPosts = useMemo(() => {
    const scoredPosts = allPosts.map(post => ({
      ...post,
      score: calculatePostScore(post, likes, dislikes)
    }));

    return scoredPosts
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }, [allPosts, likes, dislikes]);

  return (
    <div className="best-posts">
      <h2 className="rainbow-text">🏆 All-Time Best Posts</h2>
      <div className="posts">
        {bestPosts.map(post => (
          <Post key={post.id} post={post} />
        ))}
        {bestPosts.length === 0 && (
          <div className="no-posts">
            No popular posts yet. Be the first to make an impact!
          </div>
        )}
      </div>
    </div>
  );
};

window.BestPosts = BestPosts;