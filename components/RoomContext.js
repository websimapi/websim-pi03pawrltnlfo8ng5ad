const React = window.React;
const { createContext, useContext, useState, useEffect } = React;

const RoomContext = createContext();

const RoomProvider = ({ children }) => {
  const [room, setRoom] = useState(null);

  useEffect(() => {
    const newRoom = new WebsimSocket();
    setRoom(newRoom);

    return () => {
      // If necessary, clean up WebsimSocket instance here
      // newRoom.disconnect();
    };
  }, []);

  if (!room) {
    return null; // or a loading indicator
  }

  return (
    <RoomContext.Provider value={room}>
      {children}
    </RoomContext.Provider>
  );
};

const useRoom = () => {
  const context = useContext(RoomContext);
  if (!context) {
    throw new Error('useRoom must be used within a RoomProvider');
  }
  return context;
};

window.RoomProvider = RoomProvider;
window.useRoom = useRoom;