const React = window.React;
const { useState } = React;

const GiphyPicker = ({ onSelect, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [gifs, setGifs] = useState([]);
  const GIPHY_API_KEY = 'xUsME9tSYCfqvfn5IXC5Wq2y0j3dLnTs';

  const searchGifs = async (query) => {
    try {
      const response = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${query}&limit=12&rating=pg-13`
      );
      const { data } = await response.json();
      setGifs(data.map(gif => ({
        id: gif.id,
        url: gif.images.fixed_height.url, 
        preview: gif.images.preview_gif.url,
        title: gif.title
      })));
    } catch (error) {
      console.error('Giphy API error:', error);
      alert('Error loading GIFs. Please try again.');
    }
  };

  return (
    <div className="giphy-picker">
      <div className="giphy-header">
        <span className="rainbow-text">🎬 GIF Search</span>
        <button 
          className="giphy-close" 
          onClick={onClose}
          aria-label="Close GIF picker"
        >
          ×
        </button>
      </div>
      <div className="giphy-search-box">
        <input
          type="text"
          placeholder="Search GIFs..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            searchGifs(e.target.value);
          }}
          className="giphy-search-input"
        />
        <button 
          className="giphy-search-clear"
          onClick={() => setSearchTerm('')}
        >
          ✕
        </button>
      </div>
      <div className="giphy-results-grid">
        {gifs.map((gif) => (
          <div 
            key={gif.id} 
            className="giphy-result-item"
            onClick={() => {
              onSelect(gif.url);
              onClose();
            }}
          >
            <img
              className="giphy-result-thumb"
              src={gif.preview}
              alt={gif.title}
              loading="lazy"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

window.GiphyPicker = GiphyPicker;