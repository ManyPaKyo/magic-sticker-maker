import React, { useRef, useEffect, useState, useCallback } from 'react';
import { autoDetectBoundingBoxes, cropImage } from '../utils/imageProcessing';
import { Wand2, Trash2, Scissors } from 'lucide-react';

const HANDLE_SIZE = 12; // resize handle size in canvas pixels
const EDGE_ZONE = 20;   // zone near edge for resize detection

export default function CropWorkspace({ imageUrl, onExtractStickers, dict }) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const [boxes, setBoxes] = useState([]);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [mergeDist, setMergeDist] = useState(15);

  // Interaction state
  const [interaction, setInteraction] = useState(null);
  // interaction = { type: 'draw' | 'move' | 'resize', boxIndex, edge, startPos, origBox }
  const [currentBox, setCurrentBox] = useState(null); // for drawing new box
  const [hoveredBoxIdx, setHoveredBoxIdx] = useState(-1);

  useEffect(() => {
    const img = new Image();
    img.src = imageUrl;
    img.onload = () => {
      imageRef.current = img;
      renderCanvas();
    };
  }, [imageUrl]);

  useEffect(() => {
    if (imageRef.current) {
      renderCanvas();
    }
  }, [boxes, currentBox, hoveredBoxIdx]);

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageRef.current) return;
    
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;
    
    canvas.width = img.width;
    canvas.height = img.height;
    
    // Draw original image
    ctx.drawImage(img, 0, 0);
    
    // Dim background outside boxes
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw each box
    boxes.forEach((box, idx) => {
      const isHovered = idx === hoveredBoxIdx;
      drawBox(ctx, img, box, idx, false, isHovered);
    });
    
    // Draw in-progress box
    if (currentBox) {
      drawBox(ctx, img, currentBox, -1, true, false);
    }
  };

  const drawBox = (ctx, img, box, index, isDrawing, isHovered) => {
    // Clear the dark overlay to reveal image
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.width, box.height);
    ctx.clip();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
    
    // Border
    const borderColor = isDrawing ? '#6366f1' : isHovered ? '#f59e0b' : '#10b981';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = isDrawing ? 2 : isHovered ? 4 : 3;
    ctx.setLineDash(isDrawing ? [5, 5] : []);
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.setLineDash([]);

    if (!isDrawing) {
      // Delete button (top-right)
      const delX = box.x + box.width - 12;
      const delY = box.y - 12;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(delX + 12, delY + 12, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×', delX + 12, delY + 12);

      // Box number (top-left)
      const numText = `${index + 1}`;
      ctx.font = 'bold 14px Arial';
      const tw = ctx.measureText(numText).width;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(box.x, box.y, tw + 12, 22);
      ctx.fillStyle = 'white';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(numText, box.x + 6, box.y + 4);

      // Resize handles (corners) when hovered
      if (isHovered) {
        const corners = [
          { x: box.x, y: box.y },                                  // top-left
          { x: box.x + box.width, y: box.y },                      // top-right
          { x: box.x, y: box.y + box.height },                     // bottom-left
          { x: box.x + box.width, y: box.y + box.height },         // bottom-right
        ];
        corners.forEach(c => {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(c.x - HANDLE_SIZE/2, c.y - HANDLE_SIZE/2, HANDLE_SIZE, HANDLE_SIZE);
          ctx.strokeStyle = 'white';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x - HANDLE_SIZE/2, c.y - HANDLE_SIZE/2, HANDLE_SIZE, HANDLE_SIZE);
        });
        // Edge midpoint handles
        const edges = [
          { x: box.x + box.width / 2, y: box.y },                  // top
          { x: box.x + box.width / 2, y: box.y + box.height },     // bottom
          { x: box.x, y: box.y + box.height / 2 },                 // left
          { x: box.x + box.width, y: box.y + box.height / 2 },     // right
        ];
        edges.forEach(c => {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(c.x - HANDLE_SIZE/2, c.y - HANDLE_SIZE/2, HANDLE_SIZE, HANDLE_SIZE);
          ctx.strokeStyle = 'white';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x - HANDLE_SIZE/2, c.y - HANDLE_SIZE/2, HANDLE_SIZE, HANDLE_SIZE);
        });
      }
    }
  };

  const getMousePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  // Determine what the mouse is over: edge for resize, inside for move, delete button, or nothing
  const hitTest = (pos) => {
    for (let i = boxes.length - 1; i >= 0; i--) {
      const box = boxes[i];
      
      // Delete button check
      const delCX = box.x + box.width;
      const delCY = box.y;
      if (Math.hypot(pos.x - delCX, pos.y - delCY) <= 14) {
        return { type: 'delete', boxIndex: i };
      }

      // Edge/corner resize checks
      const nearLeft = Math.abs(pos.x - box.x) < EDGE_ZONE && pos.y >= box.y - EDGE_ZONE && pos.y <= box.y + box.height + EDGE_ZONE;
      const nearRight = Math.abs(pos.x - (box.x + box.width)) < EDGE_ZONE && pos.y >= box.y - EDGE_ZONE && pos.y <= box.y + box.height + EDGE_ZONE;
      const nearTop = Math.abs(pos.y - box.y) < EDGE_ZONE && pos.x >= box.x - EDGE_ZONE && pos.x <= box.x + box.width + EDGE_ZONE;
      const nearBottom = Math.abs(pos.y - (box.y + box.height)) < EDGE_ZONE && pos.x >= box.x - EDGE_ZONE && pos.x <= box.x + box.width + EDGE_ZONE;

      let edge = '';
      if (nearTop) edge += 'n';
      if (nearBottom) edge += 's';
      if (nearLeft) edge += 'w';
      if (nearRight) edge += 'e';

      if (edge) {
        return { type: 'resize', boxIndex: i, edge };
      }

      // Inside box = move
      if (pos.x >= box.x && pos.x <= box.x + box.width && pos.y >= box.y && pos.y <= box.y + box.height) {
        return { type: 'move', boxIndex: i };
      }
    }
    return { type: 'draw' };
  };

  const getCursorStyle = (hit) => {
    if (!hit) return 'crosshair';
    switch (hit.type) {
      case 'delete': return 'pointer';
      case 'move': return 'move';
      case 'resize': {
        const e = hit.edge;
        if (e === 'n' || e === 's') return 'ns-resize';
        if (e === 'w' || e === 'e') return 'ew-resize';
        if (e === 'nw' || e === 'se') return 'nwse-resize';
        if (e === 'ne' || e === 'sw') return 'nesw-resize';
        return 'move';
      }
      default: return 'crosshair';
    }
  };

  const handleMouseDown = (e) => {
    const pos = getMousePos(e);
    const hit = hitTest(pos);

    if (hit.type === 'delete') {
      setBoxes(prev => prev.filter((_, i) => i !== hit.boxIndex));
      return;
    }

    if (hit.type === 'move') {
      setInteraction({
        type: 'move',
        boxIndex: hit.boxIndex,
        startPos: pos,
        origBox: { ...boxes[hit.boxIndex] }
      });
      return;
    }

    if (hit.type === 'resize') {
      setInteraction({
        type: 'resize',
        boxIndex: hit.boxIndex,
        edge: hit.edge,
        startPos: pos,
        origBox: { ...boxes[hit.boxIndex] }
      });
      return;
    }

    // Default: draw new box
    setInteraction({ type: 'draw', startPos: pos });
    setCurrentBox({ x: pos.x, y: pos.y, width: 0, height: 0 });
  };

  const handleMouseMove = (e) => {
    const pos = getMousePos(e);

    if (!interaction) {
      // Hover detection for cursor and highlight
      const hit = hitTest(pos);
      canvasRef.current.style.cursor = getCursorStyle(hit);
      const newHovered = (hit.type === 'move' || hit.type === 'resize') ? hit.boxIndex : -1;
      if (newHovered !== hoveredBoxIdx) {
        setHoveredBoxIdx(newHovered);
      }
      return;
    }

    const dx = pos.x - interaction.startPos.x;
    const dy = pos.y - interaction.startPos.y;

    if (interaction.type === 'draw') {
      setCurrentBox({
        x: Math.min(interaction.startPos.x, pos.x),
        y: Math.min(interaction.startPos.y, pos.y),
        width: Math.abs(pos.x - interaction.startPos.x),
        height: Math.abs(pos.y - interaction.startPos.y)
      });
      return;
    }

    if (interaction.type === 'move') {
      const ob = interaction.origBox;
      setBoxes(prev => {
        const next = [...prev];
        next[interaction.boxIndex] = {
          ...next[interaction.boxIndex],
          x: Math.max(0, ob.x + dx),
          y: Math.max(0, ob.y + dy)
        };
        return next;
      });
      return;
    }

    if (interaction.type === 'resize') {
      const ob = interaction.origBox;
      const edge = interaction.edge;
      let newX = ob.x, newY = ob.y, newW = ob.width, newH = ob.height;

      if (edge.includes('w')) {
        newX = ob.x + dx;
        newW = ob.width - dx;
      }
      if (edge.includes('e')) {
        newW = ob.width + dx;
      }
      if (edge.includes('n')) {
        newY = ob.y + dy;
        newH = ob.height - dy;
      }
      if (edge.includes('s')) {
        newH = ob.height + dy;
      }

      // Enforce minimum size
      if (newW < 20) { newW = 20; if (edge.includes('w')) newX = ob.x + ob.width - 20; }
      if (newH < 20) { newH = 20; if (edge.includes('n')) newY = ob.y + ob.height - 20; }

      setBoxes(prev => {
        const next = [...prev];
        next[interaction.boxIndex] = {
          ...next[interaction.boxIndex],
          x: Math.max(0, newX),
          y: Math.max(0, newY),
          width: newW,
          height: newH
        };
        return next;
      });
      return;
    }
  };

  const handleMouseUp = () => {
    if (interaction?.type === 'draw' && currentBox && currentBox.width > 10 && currentBox.height > 10) {
      setBoxes(prev => [...prev, { ...currentBox, id: Date.now() }]);
    }
    setInteraction(null);
    setCurrentBox(null);
  };

  const handleAutoDetect = () => {
    if (!imageRef.current) return;
    const tempCanvas = document.createElement('canvas');
    const img = imageRef.current;
    tempCanvas.width = img.width;
    tempCanvas.height = img.height;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    tempCtx.drawImage(img, 0, 0);
    
    const detected = autoDetectBoundingBoxes(tempCanvas, bgColor, mergeDist);
    setBoxes(detected);
  };

  const handleExtract = async () => {
    if (boxes.length === 0) return;
    
    const results = [];
    for (let box of boxes) {
      const dataUrl = await cropImage(imageRef.current, box);
      results.push({
        id: box.id,
        originalUrl: dataUrl,
        removedBgUrl: null,
        isRemoving: false,
        bgColor: bgColor
      });
    }
    onExtractStickers(results);
  };

  return (
    <div className="glass-panel workspace-container">
      <div className="settings-bar">
        <div className="settings-group">
          <div className="control-group">
            <label htmlFor="bgColor">{dict.bgColor_label}</label>
            <input 
              type="color" 
              id="bgColor" 
              className="color-picker-input"
              value={bgColor} 
              onChange={e => setBgColor(e.target.value)} 
            />
          </div>
          <div className="control-group">
            <label htmlFor="mergeDist" style={{ fontSize: '0.875rem' }}>{dict.merge_distance} {mergeDist}px</label>
            <input 
              type="range" 
              id="mergeDist" 
              min="0" max="60" 
              value={mergeDist} 
              onChange={e => setMergeDist(parseInt(e.target.value))} 
            />
          </div>
          <button className="btn btn-secondary" onClick={handleAutoDetect}>
            <Wand2 size={18} /> {dict.autoDetect}
          </button>
        </div>
        <div className="settings-group">
          <button className="btn btn-danger" onClick={() => setBoxes([])}>
            <Trash2 size={18} /> {dict.clearAll}
          </button>
          <button className="btn btn-primary" onClick={handleExtract} disabled={boxes.length === 0}>
            <Scissors size={18} /> {dict.processStickers}
          </button>
        </div>
      </div>
      
      <div className="canvas-wrapper">
        <canvas 
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />
      </div>
      
      {boxes.length > 0 && (
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', textAlign: 'center', marginTop: '0.5rem' }}>
          {dict.drag_hint || 'ลากตรงกลางกรอบเพื่อย้าย • ลากขอบ/มุมเพื่อปรับขนาด • กด ✕ เพื่อลบ'}
        </div>
      )}
    </div>
  );
}
