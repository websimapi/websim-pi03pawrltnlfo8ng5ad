const React = window.React;
const { useState, useEffect } = React;
const { useRoom } = window;
const JSZip = window.JSZip;
const DOMPurify = window.DOMPurify;

const applySkinToDocument = (css, js) => {
  const existingSkin = document.getElementById('custom-skin');
  if (existingSkin) existingSkin.remove();
  
  const existingScript = document.getElementById('custom-skin-js');
  if (existingScript) existingScript.remove();

  const styleTag = document.createElement('style');
  styleTag.id = 'custom-skin';
  styleTag.innerHTML = css;
  document.head.appendChild(styleTag);

  if (js) {
    try {
      const scriptTag = document.createElement('script');
      scriptTag.id = 'custom-skin-js';
      scriptTag.textContent = `(() => { ${js} \n//# sourceURL=user-skin.js })()`;
      document.body.appendChild(scriptTag);
    } catch (e) {
      console.error('Error applying skin JS:', e);
    }
  }
};

const parseSkinFiles = async (cssFile, htmlFile, jsFile) => {
  const readAsText = file => {
    if (!file) return Promise.resolve('');
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  };

  return {
    css: await readAsText(cssFile),
    html: await readAsText(htmlFile),
    js: await readAsText(jsFile)
  };
};

const createSkinPackage = async (css, html = '', js = '') => {
  const zip = new JSZip();
  zip.file("styles.css", css);
  if (html) zip.file("skin.html", html);
  if (js) zip.file("skin.js", js);
  return zip.generateAsync({ type: "blob" });
};

const DEFAULT_SKINS = [{
  id: 'default-dark',
  title: 'Original Dark',
  author: 'System',
  description: 'The classic dark theme with cyberpunk accents and gradient animations',
  css: `:root {
    --bg-color: #1a1a1a;
    --text-color: #ffffff;
    --accent-1: #63ddc8;
    --accent-2: #ffd863;
    --accent-3: #7fc9ff;
    --accent-4: #ffc4d8;
    --card-bg: rgba(255,255,255,0.03);
    --border-color: rgba(255,255,255,0.1);
  }
  
  body::before {
    background: 
      url('/websimplus.webp') repeat,
      url('/websimplus.png') repeat;
    opacity: 0.05;
  }`,
  html: '',
  js: '',
  download_url: null,
  preview_url: null,
},{
  id: 'light-mode',
  title: 'Light Mode',
  author: 'System',
  description: 'Clean light theme with soft shadows and high contrast',
  css: `:root {
    --bg-color: #f5f6fa;
    --text-color: #2d3436;
    --accent-1: #0984e3;
    --accent-2: #d63031;
    --accent-3: #00b894;
    --accent-4: #fdcb6e;
    --card-bg: rgba(0,0,0,0.03);
    --border-color: rgba(0,0,0,0.1);
  }

  body::before {
    opacity: 0.03;
    filter: invert(1);
  }`,
  html: '',
  js: '',
  download_url: null,
  preview_url: null,
},{
  id: 'rainbow-mode',
  title: 'Rainbow Mode',
  author: 'System',
  description: 'Dynamic gradients and color cycling effects',
  css: `:root {
    --bg-color: #000;
    --text-color: #fff;
    --accent-1: #ff006e;
    --accent-2: #fb5607;
    --accent-3: #8338ec;
    --accent-4: #3a86ff;
    --card-bg: linear-gradient(45deg, #ff006e20, #3a86ff20);
    --border-color: rgba(255,255,255,0.2);
  }

  body::before {
    opacity: 0.1;
    animation: rainbowBackground 20s linear infinite;
  }

  @keyframes rainbowBackground {
    0% { filter: hue-rotate(0deg); }
    100% { filter: hue-rotate(360deg); }
  }`,
  html: '',
  js: '',
  download_url: null,
  preview_url: null,
}];

