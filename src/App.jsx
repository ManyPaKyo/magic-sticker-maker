import React, { useState } from 'react';
import ImageUploader from './components/ImageUploader';
import CropWorkspace from './components/CropWorkspace';
import ResultList from './components/ResultList';
import PromptBuilder from './components/PromptBuilder';
import { dict } from './utils/i18n';
import './components/PromptBuilder.css';
import './index.css';

function App() {
  const [lang, setLang] = useState('th');
  const [activeTab, setActiveTab] = useState('cutter'); // 'cutter' or 'prompt'
  const [imageUrl, setImageUrl] = useState(null);
  const [stickers, setStickers] = useState([]);

  const t = dict[lang];

  return (
    <>
      {/* Background Ambient Glow */}
      <div className="bg-glow-container" aria-hidden="true">
        <div className="bg-glow glow-1"></div>
        <div className="bg-glow glow-2"></div>
      </div>

      <div className="app-container">
        {/* Top Bar for utility controls */}
      <div className="top-bar">
        <button 
          className="btn btn-secondary lang-switch" 
          onClick={() => setLang(lang === 'th' ? 'en' : 'th')}
          aria-label={lang === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
          title={lang === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
        >
          {lang === 'th' ? 'EN' : 'TH'}
        </button>
      </div>

      <header>
        <div className="header-title-container">
          <img src="/favicon.svg" alt="Magic Logo" className="app-logo" />
          <h1>{t.title}</h1>
        </div>
        <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', marginTop: '-0.25rem' }}>By ManyPaKyO</div>
        <p>{t.subtitle}</p>
      </header>

      {/* Tabs Navigation */}
      <nav className="tabs-container" role="tablist" aria-label="Main Application Tabs">
        <button 
          id="tab-cutter"
          role="tab"
          aria-selected={activeTab === 'cutter'}
          aria-controls="panel-cutter"
          className={`btn tab-btn ${activeTab === 'cutter' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('cutter')}
        >
          {t.tab_cutter}
        </button>
        <button 
          id="tab-prompt"
          role="tab"
          aria-selected={activeTab === 'prompt'}
          aria-controls="panel-prompt"
          className={`btn tab-btn ${activeTab === 'prompt' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('prompt')}
        >
          {t.tab_prompt}
        </button>
      </nav>

      {/* Main Tab Content */}
      <main className="tab-content">
        {activeTab === 'prompt' && (
          <div id="panel-prompt" role="tabpanel" aria-labelledby="tab-prompt">
            <PromptBuilder dict={t} />
          </div>
        )}

        {activeTab === 'cutter' && (
          <div id="panel-cutter" role="tabpanel" aria-labelledby="tab-cutter">
            {!imageUrl ? (
              <ImageUploader onImageUpload={setImageUrl} dict={t} />
            ) : (
              <>
                <CropWorkspace 
                  imageUrl={imageUrl} 
                  onExtractStickers={(results) => {
                    setStickers(results);
                    // Scroll to bottom smoothly
                    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 100);
                  }} 
                  dict={t}
                />
                <ResultList stickers={stickers} setStickers={setStickers} dict={t} />
              </>
            )}
          </div>
        )}
      </main>
    </div>
    </>
  );
}

export default App;
