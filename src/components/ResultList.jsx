import React, { useState, useRef } from 'react';
import { removeBgImgly, removeSolidBg, downloadAsZip } from '../utils/imageProcessing';
import { saveAs } from 'file-saver';
import { DownloadCloud, Wand2, Cpu, X } from 'lucide-react';

export default function ResultList({ stickers, setStickers, dict }) {
  const [isZipping, setIsZipping] = useState(false);
  const [removalMethod, setRemovalMethod] = useState('color'); // 'color' or 'ai'

  // Batch processing state
  const [isBatchRemoving, setIsBatchRemoving] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const abortBatchRef = useRef(false);

  const toggleBgRemoval = async (id, checked) => {
    const stickerIdx = stickers.findIndex(s => s.id === id);
    if (stickerIdx === -1) return;
    const sticker = stickers[stickerIdx];
    
    // If turning on and we don't have the result for the CURRENT method
    const needsProcessing = checked && (!sticker.removedBgUrl || sticker.lastMethod !== removalMethod);

    if (needsProcessing) {
      setStickers(prev => {
        const next = [...prev];
        next[stickerIdx] = { ...next[stickerIdx], isRemoving: true };
        return next;
      });
      
      let noBgUrl;
      if (removalMethod === 'color' && sticker.bgColor) {
        noBgUrl = await removeSolidBg(sticker.originalUrl, sticker.bgColor);
      } else {
        noBgUrl = await removeBgImgly(sticker.originalUrl);
      }
      
      setStickers(prev => {
        const next = [...prev];
        const idx = next.findIndex(s => s.id === id);
        if (idx !== -1) {
          next[idx] = { 
            ...next[idx], 
            isRemoving: false, 
            removedBgUrl: noBgUrl, 
            useNoBg: true,
            lastMethod: removalMethod
          };
        }
        return next;
      });
    } else {
      // Just toggle the visual state
      setStickers(prev => {
        const next = [...prev];
        next[stickerIdx] = { ...next[stickerIdx], useNoBg: checked };
        return next;
      });
    }
  };

  const handleRemoveAllBg = async () => {
    setIsBatchRemoving(true);
    setBatchProgress(0);
    abortBatchRef.current = false;

    // Filter stickers that need processing for the current method
    const needProcessing = stickers.filter(s => !s.removedBgUrl || s.lastMethod !== removalMethod);
    const total = needProcessing.length;

    if (total === 0) {
      // If all are already processed, just visually turn them all on
      setStickers(prev => prev.map(s => ({ ...s, useNoBg: true })));
      setIsBatchRemoving(false);
      return;
    }

    let completed = 0;

    for (let sticker of needProcessing) {
      if (abortBatchRef.current) break; // Cancelled by user

      setStickers(prev => prev.map(s => s.id === sticker.id ? { ...s, isRemoving: true } : s));

      let noBgUrl;
      if (removalMethod === 'color' && sticker.bgColor) {
        noBgUrl = await removeSolidBg(sticker.originalUrl, sticker.bgColor);
      } else {
        noBgUrl = await removeBgImgly(sticker.originalUrl);
      }

      if (abortBatchRef.current) {
        // If cancelled during await, we silently drop the result for the UI (or keep it but don't show).
        // The handleCancelBatch already cleared the isRemoving flag.
        break; 
      }

      setStickers(prev => prev.map(s => s.id === sticker.id ? { 
        ...s, 
        isRemoving: false, 
        removedBgUrl: noBgUrl, 
        useNoBg: true,
        lastMethod: removalMethod
      } : s));

      completed++;
      setBatchProgress(Math.round((completed / total) * 100));
    }

    if (!abortBatchRef.current) {
      setIsBatchRemoving(false);
    }
  };

  const handleCancelBatch = () => {
    abortBatchRef.current = true;
    setIsBatchRemoving(false); // Hide progress bar immediately
    // Reset any currently loading stickers back to normal immediately
    setStickers(prev => prev.map(s => s.isRemoving ? { ...s, isRemoving: false } : s));
  };

  const downloadSingle = (sticker, format) => {
    const url = sticker.useNoBg && sticker.removedBgUrl ? sticker.removedBgUrl : sticker.originalUrl;
    saveAs(url, `sticker_${sticker.id}.${format}`);
  };

  const handleDownloadAll = async () => {
    setIsZipping(true);
    await downloadAsZip(stickers.map(s => ({
      originalUrl: s.originalUrl,
      removedBgUrl: s.useNoBg ? s.removedBgUrl : null
    })));
    setIsZipping(false);
  };

  if (stickers.length === 0) return null;

  return (
    <div className="glass-panel" style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <h2 style={{ margin: 0 }}>{stickers.length} Stickers</h2>
        
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button 
            className="btn btn-secondary" 
            onClick={handleRemoveAllBg} 
            disabled={isBatchRemoving || stickers.length === 0}
          >
            <Wand2 size={18} /> ลบพื้นหลังทั้งหมด
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleDownloadAll} 
            disabled={isZipping || stickers.length === 0}
          >
            {isZipping ? <div className="spinner"></div> : <DownloadCloud size={18} />}
            {isZipping ? dict.processing : dict.downloadAll}
          </button>
        </div>
      </div>

      {/* Batch Processing Status Bar */}
      {isBatchRemoving && (
        <div style={{ 
          background: 'rgba(99, 102, 241, 0.1)', 
          padding: '1rem', 
          borderRadius: '1rem', 
          marginBottom: '2rem', 
          border: '1px solid var(--accent-color)',
          animation: 'fadeIn 0.3s'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontWeight: 600 }}>กำลังประมวลผลลบพื้นหลัง... {batchProgress}%</span>
            <button 
              className="btn btn-danger" 
              onClick={handleCancelBatch} 
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <X size={14} /> หยุดการทำงาน
            </button>
          </div>
          <div style={{ width: '100%', height: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '5px', overflow: 'hidden' }}>
            <div style={{ 
              width: `${batchProgress}%`, 
              height: '100%', 
              background: 'linear-gradient(90deg, var(--accent-color), #a855f7)', 
              transition: 'width 0.3s ease-out' 
            }}></div>
          </div>
        </div>
      )}

      {/* Method Selection Cards */}
      <div className="method-selector-container">
        <div 
          className={`method-card ${removalMethod === 'color' ? 'active' : ''}`}
          onClick={() => setRemovalMethod('color')}
        >
          <div className="method-card-header">
            <Wand2 size={20} color="var(--success-color)" />
            <span>Color Fill (Magic Wand)</span>
          </div>
          <div className="method-card-desc">
            <ul style={{ paddingLeft: '1.25rem', margin: '0.25rem 0', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <li><strong>หลักการ:</strong> ลบเฉพาะสีที่เชื่อมต่อกัน (สีเดียวกับพื้นหลัง) ไล่จากขอบเข้ามา รักษาดีเทลด้านในวัตถุไว้ได้ 100%</li>
              <li><strong>ความเร็ว:</strong> ⚡ เร็วมาก (ทันที)</li>
              <li><strong>ข้อจำกัด:</strong> ⚠️ ลบไม่ได้ถ้ารูปมีพื้นหลังไล่สี หรือภาพเงาตกกระทบซับซ้อน</li>
            </ul>
          </div>
          <span className="method-badge color">🎯 เหมาะสำหรับสติกเกอร์ที่สร้างจาก AI พื้นหลังสีล้วน</span>
        </div>

        <div 
          className={`method-card ${removalMethod === 'ai' ? 'active' : ''}`}
          onClick={() => setRemovalMethod('ai')}
        >
          <div className="method-card-header">
            <Cpu size={20} color="#f59e0b" />
            <span>AI Model Segmentation</span>
          </div>
          <div className="method-card-desc">
            <ul style={{ paddingLeft: '1.25rem', margin: '0.25rem 0', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <li><strong>หลักการ:</strong> ใช้ AI วิเคราะห์ภาพเพื่อแยก "วัตถุหลัก" ออกจาก "ฉากหลัง" โดยอัตโนมัติ</li>
              <li><strong>ความเร็ว:</strong> ⏳ ปานกลาง (อาจใช้เวลาโหลด AI Model ในครั้งแรก)</li>
              <li><strong>ข้อจำกัด:</strong> ⚠️ อาจกินส่วนขอบของภาพสีขาว/ขอบขุ่นมัวเล็กน้อย</li>
            </ul>
          </div>
          <span className="method-badge ai">🎯 เหมาะสำหรับรูปถ่ายจริง หรือมีพื้นหลังซับซ้อน/ลวดลาย</span>
        </div>
      </div>
      
      <div className="result-grid">
        {stickers.map((sticker) => (
          <div key={sticker.id} className="result-card">
            <div className="result-image-container">
              {sticker.isRemoving ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                  <div className="spinner" style={{ width: 40, height: 40, borderTopColor: 'var(--accent-color)' }}></div>
                  <span style={{ color: 'var(--text-secondary)' }}>{dict.processing}</span>
                </div>
              ) : (
                <img src={sticker.useNoBg && sticker.removedBgUrl ? sticker.removedBgUrl : sticker.originalUrl} alt="Sticker" />
              )}
            </div>
            
            <div className="result-actions">
              <label className="toggle-group">
                <span>{dict.removeBg}</span>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={sticker.useNoBg || false} 
                    disabled={sticker.isRemoving || isBatchRemoving}
                    onChange={(e) => toggleBgRemoval(sticker.id, e.target.checked)} 
                  />
                  <span className="slider"></span>
                </label>
              </label>
              
              <div className="download-buttons">
                <button className="btn btn-secondary" onClick={() => downloadSingle(sticker, 'png')} disabled={sticker.isRemoving}>
                  PNG
                </button>
                <button className="btn btn-secondary" onClick={() => downloadSingle(sticker, 'jpg')} disabled={sticker.isRemoving}>
                  JPG
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
