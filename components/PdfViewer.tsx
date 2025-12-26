
import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// Use the correct worker URL for the specific version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://esm.sh/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

type AnimationStyle = 'fade' | 'slide' | 'none';

interface PdfViewerProps {
  file: File;
  fileId: string;
}

const PdfViewer: React.FC<PdfViewerProps> = ({ file, fileId }) => {
  const viewerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [zoom, setZoom] = useState(1.0);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [animationStyle, setAnimationStyle] = useState<AnimationStyle>('slide');
  
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const [isBookmarksSidebarOpen, setIsBookmarksSidebarOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(`bookmarks_${fileId}`);
    if (saved) setBookmarks(JSON.parse(saved));
    else setBookmarks([]);
    
    const savedAnim = localStorage.getItem(`pdf_animation_${fileId}`);
    if (savedAnim) setAnimationStyle(savedAnim as AnimationStyle);
  }, [fileId]);

  useEffect(() => {
    localStorage.setItem(`bookmarks_${fileId}`, JSON.stringify(bookmarks));
  }, [bookmarks, fileId]);

  useEffect(() => {
    localStorage.setItem(`pdf_animation_${fileId}`, animationStyle);
  }, [animationStyle, fileId]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadPdf = async () => {
      setIsLoading(true);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        if (isMounted) {
          setPdfDoc(pdf);
          setNumPages(pdf.numPages);
        }
      } catch (error) {
        console.error('Error loading PDF:', error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    loadPdf();
    return () => { isMounted = false; };
  }, [file]);

  // Update current page based on scroll
  useEffect(() => {
    if (isLoading || !pdfDoc) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('page-visible');
            const pageId = entry.target.id;
            const pageNum = parseInt(pageId.split('-').pop() || '1');
            setCurrentPage(pageNum);
          }
        });
      },
      { 
        threshold: 0.2,
        root: scrollContainerRef.current 
      }
    );

    const pages = containerRef.current?.querySelectorAll('.pdf-page-container');
    pages?.forEach((p) => observer.observe(p));

    return () => observer.disconnect();
  }, [pdfDoc, zoom, isLoading, animationStyle]);

  const renderPages = useCallback(async () => {
    if (!pdfDoc || !containerRef.current) return;
    containerRef.current.innerHTML = '';
    
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      try {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: zoom });
        
        const pageContainer = document.createElement('div');
        pageContainer.className = `pdf-page-container anim-${animationStyle} relative shadow-xl mb-10 bg-white mx-auto transition-all duration-300 ring-1 ring-slate-200 rounded-sm group/page`;
        pageContainer.style.width = `${viewport.width}px`;
        pageContainer.style.height = `${viewport.height}px`;
        pageContainer.id = `pdf-page-${pageNum}`;

        if (showPageNumbers) {
          const pageLabel = document.createElement('div');
          pageLabel.className = "absolute top-4 left-4 z-10 bg-slate-900/80 backdrop-blur-md text-white px-3 py-1 rounded-full text-[10px] font-black pointer-events-none opacity-0 group-hover/page:opacity-100 transition-opacity duration-300 border border-white/10";
          pageLabel.innerText = `${pageNum} / ${pdfDoc.numPages}`;
          pageContainer.appendChild(pageLabel);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * window.devicePixelRatio);
        canvas.height = Math.floor(viewport.height * window.devicePixelRatio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const context = canvas.getContext('2d')!;
        
        const textLayerDiv = document.createElement('div');
        textLayerDiv.className = "textLayer";
        textLayerDiv.style.width = `${viewport.width}px`;
        textLayerDiv.style.height = `${viewport.height}px`;

        pageContainer.appendChild(canvas);
        pageContainer.appendChild(textLayerDiv);
        containerRef.current.appendChild(pageContainer);

        const renderContext = {
          canvasContext: context,
          canvas: canvas,
          viewport,
          transform: [window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0],
        };

        await page.render(renderContext).promise;
        
        const textContent = await page.getTextContent();
        if ((pdfjsLib as any).renderTextLayer) {
           await (pdfjsLib as any).renderTextLayer({
            textContentSource: textContent,
            container: textLayerDiv,
            viewport: viewport,
          }).promise;
        } else {
           const textLayer = new (pdfjsLib as any).TextLayer({
            textContentSource: textContent,
            container: textLayerDiv,
            viewport: viewport,
          });
          await textLayer.render();
        }
      } catch (err) {
        console.error(`Error rendering page ${pageNum}:`, err);
      }
    }
  }, [pdfDoc, zoom, showPageNumbers, animationStyle]);

  useEffect(() => {
    renderPages();
  }, [renderPages]);

  const jumpToPage = (pageNum: number) => {
    const pageToJump = Math.max(1, Math.min(pageNum, numPages));
    const pageElement = document.getElementById(`pdf-page-${pageToJump}`);
    if (pageElement) {
      pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleBookmark = (pageNum: number) => {
    setBookmarks(prev => prev.includes(pageNum) ? prev.filter(p => p !== pageNum) : [...prev, pageNum].sort((a, b) => a - b));
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchText) return;
    const matches = document.querySelectorAll('.textLayer span');
    matches.forEach(el => {
      const text = el.textContent || '';
      if (text.toLowerCase().includes(searchText.toLowerCase())) { el.classList.add('highlight'); }
      else { el.classList.remove('highlight'); }
    });
  };

  const fitToWidth = () => {
    if (!scrollContainerRef.current) return;
    const containerWidth = scrollContainerRef.current.clientWidth - 80;
    setZoom(containerWidth / 600);
  };

  const handleZoomInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value);
    if (!isNaN(value)) {
      setZoom(Math.min(300, Math.max(30, value)) / 100);
    }
  };

  const toggleFullscreen = () => {
    if (!viewerRef.current) return;
    if (!document.fullscreenElement) {
      viewerRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div ref={viewerRef} className={`flex flex-col h-full bg-slate-200 rounded-2xl overflow-hidden border border-slate-300 relative group/viewer ${isFullscreen ? 'rounded-none border-none' : ''}`}>
      
      {/* Dynamic Animation Overrides */}
      <style>{`
        .pdf-page-container.anim-slide {
          opacity: 0;
          transform: translateY(30px) scale(0.98);
          transition: opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .pdf-page-container.anim-fade {
          opacity: 0;
          transform: none;
          transition: opacity 0.5s ease-out;
        }
        .pdf-page-container.anim-none {
          opacity: 1;
          transform: none;
          transition: none;
        }
        .pdf-page-container.page-visible {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      `}</style>

      {/* Refined Modular Toolbar */}
      <div className="bg-[#0f172a] text-white px-4 py-2 flex items-center justify-between z-30 shadow-2xl shrink-0 gap-4 border-b border-white/5">
        
        {/* Navigation & File Segment */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsBookmarksSidebarOpen(!isBookmarksSidebarOpen)} 
            className={`p-2 rounded-xl transition-all shrink-0 ${isBookmarksSidebarOpen ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'hover:bg-white/10 text-slate-400'}`} 
            title="المفضلة"
          >
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
          </button>
          
          <div className="h-6 w-px bg-white/10"></div>
          
          <div className="flex flex-col min-w-0 max-w-[150px]">
            <span className="text-[11px] font-black text-slate-100 truncate" title={file.name}>{file.name}</span>
            <div className="flex items-center gap-2">
              <input 
                type="number" 
                value={currentPage} 
                onChange={(e) => jumpToPage(parseInt(e.target.value))}
                className="bg-transparent border-none outline-none w-6 text-[10px] font-black text-blue-400 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none p-0"
              />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">/ {numPages}</span>
            </div>
          </div>
        </div>

        {/* View & Zoom Segment */}
        <div className="flex items-center bg-slate-800/40 rounded-2xl p-1 gap-1 border border-white/5 shadow-inner">
          <button 
            onClick={() => setZoom(prev => Math.max(0.3, prev - 0.1))} 
            className="p-1.5 hover:bg-white/10 rounded-lg transition-all text-slate-400 hover:text-white"
            title="تصغير"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M20 12H4" /></svg>
          </button>
          
          <div className="flex items-center gap-2 px-1">
            <input 
              type="range" 
              min="30" 
              max="300" 
              step="10" 
              value={Math.round(zoom * 100)} 
              onChange={(e) => setZoom(parseInt(e.target.value) / 100)}
              className="w-16 md:w-32 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex items-center gap-0.5 bg-slate-900 px-2 py-1 rounded-lg border border-white/5 min-w-[50px] justify-center">
              <input 
                type="number" 
                value={Math.round(zoom * 100)} 
                onChange={handleZoomInput}
                className="bg-transparent border-none outline-none w-6 text-[10px] font-black text-blue-400 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="text-[9px] font-black text-slate-500">%</span>
            </div>
          </div>

          <button 
            onClick={() => setZoom(prev => Math.min(3, prev + 0.1))} 
            className="p-1.5 hover:bg-white/10 rounded-lg transition-all text-slate-400 hover:text-white"
            title="تكبير"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
          </button>
          
          <div className="h-4 w-px bg-white/10 mx-1"></div>
          
          <button 
            onClick={fitToWidth} 
            className="p-1.5 hover:bg-white/10 rounded-lg transition-all text-slate-400 hover:text-white"
            title="ملاءمة العرض"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
          </button>
        </div>

        {/* Animation & Display Controls */}
        <div className="flex items-center gap-2">
          {/* Animation Selector */}
          <div className="flex items-center bg-slate-900/50 p-1 rounded-xl border border-white/5">
            <button 
              onClick={() => setAnimationStyle('none')} 
              className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase transition-all ${animationStyle === 'none' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
              title="بدون حركات"
            >None</button>
            <button 
              onClick={() => setAnimationStyle('fade')} 
              className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase transition-all ${animationStyle === 'fade' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
              title="تلاشي"
            >Fade</button>
            <button 
              onClick={() => setAnimationStyle('slide')} 
              className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase transition-all ${animationStyle === 'slide' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
              title="انزلاق"
            >Slide</button>
          </div>

          <div className="h-6 w-px bg-white/10 mx-1"></div>

          <div className="flex items-center gap-1 bg-slate-900/50 p-1 rounded-xl">
            <button 
              onClick={() => setShowPageNumbers(!showPageNumbers)} 
              className={`p-1.5 rounded-lg transition-all ${showPageNumbers ? 'bg-blue-600/20 text-blue-400 border border-blue-500/20' : 'text-slate-500 hover:bg-white/10'}`}
              title="ترقيم الصفحات"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" /></svg>
            </button>

            <button 
              onClick={toggleFullscreen} 
              className={`p-1.5 rounded-lg transition-all ${isFullscreen ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/10'}`}
              title={isFullscreen ? "تصغير الشاشة" : "ملء الشاشة"}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        {isBookmarksSidebarOpen && (
          <aside className="w-56 bg-[#0f172a] border-e border-white/5 flex flex-col shrink-0 animate-in slide-in-from-right duration-300 z-20 shadow-2xl">
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">العلامات المحفوظة</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {bookmarks.length === 0 ? (
                <div className="p-8 text-center text-slate-700 opacity-40 italic text-[10px] flex flex-col items-center gap-3">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
                  <span>قائمتك فارغة</span>
                </div>
              ) : bookmarks.map(pageNum => (
                <div key={pageNum} className="flex items-center gap-1 group/item">
                  <button 
                    onClick={() => jumpToPage(pageNum)} 
                    className={`flex-1 text-right px-4 py-3 rounded-xl hover:bg-white/5 text-[11px] font-bold transition-all border border-transparent ${currentPage === pageNum ? 'bg-blue-600/10 text-blue-400 border-blue-500/20' : 'text-slate-400 hover:text-white'}`} 
                    dir="rtl"
                  >
                    الصفحة {pageNum}
                  </button>
                  <button 
                    onClick={() => toggleBookmark(pageNum)} 
                    className="p-2 text-slate-600 hover:text-red-500 transition-all opacity-0 group-hover/item:opacity-100 hover:scale-110"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
            </div>
          </aside>
        )}

        <div 
          ref={scrollContainerRef} 
          className="flex-1 overflow-auto pdf-canvas-container p-10 flex flex-col items-center scroll-smooth relative bg-slate-200"
        >
          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/40 backdrop-blur-xl z-40 transition-opacity">
              <div className="relative">
                <div className="w-12 h-12 border-4 border-blue-600/20 rounded-full"></div>
                <div className="absolute inset-0 w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-white animate-pulse">Initializing Layout</p>
            </div>
          )}
          
          <div ref={containerRef} className="origin-top flex flex-col items-center" />
          
          {pdfDoc && Array.from({ length: numPages }).map((_, i) => {
            const pageNum = i + 1;
            const isBookmarked = bookmarks.includes(pageNum);
            return (
              <div 
                key={pageNum} 
                className="absolute right-6 pointer-events-none group/pin z-10" 
                style={{ top: `calc(${(i * zoom * 842)}px + ${i * 40}px + 40px)` }}
              >
                <button 
                  onClick={() => toggleBookmark(pageNum)} 
                  className={`pointer-events-auto p-2.5 rounded-full shadow-2xl transition-all duration-300 hover:scale-125 active:scale-90 border ${isBookmarked ? 'bg-blue-600 text-white border-blue-400 rotate-12 scale-110' : 'bg-white/90 backdrop-blur-sm text-slate-400 hover:text-blue-600 border-slate-200'}`}
                  title={isBookmarked ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                >
                  <svg className="w-4 h-4" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-[#0f172a] border-t border-white/5 px-4 py-2 flex justify-between items-center text-[9px] font-black text-slate-500 uppercase tracking-widest shrink-0">
        <div className="flex gap-4 items-center">
          <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>{numPages} Pages</span>
          <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>{bookmarks.length} Bookmarks</span>
          <span className="flex items-center gap-1.5 border-s border-white/10 ps-4"><div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div>Anim: {animationStyle}</span>
        </div>
        <span className="opacity-50">Document Engine Pro • WebGL Core</span>
      </div>
    </div>
  );
};

export default PdfViewer;