const SkinsPanel = () => {
  const room = useRoom();
  const [skins, setSkins] = useState(DEFAULT_SKINS);
  const [newSkin, setNewSkin] = useState({
    title: '',
    description: '',
    assets: null,
    preview: null,
    html: null,
    css: null,
    js: null
  });
  const [uploadState, setUploadState] = useState('idle');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const currentUser = room?.party.client;

  const safeApplySkin = (skin) => {
    try {
      handleApply(skin);
    } catch (error) {
      console.error('Skin application failed:', error);
      alert(`Skin application failed: ${error.message}`);
    }
  };

  const handleApply = async (skin) => {
    try {
      if (skin.download_url) {
        const response = await fetch(skin.download_url);
        if (!response.ok) throw new Error('Failed to download skin');
        
        const zipBlob = await response.blob();
        const zip = await JSZip.loadAsync(zipBlob);
        
        const cssFile = zip.files['styles.css'];
        if (!cssFile) throw new Error('CSS file missing in skin package');
        
        const [css, html, js] = await Promise.all([
          cssFile.async('text'),
          zip.files['skin.html']?.async('text') || Promise.resolve(''),
          zip.files['skin.js']?.async('text') || Promise.resolve('')
        ]);

        applySkinToDocument(css, js);
      } else {
        applySkinToDocument(skin.css, skin.js);
      }
    } catch (error) {
      console.error('Error applying skin:', error);
      alert(`Could not apply skin: ${error.message}`);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!currentUser?.username) {
      alert('You must be logged in to upload skins!');
      return;
    }

    setUploadState('uploading');
    
    try {
      if (!newSkin.css) throw new Error('CSS file is required');
      
      const { css, html, js } = await parseSkinFiles(
        newSkin.css, 
        newSkin.html, 
        newSkin.js
      );

      const zip = new JSZip();
      zip.file("styles.css", css);
      if (html) zip.file("skin.html", html);
      if (js) zip.file("skin.js", js);

      const content = await zip.generateAsync({ type: "blob" });
      const skinUrl = await websim.upload(content);

      await room.collection('skin').create({
        title: DOMPurify.sanitize(newSkin.title.substring(0, 50)),
        description: DOMPurify.sanitize(newSkin.description.substring(0, 200)),
        author: currentUser.username,
        download_url: skinUrl,
        preview_url: newSkin.preview || '',
        timestamp: new Date().toISOString(),
        upvotes: []
      });

      const updatedSkins = await room.collection('skin').getList();
      setSkins([...DEFAULT_SKINS, ...updatedSkins]);

      setNewSkin({ 
        title: '', 
        description: '', 
        assets: null, 
        preview: null, 
        html: null, 
        css: null, 
        js: null 
      });
      
      setUploadState('success');
      setTimeout(() => setUploadState('idle'), 2000);
    } catch (error) {
      console.error('Upload failed:', error);
      setUploadState('error');
      alert(`Upload failed: ${error.message}`);
      setTimeout(() => setUploadState('idle'), 3000);
    }
  };

  const handlePreviewUpload = async (file) => {
    const url = await websim.upload(file);
    setNewSkin(prev => ({ ...prev, preview: url }));
  };

  const filteredSkins = skins.filter(skin =>
    skin.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    skin.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDownload = (skin) => {
    const link = document.createElement('a');
    link.href = skin.download_url;
    link.download = `${skin.title.replace(/[^a-z0-9]/gi, '_')}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    if (!room) return;
    
    const loadSkins = async () => {
      const communitySkins = await room.collection('skin').getList();
      setSkins([...DEFAULT_SKINS, ...communitySkins]);
    };

    loadSkins();
    return room.collection('skin').subscribe(communitySkins => {
      setSkins([...DEFAULT_SKINS, ...communitySkins]);
    });
  }, [room]);

  const guideContent = (
    <div className="guide-content">
      <h3>🌟 Skin Creation Guide</h3>
      
      <pre><code>{`/* Base Theme Variables */
:root {
  /* Main interface colors */
  --bg-color: #1a1a1a;       /* Primary background color */
  --text-color: #ffffff;     /* Main text color */
  
  /* Accent brand colors */
  --accent-1: #63ddc8;       /* Primary brand color (buttons, highlights) */
  --accent-2: #ffd863;       /* Secondary brand color */
  --accent-3: #7fc9ff;       /* Tertiary color (links, subtle elements) */
  --accent-4: #ffc4d8;       /* Quarternary (special cases) */
  
  /* Component styling */
  --card-bg: rgba(255,255,255,0.03); /* Post/card backgrounds */
  --border-color: rgba(255,255,255,0.1); /* Border colors */
}`}</code></pre>

      <pre><code>{`/* Advanced Theme Example: Retro ANSI */
:root {
  --bg-color: #000;
  --text-color: #0f0;
  --accent-1: #f0f;
  --accent-2: #0ff;
  
  /* CRT Screen Effect */
  background: radial-gradient(
    ellipse at center,
    rgba(11, 90, 16, 0.2) 0%,
    rgba(0, 0, 0, 0.9) 100%
  );
}

/* Scanline Animation */
body::after {
  content: "";
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.15) 0px,
    rgba(0, 0, 0, 0.15) 1px,
    transparent 1px,
    transparent 2px
  );
  pointer-events: none;
  animation: scan 4s linear infinite;
}`}</code></pre>

      <pre><code>{`// Interactive JS Example
document.addEventListener('mousemove', (e) => {
  const hue = (e.clientX/window.innerWidth)*360;
  document.documentElement.style.setProperty(
    '--accent-1', 
    \`hsl(\${hue}, 80%, 50%)\`
  );
});`}</code></pre>
    </div>
  );

  return (
    <div className="skins-panel">
      <div className="skin-marketplace">
        <div className="skins-header">
          <h2 className="rainbow-text">🎨 Skin Studio</h2>
          <div className="controls">
            <input
              type="text"
              placeholder="Search skins..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button onClick={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}>
              {viewMode === 'grid' ? '☷ List' : '☰ Grid'}
            </button>
          </div>
        </div>

        <div className="creation-guide">
          <details>
            <summary>📘 How to Create Skins</summary>
            {guideContent}
          </details>
        </div>

        <form onSubmit={handleUpload} className="skin-upload-form">
          <div className="form-section">
            <label>
              Skin Title:
              <input
                type="text"
                value={newSkin.title}
                onChange={(e) => setNewSkin({...newSkin, title: e.target.value})}
                placeholder="Cyberpunk Neon Theme"
                required
              />
            </label>
            
            <label>
              Description:
              <textarea
                value={newSkin.description}
                onChange={(e) => setNewSkin({...newSkin, description: e.target.value})}
                placeholder="Describe your skin's features and inspirations..."
                required
              />
            </label>
          </div>

          <div className="form-section">
            <div className="file-uploads">
              <label className="file-upload-card required">
                <span className="emoji">🎨</span>
                CSS File (Required)
                <input type="file" onChange={e => setNewSkin({...newSkin, css: e.target.files[0]})} 
                       accept=".css" required />
                {newSkin.css && <div className="file-status">✅</div>}
              </label>
              
              <label className="file-upload-card">
                <span className="emoji">📄</span>
                HTML File (Optional)
                <input type="file" onChange={e => setNewSkin({...newSkin, html: e.target.files[0]})}
                       accept=".html" />
                {newSkin.html && <div className="file-status">✅</div>}
              </label>
              
              <label className="file-upload-card">
                <span className="emoji">⚡</span>
                JS File (Optional)
                <input type="file" onChange={e => setNewSkin({...newSkin, js: e.target.files[0]})}
                       accept=".js" />
                {newSkin.js && <div className="file-status">✅</div>}
              </label>
            </div>
            
            <label className="preview-upload">
              Preview Image (optional):
              <input type="file" accept="image/*" 
                     onChange={e => handlePreviewUpload(e.target.files[0])} />
              {newSkin.preview && (
                <img src={newSkin.preview} className="preview-image" alt="Skin preview" />
              )}
            </label>
          </div>

          <button type="submit" disabled={uploadState === 'uploading'} className="upload-button">
            {uploadState === 'uploading' ? '🚀 Uploading...' : '🌌 Publish Skin'}
            {uploadState === 'error' && ' ❌'}
            {uploadState === 'success' && ' ✅'}
          </button>
        </form>

        <div className={`skin-gallery ${viewMode}`}>
          {filteredSkins.map(skin => (
            <div key={skin.id} className="skin-card">
              <div className="skin-preview">
                {skin.preview_url ? (
                  <img src={skin.preview_url} alt={skin.title} />
                ) : (
                  <div className="skin-preview-default" style={{background: 'var(--bg-color)'}} />
                )}
              </div>
              
              <div className="skin-info">
                <h3>{skin.title}</h3>
                <p className="author">By {skin.author}</p>
                <p className="description">{skin.description}</p>
                
                <div className="skin-stats">
                  <button onClick={() => handleDownload(skin)}>
                    ⬇️ Download ({skin.upvotes?.length || 0})
                  </button>
                  <button onClick={() => safeApplySkin(skin)}>🖌️ Apply</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

window.SkinsPanel = SkinsPanel;