const React = window.React;
const { useState, useEffect } = React;
const { useKarma } = window;
const { useRoom } = window;

const UserRankings = () => {
  const room = useRoom();
  const { getUserKarma } = useKarma();
  const [userRankings, setUserRankings] = useState([]);

  useEffect(() => {
    if (room) {
      // Get all unique users who have posted
      const unsubscribe = room.collection('wall_post').subscribe(posts => {
        const uniqueUsers = [...new Set(posts.map(post => post.username))];
        
        // Get karma for each user and sort
        const rankings = uniqueUsers
          .map(username => ({
            username,
            karma: getUserKarma(username)
          }))
          .sort((a, b) => b.karma - a.karma);
          
        setUserRankings(rankings);
      });

      return () => unsubscribe();
    }
  }, [room, getUserKarma]);

  const getKarmaClass = (karma) => {
    if (karma >= 50) return 'karma-high';
    if (karma <= -50) return 'karma-low';
    return 'karma-normal';
  };

  return (
    <div className="user-rankings">
      <h2 className="rainbow-text">⭐️ User Rankings</h2>
      <div className="rankings-list">
        {userRankings.map((user, index) => (
          <div key={user.username} className="ranking-item">
            <span className="rank">#{index + 1}</span>
            <img
              src={`https://images.websim.ai/avatar/${user.username}`}
              className="avatar"
              alt={user.username}
            />
            <span className="username rainbow-text">{user.username}</span>
            <span className={`karma ${getKarmaClass(user.karma)}`}>
              {user.karma} ★
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

window.UserRankings = UserRankings;