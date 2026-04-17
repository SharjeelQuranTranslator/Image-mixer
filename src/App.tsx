import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as fabric from 'fabric';
import { 
  Layers, 
  Plus, 
  Download, 
  Trash2, 
  Eye, 
  EyeOff, 
  Copy, 
  Lock, 
  Unlock,
  Sun,
  Contrast as ContrastIcon,
  Wind,
  Droplets,
  LayoutGrid,
  Move,
  Maximize,
  FlipHorizontal,
  FlipVertical,
  Minus,
  RotateCw,
  Palette,
  Undo2,
  Redo2,
  Trash
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayerState, 
  ProjectState, 
  BLEND_MODES, 
  COLLAGE_LAYOUTS 
} from './types';

// Utility to generate unique IDs
const generateId = () => Math.random().toString(36).substr(2, 9);

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvas = useRef<fabric.Canvas | null>(null);
  const [project, setProject] = useState<ProjectState>({
    layers: [],
    selectedLayerId: null,
    canvasWidth: 800,
    canvasHeight: 600,
    backgroundColor: '#111111'
  });

  const [activeTab, setActiveTab] = useState<'layers' | 'adjust' | 'layout'>('layers');

  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const saveState = useCallback(() => {
    if (!fabricCanvas.current) return;
    const json = JSON.stringify((fabricCanvas.current.toJSON as any)(['id', 'name', 'lockMovementX', 'lockMovementY', 'lockRotation', 'lockScalingX', 'lockScalingY', 'hasControls']));
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, json].slice(-50); // Keep last 50 steps
    });
    setHistoryIndex(prev => prev + 1);
  }, [historyIndex]);

  const undo = () => {
    if (historyIndex <= 0 || !fabricCanvas.current) return;
    const newIndex = historyIndex - 1;
    const state = history[newIndex];
    fabricCanvas.current.loadFromJSON(state, () => {
      fabricCanvas.current?.renderAll();
      setHistoryIndex(newIndex);
      syncLayersFromCanvas();
    });
  };

  const redo = () => {
    if (historyIndex >= history.length - 1 || !fabricCanvas.current) return;
    const newIndex = historyIndex + 1;
    const state = history[newIndex];
    fabricCanvas.current.loadFromJSON(state, () => {
      fabricCanvas.current?.renderAll();
      setHistoryIndex(newIndex);
      syncLayersFromCanvas();
    });
  };

  // Initialize Canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: project.canvasWidth,
      height: project.canvasHeight,
      backgroundColor: project.backgroundColor,
      preserveObjectStacking: true,
    });

    fabricCanvas.current = canvas;

    canvas.on('selection:created', (e) => handleSelection(e.selected?.[0]));
    canvas.on('selection:updated', (e) => handleSelection(e.selected?.[0]));
    canvas.on('selection:cleared', () => handleSelection(undefined));
    
    // Listen for object changes to sync state
    canvas.on('object:modified', () => {
      saveState();
      syncLayersFromCanvas();
    });
    canvas.on('object:added', () => {
      syncLayersFromCanvas();
    });
    canvas.on('object:removed', () => {
      syncLayersFromCanvas();
    });

    // Initial state
    const initialJson = JSON.stringify((canvas.toJSON as any)(['id', 'name']));
    setHistory([initialJson]);
    setHistoryIndex(0);

    return () => {
      canvas.dispose();
    };
  }, []);

  const handleSelection = (obj?: fabric.Object) => {
    if (obj) {
      // @ts-ignore
      setProject(prev => ({ ...prev, selectedLayerId: obj.id }));
    } else {
      setProject(prev => ({ ...prev, selectedLayerId: null }));
    }
  };

  const syncLayersFromCanvas = useCallback(() => {
    if (!fabricCanvas.current) return;
    const objects = fabricCanvas.current.getObjects();
    const newLayers: LayerState[] = objects.map(obj => ({
      // @ts-ignore
      id: obj.id,
      // @ts-ignore
      name: obj.name || 'Layer',
      // @ts-ignore
      type: obj.type as any,
      visible: obj.visible || false,
      // @ts-ignore
      locked: obj.lockMovementX || false,
      opacity: obj.opacity || 1,
      blendMode: obj.globalCompositeOperation || 'source-over',
      filters: {
        brightness: 0,
        contrast: 0,
        saturation: 0,
        blur: 0
      }
    }));
    setProject(prev => ({ ...prev, layers: [...newLayers].reverse() }));
  }, []);

  const addImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !fabricCanvas.current) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (f) => {
        const data = f.target?.result as string;
        // @ts-ignore
        fabric.Image.fromURL(data, (img) => {
          const id = generateId();
          img.set({
            // @ts-ignore
            id,
            // @ts-ignore
            name: file.name,
            scaleX: 0.5,
            scaleY: 0.5,
            left: 50,
            top: 50,
          });
          fabricCanvas.current?.add(img);
          fabricCanvas.current?.setActiveObject(img);
          syncLayersFromCanvas();
        });
      };
      reader.readAsDataURL(file);
    });
    // Reset input
    e.target.value = '';
  };

  const deleteLayer = (id: string) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id);
    if (obj) {
      fabricCanvas.current?.remove(obj);
      fabricCanvas.current?.renderAll();
      syncLayersFromCanvas();
    }
  };

  const toggleVisibility = (id: string) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id);
    if (obj) {
      obj.set('visible', !obj.visible);
      fabricCanvas.current?.renderAll();
      syncLayersFromCanvas();
    }
  };

  const toggleLock = (id: string) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id);
    if (obj) {
      const isLocked = (obj as any).lockMovementX;
      obj.set({
        lockMovementX: !isLocked,
        lockMovementY: !isLocked,
        lockRotation: !isLocked,
        lockScalingX: !isLocked,
        lockScalingY: !isLocked,
        hasControls: isLocked
      });
      fabricCanvas.current?.renderAll();
      syncLayersFromCanvas();
    }
  };

  const duplicateLayer = (id: string) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id);
    if (obj) {
      obj.clone((cloned: fabric.Object) => {
        const newId = generateId();
        cloned.set({
          // @ts-ignore
          id: newId,
          left: (obj.left || 0) + 20,
          top: (obj.top || 0) + 20
        });
        fabricCanvas.current?.add(cloned);
        fabricCanvas.current?.setActiveObject(cloned);
        syncLayersFromCanvas();
      });
    }
  };

  const updateLayerProperty = (id: string, prop: string, value: any) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id);
    if (obj) {
      obj.set(prop as any, value);
      fabricCanvas.current?.renderAll();
      syncLayersFromCanvas();
    }
  };

  const applyFilter = (id: string, filterType: string, value: number) => {
    const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === id) as fabric.Image;
    if (!obj || obj.type !== 'image') return;

    let filter;
    switch (filterType) {
      case 'brightness':
        // @ts-ignore
        filter = new fabric.Image.filters.Brightness({ brightness: value / 100 });
        break;
      case 'contrast':
        // @ts-ignore
        filter = new fabric.Image.filters.Contrast({ contrast: value / 100 });
        break;
      case 'saturation':
        // @ts-ignore
        filter = new fabric.Image.filters.Saturation({ saturation: value / 100 });
        break;
      case 'blur':
        // @ts-ignore
        filter = new fabric.Image.filters.Blur({ blur: value / 100 });
        break;
    }

    if (filter) {
      const filterIndex = obj.filters?.findIndex(f => f.type === filter.type);
      if (filterIndex !== undefined && filterIndex > -1) {
        obj.filters![filterIndex] = filter;
      } else {
        obj.filters?.push(filter);
      }
      obj.applyFilters();
      fabricCanvas.current?.renderAll();
    }
  };

  const setBackgroundColor = (color: string) => {
    setProject(prev => ({ ...prev, backgroundColor: color }));
    fabricCanvas.current?.setBackgroundColor(color, () => {
      fabricCanvas.current?.renderAll();
    });
  };

  const exportCanvas = () => {
    if (!fabricCanvas.current) return;
    const dataURL = fabricCanvas.current.toDataURL({
      format: 'png',
      quality: 1
    });
    const link = document.createElement('a');
    link.download = 'composition.png';
    link.href = dataURL;
    link.click();
  };

  const updateCanvasSize = (w: number, h: number) => {
    setProject(prev => ({ ...prev, canvasWidth: w, canvasHeight: h }));
    fabricCanvas.current?.setDimensions({ width: w, height: h });
    fabricCanvas.current?.renderAll();
  };

  const centerObject = () => {
    const active = fabricCanvas.current?.getActiveObject();
    if (active) {
      fabricCanvas.current?.centerObject(active);
      active.setCoords();
      fabricCanvas.current?.renderAll();
      saveState();
      syncLayersFromCanvas();
    }
  };

  const clearCanvas = () => {
    if (confirm('Clear all layers?')) {
      fabricCanvas.current?.clear();
      fabricCanvas.current?.setBackgroundColor(project.backgroundColor, () => {
        fabricCanvas.current?.renderAll();
      });
      saveState();
      syncLayersFromCanvas();
    }
  };

  const applyLayout = (layoutId: string) => {
    const canvas = fabricCanvas.current;
    if (!canvas) return;
    const layers = canvas.getObjects();
    if (layers.length === 0) return;

    const width = canvas.getWidth();
    const height = canvas.getHeight();

    canvas.getObjects().forEach(obj => {
      // @ts-ignore
      obj.set({ scaleX: 1, scaleY: 1 });
    });

    if (layoutId === 'grid-2') {
      layers.forEach((obj, i) => {
        const col = i % 2;
        obj.set({
          left: (width / 2) * col,
          top: 0,
          scaleX: (width / 2) / (obj.width || 1),
          scaleY: height / (obj.height || 1),
        });
      });
    } else if (layoutId === 'quad') {
      layers.forEach((obj, i) => {
        if (i >= 4) return;
        const col = i % 2;
        const row = Math.floor(i / 2);
        obj.set({
          left: (width / 2) * col,
          top: (height / 2) * row,
          scaleX: (width / 2) / (obj.width || 1),
          scaleY: (height / 2) / (obj.height || 1),
        });
      });
    }
    canvas.renderAll();
    saveState();
    syncLayersFromCanvas();
  };

  const selectedLayer = project.layers.find(l => l.id === project.selectedLayerId);

  return (
    <div className="flex h-screen w-full bg-workspace text-text-main font-sans overflow-hidden">
      {/* Sidebar - Tools/Tabs */}
      <div className="w-16 border-r border-border-theme flex flex-col items-center py-6 gap-6 bg-panel">
        <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center mb-4 text-white font-bold text-xs">
          IM
        </div>
        <button 
          onClick={() => setActiveTab('layers')}
          className={`p-3 rounded-xl transition-all ${activeTab === 'layers' ? 'bg-[#eff6ff] text-accent' : 'hover:bg-[#f8fafc] text-text-muted'}`}
        >
          <Layers size={20} />
        </button>
        <button 
          onClick={() => setActiveTab('adjust')}
          className={`p-3 rounded-xl transition-all ${activeTab === 'adjust' ? 'bg-[#eff6ff] text-accent' : 'hover:bg-[#f8fafc] text-text-muted'}`}
        >
          <Sun size={20} />
        </button>
        <button 
          onClick={() => setActiveTab('layout')}
          className={`p-3 rounded-xl transition-all ${activeTab === 'layout' ? 'bg-[#eff6ff] text-accent' : 'hover:bg-[#f8fafc] text-text-muted'}`}
        >
          <LayoutGrid size={20} />
        </button>
        <div className="mt-auto">
          <label className="p-3 rounded-xl cursor-pointer hover:bg-[#f8fafc] text-text-muted block transition-all">
            <Plus size={20} />
            <input type="file" multiple accept="image/*" onChange={addImage} className="hidden" />
          </label>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="h-14 border-b border-border-theme bg-panel flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-semibold tracking-tight text-text-main">Image Mixer Studio</h1>
            <span className="text-[10px] px-2 py-0.5 bg-[#f4f4f5] rounded text-text-muted font-mono">v1.0</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#f8fafc] rounded-full p-1 mr-4 border border-border-theme">
              <button 
                onClick={undo} 
                disabled={historyIndex <= 0}
                className="p-1.5 hover:bg-white hover:shadow-sm rounded-full disabled:opacity-20 disabled:cursor-not-allowed transition-all text-text-main"
                title="Undo"
              >
                <Undo2 size={16} />
              </button>
              <button 
                onClick={redo} 
                disabled={historyIndex >= history.length - 1}
                className="p-1.5 hover:bg-white hover:shadow-sm rounded-full disabled:opacity-20 disabled:cursor-not-allowed transition-all text-text-main"
                title="Redo"
              >
                <Redo2 size={16} />
              </button>
            </div>
            <button 
              onClick={exportCanvas}
              className="flex items-center gap-2 bg-accent hover:opacity-90 text-white text-xs font-semibold px-4 py-1.5 rounded-md transition-all active:scale-95 border border-transparent"
            >
              <Download size={14} />
              Export Design
            </button>
          </div>
        </header>

        {/* Canvas Area */}
        <main className="flex-1 relative flex items-center justify-center p-8 bg-workspace overflow-auto custom-scrollbar">
          <div className="relative shadow-2xl shadow-black/30 border border-border-theme bg-white">
            <canvas ref={canvasRef} />
          </div>
        </main>
      </div>

      {/* Panels (Right Sidebar) */}
      <div className="w-72 border-l border-border-theme bg-panel flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'layers' && (
            <motion.div 
              key="layers"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              className="flex-1 flex flex-col p-4"
            >
              <h2 className="text-[11px] font-bold uppercase tracking-widest text-text-muted mb-4 flex items-center gap-2">
                Layers
              </h2>
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                {project.layers.length === 0 ? (
                  <div className="h-40 flex flex-col items-center justify-center text-text-muted text-xs border border-dashed border-border-theme rounded-xl p-4 text-center">
                    <Plus size={24} className="mb-2 opacity-20" />
                    Upload images to start
                  </div>
                ) : (
                  project.layers.map((layer) => (
                    <div 
                      key={layer.id}
                      onClick={() => {
                        const obj = fabricCanvas.current?.getObjects().find(o => (o as any).id === layer.id);
                        if (obj) fabricCanvas.current?.setActiveObject(obj).requestRenderAll();
                      }}
                      className={`group p-3 border-b border-[#f4f4f5] flex items-center gap-3 cursor-pointer transition-all ${
                        project.selectedLayerId === layer.id 
                        ? 'bg-[#f8fafc] border-l-2 border-l-accent' 
                        : 'hover:bg-[#fafafa]'
                      }`}
                    >
                      <div className="w-8 h-8 rounded bg-[#f1f5f9] flex-shrink-0 flex items-center justify-center text-[10px] text-text-muted overflow-hidden">
                        {layer.type === 'image' ? 'IMG' : 'OBJ'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-[13px] font-medium truncate ${project.selectedLayerId === layer.id ? 'text-accent' : 'text-text-main'}`}>
                          {layer.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={(e) => { e.stopPropagation(); toggleVisibility(layer.id); }} className="p-1 hover:text-accent text-text-muted">
                          {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); toggleLock(layer.id); }} className="p-1 hover:text-accent text-text-muted">
                          {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }} className="p-1 hover:text-red-500 text-text-muted">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'adjust' && (
            <motion.div 
              key="adjust"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              className="flex-1 flex flex-col p-4 space-y-6"
            >
              <div>
                <h2 className="text-[11px] font-bold uppercase tracking-widest text-text-muted mb-4 flex items-center gap-2">
                  Appearance
                </h2>
                {!selectedLayer ? (
                  <p className="text-[11px] text-text-muted italic">Select a layer to adjust</p>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-[12px] font-medium text-text-main">
                        <span>Opacity</span>
                        <span>{Math.round((selectedLayer.opacity || 1) * 100)}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="1" step="0.01" 
                        value={selectedLayer.opacity} 
                        onChange={(e) => updateLayerProperty(selectedLayer.id, 'opacity', parseFloat(e.target.value))}
                        className="w-full accent-accent h-1 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-[12px] font-medium text-text-main block">Blend Mode</label>
                      <select 
                        value={selectedLayer.blendMode}
                        onChange={(e) => updateLayerProperty(selectedLayer.id, 'globalCompositeOperation', e.target.value)}
                        className="w-full bg-white border border-border-theme rounded px-2 py-2 text-[12px] outline-none focus:border-accent text-text-main"
                      >
                        {BLEND_MODES.map(mode => (
                          <option key={mode} value={mode}>{mode.replace('source-over', 'Normal').replace('-', ' ')}</option>
                        ))}
                      </select>
                    </div>

                    <div className="pt-4 border-t border-border-theme space-y-4 text-text-main">
                      {/* Brightness */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12px] font-medium">
                          <span>Brightness</span>
                        </div>
                        <input 
                          type="range" min="-100" max="100" 
                          onChange={(e) => applyFilter(selectedLayer.id, 'brightness', parseInt(e.target.value))}
                          className="w-full accent-accent h-1 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer"
                        />
                      </div>
                      {/* Contrast */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12px] font-medium">
                          <span>Contrast</span>
                        </div>
                        <input 
                          type="range" min="-100" max="100" 
                          onChange={(e) => applyFilter(selectedLayer.id, 'contrast', parseInt(e.target.value))}
                          className="w-full accent-accent h-1 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer"
                        />
                      </div>
                       {/* Saturation */}
                       <div className="space-y-2">
                        <div className="flex justify-between text-[12px] font-medium">
                          <span>Saturation</span>
                        </div>
                        <input 
                          type="range" min="-100" max="100" 
                          onChange={(e) => applyFilter(selectedLayer.id, 'saturation', parseInt(e.target.value))}
                          className="w-full accent-accent h-1 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer"
                        />
                      </div>
                      {/* Blur */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12px] font-medium">
                          <span>Blur</span>
                        </div>
                        <input 
                          type="range" min="0" max="100" 
                          onChange={(e) => applyFilter(selectedLayer.id, 'blur', parseInt(e.target.value))}
                          className="w-full accent-accent h-1 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 pt-4">
                      <button 
                        onClick={() => duplicateLayer(selectedLayer.id)}
                        className="flex-1 bg-white border border-border-theme hover:bg-[#f8fafc] text-[11px] font-semibold py-2 rounded-md flex items-center justify-center gap-1 text-text-main shadow-sm"
                      >
                        <Copy size={12} /> DUPLICATE
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="pt-6 border-t border-border-theme">
                <h2 className="text-[11px] font-bold uppercase tracking-widest text-text-muted mb-4 flex items-center gap-2">
                   Background
                </h2>
                <div className="space-y-3">
                  <div className="flex gap-2 flex-wrap">
                    {['#121212', '#ffffff', '#eff6ff', '#f0fdf4', '#fef2f2', '#fffbeb'].map(color => (
                     <button 
                      key={color}
                      onClick={() => setBackgroundColor(color)}
                      style={{ backgroundColor: color }}
                      className={`w-6 h-6 rounded-full border transition-all ${project.backgroundColor === color ? 'border-accent scale-110 shadow-md' : 'border-border-theme'}`}
                     />
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'layout' && (
            <motion.div 
              key="layout"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              className="flex-1 flex flex-col p-4"
            >
              <h2 className="text-[11px] font-bold uppercase tracking-widest text-text-muted mb-4 flex items-center gap-2">
                Layout Presets
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {COLLAGE_LAYOUTS.map(layout => (
                  <button 
                    key={layout.id}
                    onClick={() => applyLayout(layout.id)}
                    className="p-4 bg-white border border-border-theme rounded-xl hover:border-accent transition-all flex flex-col items-center gap-2 group shadow-sm overflow-hidden"
                  >
                    <div className="p-2 rounded-lg bg-[#f8fafc] group-hover:bg-[#eff6ff] text-text-muted group-hover:text-accent transition-colors">
                      {layout.id === 'freeform' && <Move size={18} />}
                      {layout.id === 'grid-2' && <FlipHorizontal size={18} />}
                      {layout.id === 'grid-3' && <Maximize size={18} />}
                      {layout.id === 'quad' && <LayoutGrid size={18} />}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight text-text-muted group-hover:text-text-main">{layout.name}</span>
                  </button>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t-2 border-border-theme space-y-4">
                <h2 className="text-[11px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                   Canvas Settings
                </h2>
                <div className="flex gap-2 text-text-main">
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] text-text-muted uppercase font-semibold">Width</label>
                    <input 
                      type="number" 
                      value={project.canvasWidth} 
                      onChange={(e) => updateCanvasSize(parseInt(e.target.value) || 800, project.canvasHeight)}
                      className="w-full bg-white border border-border-theme rounded px-2 py-1.5 text-xs outline-none focus:border-accent" 
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] text-text-muted uppercase font-semibold">Height</label>
                    <input 
                      type="number" 
                      value={project.canvasHeight} 
                      onChange={(e) => updateCanvasSize(project.canvasWidth, parseInt(e.target.value) || 600)}
                      className="w-full bg-white border border-border-theme rounded px-2 py-1.5 text-xs outline-none focus:border-accent" 
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={centerObject}
                    className="flex-1 bg-white border border-border-theme hover:bg-[#f8fafc] text-[11px] font-semibold py-2 rounded-md flex items-center justify-center gap-1 text-text-main shadow-sm"
                  >
                    <Maximize size={12} /> CENTER
                  </button>
                  <button 
                    onClick={clearCanvas}
                    className="flex-1 bg-white border border-border-theme hover:bg-red-50 hover:text-white text-[11px] font-semibold py-2 rounded-md flex items-center justify-center gap-1 text-red-500 shadow-sm transition-colors"
                  >
                    <Trash size={12} /> CLEAR
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Selected Layer Info Mini Footer */}
        {selectedLayer && (
          <footer className="mt-auto h-10 border-t border-border-theme bg-[#f8fafc] flex items-center px-4">
             <div className="flex items-center justify-between w-full text-[11px] text-text-muted font-medium">
               <span>Layer ID: {selectedLayer.id}</span>
               <span className="text-accent uppercase tracking-tighter">{selectedLayer.type}</span>
             </div>
          </footer>
        )}
      </div>

      <footer className="fixed bottom-0 left-0 right-0 h-7 bg-[#f8fafc] border-t border-border-theme flex items-center px-4 text-[11px] text-text-muted justify-between z-50">
        <div>{project.layers.length} Layers • Canvas {project.canvasWidth}x{project.canvasHeight}</div>
        <div>All changes saved</div>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f5f9;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          height: 14px;
          width: 14px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
      `}} />
    </div>
  );
}
