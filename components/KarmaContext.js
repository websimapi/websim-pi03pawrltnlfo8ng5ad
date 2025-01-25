const React = window.React;
const { createContext, useContext, useState, useEffect } = React;
const { useRoom } = window;

const KarmaContext = createContext();

const KarmaProvider = ({ children }) => {
  const room = useRoom();
  const [karmaMap, setKarmaMap] = useState({});
  const [shadowbannedUsers, setShadowbannedUsers] = useState(new Set());

  useEffect(() => {
    const checkForShadowban = (username, karma, dislikes) => {
      const shouldBeShadowbanned = karma <= -12 || dislikes >= 10;
      
      if (shouldBeShadowbanned) {
        setShadowbannedUsers(prev => new Set([...prev, username]));
        // Create moderation record
        room.collection('moderation').create({
          username,
          type: 'shadowban',
          reason: karma <= -12 ? 'low_karma' : 'mass_dislikes',
          timestamp: new Date().toISOString()
        });
      }
    };

    const updateAllUserKarma = async () => {
      try {
        // Get all posts
        const allPosts = await room.collection('wall_post').getList();
        const userKarmaMap = {};
        const userDislikeMap = {};

        // Fetch all likes and dislikes once
        const [allLikes, allDislikes] = await Promise.all([
          room.collection('post_like').getList(),
          room.collection('post_dislike').getList()
        ]);

        // Organize likes and dislikes by post_id
        const likesByPost = {};
        const dislikesByPost = {};
        allLikes.forEach(like => {
          if (!likesByPost[like.post_id]) likesByPost[like.post_id] = [];
          likesByPost[like.post_id].push(like);
        });
        allDislikes.forEach(dislike => {
          if (!dislikesByPost[dislike.post_id]) dislikesByPost[dislike.post_id] = [];
          dislikesByPost[dislike.post_id].push(dislike);
        });

        // Calculate karma for each user
        for (const post of allPosts) {
          const { id: postId, username: postAuthor } = post;

          if (!userKarmaMap[postAuthor]) {
            userKarmaMap[postAuthor] = 0;
          }
          if (!userDislikeMap[postAuthor]) {
            userDislikeMap[postAuthor] = 0;
          }

          const postLikes = likesByPost[postId] || [];
          const postDislikes = dislikesByPost[postId] || [];

          // Filter out self-likes and self-dislikes
          const validLikes = postLikes.filter(like => like.username !== postAuthor);
          const validDislikes = postDislikes.filter(dislike => dislike.username !== postAuthor);

          userDislikeMap[postAuthor] += validDislikes.length;

          // Calculate karma for the post
          const postKarma = (validLikes.length * 0.2) - (validDislikes.length * 0.3);
          userKarmaMap[postAuthor] += postKarma;

          // Check for shadowban conditions
          checkForShadowban(postAuthor, userKarmaMap[postAuthor], userDislikeMap[postAuthor]);
        }

        // Clamp the karma values
        const finalKarmaMap = {};
        for (const [username, karmaValue] of Object.entries(userKarmaMap)) {
          const clampedKarma = Math.min(Math.max(Math.round(karmaValue * 10) / 10, -1026), 1026);
          finalKarmaMap[username] = clampedKarma;
        }

        setKarmaMap(finalKarmaMap);
      } catch (error) {
        console.error('Error updating karma:', error);
      }
    };

    if (room) {
      const unsubscribeLikes = room.collection('post_like').subscribe(() => {
        updateAllUserKarma();
      });
      const unsubscribeDislikes = room.collection('post_dislike').subscribe(() => {
        updateAllUserKarma();
      });
      const unsubscribePosts = room.collection('wall_post').subscribe(() => {
        updateAllUserKarma();
      });

      // Initial karma calculation
      updateAllUserKarma();

      return () => {
        unsubscribeLikes();
        unsubscribeDislikes();
        unsubscribePosts();
      };
    }
  }, [room]);

  const getUserKarma = (username) => karmaMap[username] || 0;
  const isUserShadowbanned = (username) => shadowbannedUsers.has(username);

  const value = {
    getUserKarma,
    isUserShadowbanned
  };

  return (
    <KarmaContext.Provider value={value}>
      {children}
    </KarmaContext.Provider>
  );
};

const useKarma = () => {
  const context = useContext(KarmaContext);
  if (!context) {
    throw new Error('useKarma must be used within a KarmaProvider');
  }
  return context;
};

window.KarmaProvider = KarmaProvider;
window.useKarma = useKarma;