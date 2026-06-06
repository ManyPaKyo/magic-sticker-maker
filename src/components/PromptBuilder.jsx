import React, { useState, useMemo } from 'react';
import { Copy, Check, Sparkles, Grid3X3, Palette, Type, ChevronDown, ChevronUp, Zap, Settings2, ExternalLink } from 'lucide-react';

const GRID_OPTIONS = [
  { value: '4x4', label: '4×4', desc: '16 ชิ้น', count: 16, cols: 4, rows: 4, ar: '1:1' },
  { value: '4x5', label: '4×5', desc: '20 ชิ้น', count: 20, cols: 4, rows: 5, ar: '4:5' },
  { value: '4x6', label: '4×6', desc: '24 ชิ้น', count: 24, cols: 4, rows: 6, ar: '2:3' },
];

const STYLE_OPTIONS = [
  {
    value: 'cute-cartoon',
    label: 'Cute Cartoon',
    emoji: '🧸',
    desc: 'Chibi, kawaii, หัวโต ตัวเล็ก',
    prompt: 'cute cartoon chibi style, big head small body, soft pastel colors, round shapes, thick outlines, kawaii, white die-cut border'
  },
  {
    value: 'photo-cutout',
    label: 'Photo Cutout',
    emoji: '📷',
    desc: 'ตัดจากรูปถ่ายจริง',
    prompt: 'realistic photo cutout style, clean die-cut edges, thin white border, natural lighting, vivid colors'
  },
  {
    value: '3d-clay',
    label: '3D Clay / Pixar',
    emoji: '🎭',
    desc: '3D ดินน้ำมัน สไตล์ Pixar',
    prompt: '3D rendered clay-like Pixar style, smooth rounded surfaces, soft studio lighting, vibrant saturated colors, cute exaggerated proportions'
  },
  {
    value: 'impeccable',
    label: 'Impeccable Style',
    emoji: '💎',
    desc: 'เรียบหรู ดูแพง ไร้ที่ติ',
    prompt: 'impeccable style, flawless masterpiece, ultra-detailed, highly polished, luxury aesthetic, perfect composition, sharp focus, stunning high-end finish, clean white border'
  },
  {
    value: 'anime',
    label: 'Anime',
    emoji: '✨',
    desc: 'อนิเมะ ตาโต สีสด',
    prompt: 'Japanese anime manga style, expressive eyes, dynamic poses, vibrant colors, crisp white outline'
  },
  {
    value: 'ghibli',
    label: 'Studio Ghibli',
    emoji: '🍃',
    desc: 'สไตล์จิบลิ อบอุ่น ธรรมชาติ',
    prompt: 'Studio Ghibli animation style, hand-drawn anime aesthetic, warm nostalgic lighting, whimsical, soft colors, detailed environment features, white border'
  },
  {
    value: 'watercolor',
    label: 'Watercolor',
    emoji: '🎨',
    desc: 'สีน้ำ นุ่มนวล',
    prompt: 'watercolor style, soft brush strokes, pastel palette, dreamy whimsical feel, soft painted border with paper texture'
  },
  {
    value: 'doodle',
    label: 'Doodle / Line Art',
    emoji: '✍️',
    desc: 'ลายเส้นน่ารักๆ วาดมือ',
    prompt: 'cute doodle line art style, simple hand-drawn vector, thick black outlines, limited bright colors, playful and sketchy feel, white die-cut border'
  },
  {
    value: 'flat-design',
    label: 'Flat Design',
    emoji: '🔷',
    desc: 'แบน เรียบ สีตัด',
    prompt: 'flat design style, bold solid colors, minimal shading, geometric shapes, clean vector-like, solid border'
  },
  {
    value: 'pixel-art',
    label: 'Pixel Art',
    emoji: '👾',
    desc: 'สไตล์เกม 8-bit / 16-bit',
    prompt: '8-bit pixel art style, retro video game aesthetic, crisp pixels, limited vibrant color palette, thick pixelated white outline'
  },
  {
    value: 'paper-cutout',
    label: 'Paper Cutout',
    emoji: '✂️',
    desc: 'งานตัดกระดาษมีมิติ',
    prompt: 'layered paper cutout style, scrapbook aesthetic, textured color paper, drop shadows, 3D craft feel, clean white border'
  },
  {
    value: 'pop-art',
    label: 'Pop Art / Comic',
    emoji: '💥',
    desc: 'สไตล์คอมมิคฝรั่ง สีจัดจ้าน',
    prompt: 'retro pop art comic book style, bold halftones, striking primary colors, dramatic thick black outlines, comic book expressions, white die-cut edge'
  },
  {
    value: 'minimalist',
    label: 'Minimalist',
    emoji: '⚪',
    desc: 'มินิมอล เรียบง่าย สบายตา',
    prompt: 'minimalist aesthetic, extremely simplified features, lots of negative space, muted neutral colors, clean continuous single line feeling, white border'
  },
  {
    value: 'vintage',
    label: 'Vintage / Retro',
    emoji: '📻',
    desc: 'คลาสสิก ย้อนยุค สีซีด',
    prompt: 'vintage retro illustration style, 1950s aesthetic, faded muted colors, subtle grain and scratch texture, nostalgic feel, cream-colored die-cut border'
  }
];

