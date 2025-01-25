const React = window.React;
const { createContext, useContext, useState, useEffect } = React;
const { useRoom } = window;

// Create a context for friend-related data
const FriendsContext = createContext();

const FriendsProvider = ({ children }) => {
  const room = useRoom();
  const [friendRequests, setFriendRequests] = useState([]);
  const [friendships, setFriendships] = useState([]);
  const currentUsername = room.party.client.username || 'Guest';

  // Subscribe to friend requests
  useEffect(() => {
    if (room) {
      const unsubscribe = room.collection('friend_request')
        .filter({ to_username: currentUsername })
        .subscribe(requests => {
          setFriendRequests(requests);
        });
      return () => unsubscribe();
    }
  }, [room, currentUsername]);

  // Subscribe to friendships
  useEffect(() => {
    if (room) {
      const unsubscribe = room.collection('friendship')
        .subscribe(ships => {
          const myFriendships = ships.filter(ship => 
            ship.user1 === currentUsername || ship.user2 === currentUsername
          );
          setFriendships(myFriendships);
        });
      return () => unsubscribe();
    }
  }, [room, currentUsername]);

  const isFriend = (username) => {
    return friendships.some(f => 
      (f.user1 === currentUsername && f.user2 === username) ||
      (f.user2 === currentUsername && f.user1 === username)
    );
  };

  const hasPendingRequest = async (targetUsername) => {
    const sentRequests = await room.collection('friend_request')
      .filter({ from_username: currentUsername, to_username: targetUsername })
      .getList();
    const receivedRequests = await room.collection('friend_request')
      .filter({ from_username: targetUsername, to_username: currentUsername })
      .getList();
    return sentRequests.length > 0 || receivedRequests.length > 0;
  };

  const addFriend = async (targetUsername) => {
    try {
      // Check if already friends
      if (isFriend(targetUsername)) {
        throw new Error('Already friends with this user');
      }

      // Check for existing requests
      if (await hasPendingRequest(targetUsername)) {
        throw new Error('Friend request already exists');
      }

      // Create new request
      await room.collection('friend_request').create({
        from_username: currentUsername,
        to_username: targetUsername,
        timestamp: new Date().toISOString()
      });

      return true;
    } catch (error) {
      console.error('Error adding friend:', error);
      throw error;
    }
  };

  const acceptRequest = async (request) => {
    try {
      // Create friendship
      await room.collection('friendship').create({
        user1: request.to_username, // current user
        user2: request.from_username, // requesting user
        timestamp: new Date().toISOString()
      });
      
      // Delete the request
      await room.collection('friend_request').delete(request.id);
      
      return true;
    } catch (error) {
      console.error('Error accepting friend request:', error);
      throw error;
    }
  };

  const denyRequest = async (request) => {
    try {
      await room.collection('friend_request').delete(request.id);
      return true;
    } catch (error) {
      console.error('Error denying friend request:', error);
      throw error;
    }
  };

  const removeFriend = async (friendship) => {
    try {
      await room.collection('friendship').delete(friendship.id);
      return true;
    } catch (error) {
      console.error('Error removing friend:', error);
      throw error;
    }
  };

  const getFriendsList = () => {
    return friendships.map(friendship => ({
      ...friendship,
      friendUsername: friendship.user1 === currentUsername 
        ? friendship.user2 
        : friendship.user1
    }));
  };

  const value = {
    friendRequests,
    friendships,
    isFriend,
    addFriend,
    acceptRequest,
    denyRequest,
    removeFriend,
    getFriendsList,
    currentUsername
  };

  return (
    <FriendsContext.Provider value={value}>
      {children}
    </FriendsContext.Provider>
  );
};

// Custom hook to use friends context
const useFriends = () => {
  const context = useContext(FriendsContext);
  if (!context) {
    throw new Error('useFriends must be used within a FriendsProvider');
  }
  return context;
};

window.FriendsContext = FriendsContext;
window.FriendsProvider = FriendsProvider;
window.useFriends = useFriends;