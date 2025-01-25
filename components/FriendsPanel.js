const React = window.React;
const { useFriends } = window;

const FriendsPanel = () => {
  const { 
    friendRequests, 
    getFriendsList, 
    acceptRequest, 
    denyRequest, 
    removeFriend 
  } = useFriends();

  const friends = getFriendsList();

  return (
    <div className="friends-panel">
      <div className="friends-section">
        <h3 className="rainbow-text">Friend Requests ({friendRequests.length})</h3>
        {friendRequests.map(request => (
          <div key={request.id} className="friend-request">
            <img 
              src={`https://images.websim.ai/avatar/${request.from_username}`}
              className="avatar"
              alt={request.from_username} 
            />
            <span className="username rainbow-text">{request.from_username}</span>
            <div className="request-actions">
              <button 
                onClick={() => acceptRequest(request)}
                className="accept-button"
              >
                ✓
              </button>
              <button 
                onClick={() => denyRequest(request)}
                className="deny-button"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="friends-list">
        <h3 className="rainbow-text">Friends ({friends.length})</h3>
        {friends.map(friend => (
          <div key={friend.id} className="friend-item">
            <img 
              src={`https://images.websim.ai/avatar/${friend.friendUsername}`}
              className="avatar"
              alt={friend.friendUsername} 
            />
            <span className="username rainbow-text">{friend.friendUsername}</span>
            <button 
              onClick={() => removeFriend(friend)}
              className="remove-friend-button"
              title="Remove friend"
            >
              🗑️
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

window.FriendsPanel = FriendsPanel;