const CAPTION_EXAMPLES = [
  'สวัสดี', 'หิวแล้ว', 'ง่วงจ้า', 'เย้!', 'อร่อย', 'คิดถึง',
  'ขอบคุณ', 'ไปลุย!', 'รักนะ', 'เท่มาก', 'จุ๊บๆ', 'ว้าว',
  'โกรธนะ', 'เบื่อจัง', 'สู้ๆ', 'ฝันดี'
];

export default function PromptBuilder({ dict }) {
  const [subject, setSubject] = useState('');
  const [selectedGrid, setSelectedGrid] = useState('4x4');
  const [selectedStyle, setSelectedStyle] = useState('cute-cartoon');
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const [includeExpressions, setIncludeExpressions] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedShort, setCopiedShort] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [promptMode, setPromptMode] = useState('full'); // 'full' or 'short'

  const grid = GRID_OPTIONS.find(g => g.value === selectedGrid);
  const style = STYLE_OPTIONS.find(s => s.value === selectedStyle);

  const fullPrompt = useMemo(() => {
    const subjectText = subject.trim() || 'a cute character';
    const gridInfo = grid;
    const styleInfo = style;

    let prompt = `Create a sticker sheet with ${gridInfo.count} stickers arranged in a ${gridInfo.label} grid layout.\n\n`;
    prompt += `Subject: ${subjectText}\n\n`;
    prompt += `Style: ${styleInfo.prompt}\n\n`;

    if (includeExpressions) {
      prompt += `Each sticker shows different expressions and poses: happy, sad, sleepy, excited, surprised, shy, angry, eating, waving, thinking, laughing, confused, proud, love-struck, celebrating, peace sign.\n\n`;
    }

    if (includeCaptions) {
      const captionsToUse = CAPTION_EXAMPLES.slice(0, gridInfo.count);
      prompt += `Captions: Short Thai text in colorful speech bubbles or bold text with vibrant colors (pink, orange, blue, green, purple) that contrast with white background.\nExample captions: ${captionsToUse.join(', ')}\n\n`;
    }

    prompt += `Layout Rules:\n`;
    prompt += `- Pure white background (#FFFFFF)\n`;
    prompt += `- At least 30-50px white gap between stickers\n`;
    prompt += `- Stickers must NOT touch or overlap\n`;
    prompt += `- No connecting decorative elements between stickers\n`;
    prompt += `- Decorative elements (hearts, stars, sparkles) kept WITHIN each sticker's bounding area\n`;
    prompt += `- All stickers roughly same size\n`;
    prompt += `- White margin around entire grid edges\n\n`;
    prompt += `Output: High resolution, minimum 2048x2048px, PNG format`;

    return prompt;
  }, [subject, selectedGrid, selectedStyle, includeCaptions, includeExpressions, grid, style]);

  const shortPrompt = useMemo(() => {
    const subjectText = subject.trim() || 'a cute character';
    const gridInfo = grid;
    const styleInfo = style;

    let prompt = `${gridInfo.label} grid sticker sheet of ${subjectText}, ${styleInfo.prompt}`;

    if (includeExpressions) {
      prompt += `, various expressions and poses`;
    }
    if (includeCaptions) {
      prompt += `, Thai text captions in colorful speech bubbles`;
    }

    prompt += `, pure white background, stickers well-separated with gaps, high quality, detailed, 2048x2048px`;

    return prompt;
  }, [subject, selectedGrid, selectedStyle, includeCaptions, includeExpressions, grid, style]);

  const midjourneyParams = useMemo(() => {
    return `--ar ${grid.ar} --s 250 --q 2`;
  }, [grid]);

  const handleCopy = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    if (type === 'full') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setCopiedShort(true);
      setTimeout(() => setCopiedShort(false), 2000);
    }
  };

  return (
    <div className="prompt-builder glass-panel">
      {/* Header */}
      <div className="prompt-builder-header">
        <div className="prompt-builder-title">
          <div className="prompt-builder-icon">
            <Sparkles size={22} />
          </div>
          <div>
            <h2>{dict?.prompt_title || '✨ Prompt Generator'}</h2>
            <p>{dict?.prompt_subtitle || 'สร้าง Prompt สำหรับ AI สร้างสติกเกอร์'}</p>
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="prompt-builder-content">
          {/* Subject Input */}
          <div className="prompt-section">
            <label className="prompt-section-label">
              <Type size={16} />
              <span>{dict?.prompt_subject_label || 'หัวข้อ / ธีม'}</span>
            </label>
            <div className="prompt-input-wrapper">
              <input
                type="text"
                className="prompt-input"
                placeholder={dict?.prompt_subject_placeholder || 'เช่น: น้องหมาพุดเดิ้ลสีขาว, ลูกชายวัย 3 ขวบ, แมวส้ม...'}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                id="prompt-subject-input"
              />
              <div className="input-glow" />
            </div>
          </div>

          {/* Grid Selection */}
          <div className="prompt-section">
            <label className="prompt-section-label">
              <Grid3X3 size={16} />
              <span>{dict?.prompt_grid_label || 'ขนาด Grid'}</span>
            </label>
            <div className="grid-options">
              {GRID_OPTIONS.map((g) => (
                <button
                  key={g.value}
                  className={`grid-option ${selectedGrid === g.value ? 'active' : ''}`}
                  onClick={() => setSelectedGrid(g.value)}
                  id={`grid-option-${g.value}`}
                >
                  <div className="grid-preview">
                    {Array.from({ length: g.rows }).map((_, r) => (
                      <div key={r} className="grid-preview-row">
                        {Array.from({ length: g.cols }).map((_, c) => (
                          <div key={c} className="grid-preview-cell" />
                        ))}
                      </div>
                    ))}
                  </div>
                  <span className="grid-label">{g.label}</span>
                  <span className="grid-desc">{g.desc}</span>
                  <span className="grid-ar">AR {g.ar}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Style Selection */}
          <div className="prompt-section">
            <label className="prompt-section-label">
              <Palette size={16} />
              <span>{dict?.prompt_style_label || 'สไตล์สติกเกอร์'}</span>
            </label>
            <div className="style-options">
              {STYLE_OPTIONS.map((s) => (
                <button
                  key={s.value}
                  className={`style-option ${selectedStyle === s.value ? 'active' : ''}`}
                  onClick={() => setSelectedStyle(s.value)}
                  id={`style-option-${s.value}`}
                >
                  <span className="style-emoji">{s.emoji}</span>
                  <div className="style-info">
                    <span className="style-label">{s.label}</span>
                    <span className="style-desc">{s.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Options Toggles */}
          <div className="prompt-section">
            <label className="prompt-section-label">
              <Settings2 size={16} />
              <span>{dict?.prompt_options_label || 'ตัวเลือก'}</span>
            </label>
            <div className="options-row">
              <label className="option-toggle" htmlFor="toggle-expressions">
                <span>{dict?.prompt_expressions || 'ท่าทาง/อารมณ์ต่างๆ'}</span>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    id="toggle-expressions"
                    checked={includeExpressions}
                    onChange={(e) => setIncludeExpressions(e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </label>
              <label className="option-toggle" htmlFor="toggle-captions">
                <span>{dict?.prompt_captions || 'คำบรรยายภาษาไทย'}</span>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    id="toggle-captions"
                    checked={includeCaptions}
                    onChange={(e) => setIncludeCaptions(e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </label>
            </div>
          </div>

          {/* Prompt Mode Tabs */}
          <div className="prompt-output-section">
            <div className="prompt-tabs">
              <button
                className={`prompt-tab ${promptMode === 'full' ? 'active' : ''}`}
                onClick={() => setPromptMode('full')}
              >
                📝 {dict?.prompt_full || 'Prompt เต็ม'}
              </button>
              <button
                className={`prompt-tab ${promptMode === 'short' ? 'active' : ''}`}
                onClick={() => setPromptMode('short')}
              >
                ⚡ {dict?.prompt_short || 'Quick Copy'}
              </button>
            </div>

            {/* Full Prompt */}
            {promptMode === 'full' && (
              <div className="prompt-output">
                <pre className="prompt-text">{fullPrompt}</pre>
                <div className="prompt-actions">
                  <button
                    className={`btn copy-btn ${copied ? 'copied' : ''}`}
                    onClick={() => handleCopy(fullPrompt, 'full')}
                    id="copy-full-prompt-btn"
                  >
                    {copied ? (
                      <><Check size={16} /><span>{dict?.prompt_copied || 'Copied!'}</span></>
                    ) : (
                      <><Copy size={16} /><span>{dict?.prompt_copy || 'Copy Prompt'}</span></>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Short Prompt */}
            {promptMode === 'short' && (
              <div className="prompt-output">
                <div className="prompt-text short">{shortPrompt}</div>
                <div className="prompt-actions">
                  <button
                    className={`btn copy-btn ${copiedShort ? 'copied' : ''}`}
                    onClick={() => handleCopy(shortPrompt, 'short')}
                    id="copy-short-prompt-btn"
                  >
                    {copiedShort ? (
                      <><Check size={16} /><span>{dict?.prompt_copied || 'Copied!'}</span></>
                    ) : (
                      <><Copy size={16} /><span>{dict?.prompt_copy || 'Copy Prompt'}</span></>
                    )}
                  </button>
                </div>
                {/* Midjourney Params */}
                <div className="mj-params">
                  <span className="mj-label">Midjourney:</span>
                  <code className="mj-code">{midjourneyParams}</code>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy(`${shortPrompt} ${midjourneyParams}`, 'short')}
                  >
                    <Copy size={14} /> + MJ params
                  </button>
                </div>
              </div>
            )}
          </div>
          
          {/* AI Launch Bento Section */}
          <div className="ai-launch-section">
            <div className="ai-launch-label">
              <Zap size={18} />
              เปิด AI เพื่อสร้างสติกเกอร์
            </div>
            <div className="bento-grid">
              <a href="https://gemini.google.com" target="_blank" rel="noopener noreferrer" className="bento-btn gemini">
                <div className="bento-btn-icon">✨</div>
                <div className="bento-btn-title">Google Gemini</div>
                <div className="bento-btn-desc">ใช้รูปอ้างอิงได้ดี เร็ว ฟรี</div>
                <ExternalLink size={18} className="bento-external-icon" />
              </a>
              <a href="https://chatgpt.com" target="_blank" rel="noopener noreferrer" className="bento-btn chatgpt">
                <div className="bento-btn-icon">🟢</div>
                <div className="bento-btn-title">ChatGPT (DALL-E 3)</div>
                <div className="bento-btn-desc">แม่นยำตาม Prompt ที่สุด</div>
                <ExternalLink size={18} className="bento-external-icon" />
              </a>
              <a href="https://claude.ai" target="_blank" rel="noopener noreferrer" className="bento-btn claude">
                <div className="bento-btn-icon">🧠</div>
                <div className="bento-btn-title">Claude</div>
                <div className="bento-btn-desc">อัจฉริยะด้านภาษา เข้าใจบริบท</div>
                <ExternalLink size={18} className="bento-external-icon" />
              </a>
              <a href="https://bing.com/create" target="_blank" rel="noopener noreferrer" className="bento-btn copilot">
                <div className="bento-btn-icon">🎨</div>
                <div className="bento-btn-title">Copilot Designer</div>
                <div className="bento-btn-desc">ฟรี! สร้างรูปสวยๆ ด้วย DALL-E</div>
                <ExternalLink size={18} className="bento-external-icon" />
              </a>
              <a href="https://midjourney.com/explore" target="_blank" rel="noopener noreferrer" className="bento-btn midjourney">
                <div className="bento-btn-icon">⛵</div>
                <div className="bento-btn-title">Midjourney</div>
                <div className="bento-btn-desc">สวยสมจริงที่สุด คุณภาพสูง</div>
                <ExternalLink size={18} className="bento-external-icon" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
