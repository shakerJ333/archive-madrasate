
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { FileEntry, FileType, ScanProgress } from './types';
import FileIcon from './components/FileIcon';

const STORAGE_KEY = 'smart_doc_explorer_data';
const TITLE_STORAGE_KEY = 'smart_doc_explorer_title';
const TITLE_LOCK_KEY = 'smart_doc_explorer_title_locked';

const App: React.FC = () => {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [appTitle, setAppTitle] = useState('مستكشف المستندات برو');
  const [isTitleLocked, setIsTitleLocked] = useState(true);
  const [selectedFile, setSelectedFile] = useState<FileEntry | null>(null);
  const [hoveredFile, setHoveredFile] = useState<FileEntry | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [filter, setFilter] = useState<FileType>(FileType.ALL);
  const [progress, setProgress] = useState<ScanProgress>({ scannedCount: 0, isScanning: false });
  const [searchTerm, setSearchTerm] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // تحميل البيانات والعنوان وحالة القفل عند بدء التشغيل
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsedFiles = JSON.parse(savedData) as FileEntry[];
        setFiles(parsedFiles);
      } catch (err) {
        console.error("فشل تحميل البيانات المحفوظة:", err);
      }
    }

    const savedTitle = localStorage.getItem(TITLE_STORAGE_KEY);
    if (savedTitle) {
      setAppTitle(savedTitle);
    }

    const savedLock = localStorage.getItem(TITLE_LOCK_KEY);
    if (savedLock !== null) {
      setIsTitleLocked(JSON.parse(savedLock));
    }
  }, []);

  // حفظ العنوان عند التغيير
  useEffect(() => {
    localStorage.setItem(TITLE_STORAGE_KEY, appTitle);
  }, [appTitle]);

  // حفظ حالة القفل عند التغيير
  useEffect(() => {
    localStorage.setItem(TITLE_LOCK_KEY, JSON.stringify(isTitleLocked));
  }, [isTitleLocked]);

  // حفظ البيانات عند حدوث أي تغيير في قائمة الملفات
  useEffect(() => {
    if (files.length > 0) {
      const dataToSave = files.map(({ handle, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [files]);

  const getFileType = (name: string): FileType | null => {
    const ext = name.toLowerCase().split('.').pop();
    if (ext === 'pdf') return FileType.PDF;
    if (['doc', 'docx', 'rtf', 'odt'].includes(ext || '')) return FileType.WORD;
    if (['xls', 'xlsx', 'csv', 'ods'].includes(ext || '')) return FileType.EXCEL;
    return null;
  };

  const getMimeType = (ext: string): string => {
    switch (ext.toLowerCase()) {
      case 'pdf': return 'application/pdf';
      case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'doc': return 'application/msword';
      case 'xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'xls': return 'application/vnd.ms-excel';
      default: return 'application/octet-stream';
    }
  };

  const getFileTypeName = (type: FileType): string => {
    switch (type) {
      case FileType.PDF: return "مستند PDF رقمي";
      case FileType.WORD: return "مستند نصي Word";
      case FileType.EXCEL: return "ورقة بيانات Excel";
      default: return "ملف مستند";
    }
  };

  const availableTypes = useMemo(() => {
    const typesMap = new Map<FileType, number>();
    files.forEach(file => {
      typesMap.set(file.type, (typesMap.get(file.type) || 0) + 1);
    });
    return Array.from(typesMap.entries()).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  }, [files]);

  const processFiles = async (fileList: FileList | File[]) => {
    setProgress({ scannedCount: 0, isScanning: true, error: undefined });
    
    const foundFiles: FileEntry[] = [...files];
    const filesArray = Array.from(fileList);

    for (const file of filesArray) {
      const type = getFileType(file.name);
      if (type) {
        const exists = foundFiles.some(f => f.name === file.name && f.size === file.size);
        if (!exists) {
          foundFiles.push({
            id: Math.random().toString(36).substr(2, 9),
            name: file.name || "ملف غير معروف",
            type: type,
            extension: file.name.split('.').pop() || '',
            path: (file as any).webkitRelativePath || file.name,
            size: file.size,
            lastModified: file.lastModified,
            handle: file as any 
          });
        }
        setProgress(prev => ({ ...prev, scannedCount: foundFiles.length }));
      }
    }

    setFiles(foundFiles);
    setProgress({ scannedCount: foundFiles.length, isScanning: false });
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
    e.target.value = '';
  };

  const clearList = () => {
    if (files.length === 0) return;
    if (window.confirm("هل أنت متأكد من مسح كافة النتائج المخزنة؟")) {
      setFiles([]);
      setSelectedFile(null);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const copyPath = (path: string) => {
    navigator.clipboard.writeText(path);
    setCopyStatus("تم النسخ!");
    setTimeout(() => setCopyStatus(null), 2000);
  };

  const filteredFiles = useMemo(() => {
    return files.filter(f => {
      const matchesType = filter === FileType.ALL || f.type === filter;
      const matchesSearch = (f.name || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchesType && matchesSearch;
    });
  }, [files, filter, searchTerm]);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('ar-EG', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  const openFile = async (file: FileEntry) => {
    if (!file.handle) {
      alert("عذراً، لا يمكن فتح الملف المحفوظ من جلسة سابقة مباشرة بسبب قيود الأمان. يرجى إعادة استيراد الملف أو المجلد للتمكن من فتحه.");
      return;
    }
    try {
      let fileData: File;
      if (file.handle instanceof File) {
        fileData = file.handle;
      } else {
        fileData = await (file.handle as any).getFile();
      }
      
      const blob = new Blob([fileData], { type: getMimeType(file.extension) });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      alert("تعذر تحميل أو فتح الملف.");
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className="relative flex flex-col h-screen bg-slate-50 text-slate-900 font-sans select-none overflow-hidden" 
         onMouseMove={handleMouseMove}
         onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
         onDragLeave={(e) => { if (e.relatedTarget === null) setIsDragging(false); }}
         onDrop={async (e) => { 
           e.preventDefault(); 
           setIsDragging(false); 
           if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
             processFiles(e.dataTransfer.files);
           }
         }}>
      
      <input type="file" ref={fileInputRef} className="hidden" onChange={onFileChange} {...({ webkitdirectory: "", directory: "" } as any)} multiple />

      {/* Main Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-4 flex-1">
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-2.5 rounded-xl shadow-lg text-white shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
          </div>
          
          {/* Editable Title Container with Lock */}
          <div className="flex items-center gap-2 group max-w-md w-full">
            <div className="relative flex-1">
              <input 
                type="text" 
                value={appTitle} 
                readOnly={isTitleLocked}
                onChange={(e) => setAppTitle(e.target.value)}
                className={`w-full bg-transparent border-none outline-none text-xl font-black tracking-tight px-2 py-1 rounded-lg transition-all border-b-2 ${isTitleLocked ? 'text-slate-800 border-transparent cursor-default' : 'text-blue-600 border-blue-500 bg-blue-50/50'}`}
                title={isTitleLocked ? "العنوان مقفل - انقر على القفل لتعديله" : "اكتب اسماً جديداً للتطبيق"}
              />
            </div>
            <button 
              onClick={() => setIsTitleLocked(!isTitleLocked)}
              className={`p-2 rounded-xl transition-all shadow-sm active:scale-90 ${isTitleLocked ? 'bg-slate-100 text-slate-400 hover:bg-slate-200' : 'bg-blue-600 text-white shadow-blue-200 shadow-lg'}`}
              title={isTitleLocked ? "فتح القفل لتعديل العنوان" : "قفل العنوان وحفظ التغييرات"}
            >
              {isTitleLocked ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 00-2 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 00-2 2z" /></svg>
              )}
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <button onClick={handleImportClick} disabled={progress.isScanning} className="group flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-2xl text-base font-black transition-all shadow-xl shadow-blue-200 active:scale-95 disabled:opacity-50" title="استيراد ملفات أو مجلدات">
            {progress.isScanning ? <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <svg className="w-5 h-5 transition-transform group-hover:rotate-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>}
            <span>استيراد ملفات</span>
          </button>
          <div className="h-8 w-px bg-slate-200"></div>
          <button onClick={clearList} disabled={files.length === 0} className="p-3 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all disabled:opacity-0" title="مسح كافة البيانات المحفوظة"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1v3M4 7h16" /></svg></button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar - Categories */}
        <aside className="w-72 bg-white border-e border-slate-200 p-6 flex flex-col gap-8 shrink-0">
          <div>
            <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">التصنيفات</h2>
            <div className="flex flex-col gap-2">
              <button onClick={() => setFilter(FileType.ALL)} className={`group flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-black transition-all ${filter === FileType.ALL ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-slate-600 hover:bg-slate-50'}`}>
                <div className="flex items-center gap-3"><svg className="w-5 h-5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg><span>الكل</span></div>
                <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${filter === FileType.ALL ? 'bg-white/20' : 'bg-slate-100'}`}>{files.length}</span>
              </button>
              {availableTypes.map(({ type, count }) => (
                <button key={type} onClick={() => setFilter(type)} className={`group flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-black transition-all ${filter === type ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-slate-600 hover:bg-slate-50'}`}>
                  <div className="flex items-center gap-3">
                    <FileIcon type={type} className="w-8 h-8" />
                    <span>{type}</span>
                  </div>
                  <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${filter === type ? 'bg-white/20' : 'bg-slate-100'}`}>{count}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-auto space-y-4">
            <div className="bg-slate-50 p-4 rounded-3xl border border-slate-100">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">إجمالي المكتشف</span>
              <div className="flex items-baseline gap-2 mt-1"><div className="text-3xl font-black text-blue-600">{files.length}</div><span className="text-xs text-slate-400 font-bold">ملف</span></div>
            </div>
          </div>
        </aside>

        {/* Main List */}
        <main className="flex-1 flex flex-col min-w-0 bg-slate-50 overflow-hidden">
          <div className="p-6 pb-0 flex gap-4 shrink-0">
            <div className="relative flex-1 group">
              <input type="text" placeholder="ابحث بالاسم..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pr-12 pl-4 py-4 bg-white border border-slate-200 rounded-3xl shadow-sm focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all placeholder-slate-300 font-bold text-lg text-right" dir="rtl" />
              <svg className="absolute right-4 top-4.5 w-6 h-6 text-slate-400 group-focus-within:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-6 scroll-smooth">
            {filteredFiles.length === 0 ? (
              <div className="col-span-full h-full flex flex-col items-center justify-center text-slate-400 gap-6 opacity-40 py-20">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-xl shadow-slate-200"><svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg></div>
                <div className="text-center"><p className="text-lg font-black text-slate-600 mb-2">لا يوجد نتائج</p></div>
              </div>
            ) : filteredFiles.map((file) => {
              const isSelected = selectedFile?.id === file.id;
              return (
                <div 
                  key={file.id} 
                  onClick={() => setSelectedFile(file)} 
                  onMouseEnter={() => setHoveredFile(file)}
                  onMouseLeave={() => setHoveredFile(null)}
                  className={`group bg-white p-5 rounded-[2rem] border-2 transition-all cursor-pointer hover:shadow-2xl hover:-translate-y-1 relative overflow-hidden flex flex-col min-h-[220px] ${isSelected ? 'border-blue-500 shadow-blue-100 ring-4 ring-blue-50' : 'border-slate-100 shadow-sm hover:border-blue-200'}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <FileIcon type={file.type} className="w-14 h-14" />
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-black text-slate-400 bg-slate-50 px-3 py-1.5 rounded-xl uppercase tracking-widest">{file.extension}</span>
                      <span className="text-[11px] font-black text-slate-500">{formatSize(file.size)}</span>
                    </div>
                  </div>

                  <h3 className="text-base font-black text-slate-800 break-all mb-3 text-right leading-snug block h-auto min-h-[44px] overflow-visible" dir="auto" title={file.name}>
                    {file.name || "ملف بدون اسم"}
                  </h3>
                  
                  <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      <span>{formatDate(file.lastModified)}</span>
                    </div>
                    {!file.handle && (
                      <span className="text-[8px] font-black text-amber-500 bg-amber-50 px-2 py-0.5 rounded-lg">مؤرشف</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        {/* COMPACT Floating Quick Preview Overlay */}
        {hoveredFile && !selectedFile && (
          <div 
            className="fixed pointer-events-none z-[100] bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl rounded-[1.8rem] p-4 w-[240px] flex flex-col gap-3 animate-in fade-in zoom-in duration-200 origin-bottom-left shadow-blue-200/40"
            style={{ 
              top: Math.min(mousePos.y + 15, window.innerHeight - 280), 
              left: Math.max(15, mousePos.x - 260) 
            }}
          >
             <div className="flex items-center gap-3">
                <FileIcon type={hoveredFile.type} className="w-10 h-10 shrink-0" />
                <div className="flex flex-col min-w-0">
                   <h4 className="text-[12px] font-black text-slate-800 truncate" dir="auto">{hoveredFile.name}</h4>
                   <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest truncate">{getFileTypeName(hoveredFile.type)}</span>
                </div>
             </div>
             
             <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center text-[9px] font-black">
                   <span className="text-slate-400 uppercase">الحجم</span>
                   <span className="text-slate-800">{formatSize(hoveredFile.size)}</span>
                </div>
                <div className="flex justify-between items-center text-[9px] font-black">
                   <span className="text-slate-400 uppercase">التعديل</span>
                   <span className="text-slate-800" dir="rtl">{new Date(hoveredFile.lastModified).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</span>
                </div>
                <div className="pt-1">
                   <p className="text-[9px] font-bold text-slate-500 break-all bg-slate-50 p-2 rounded-xl border border-slate-100 line-clamp-2">
                      {hoveredFile.path}
                   </p>
                </div>
             </div>
             <div className="text-center">
                <span className="text-[8px] font-black text-blue-500/70 animate-pulse">انقر للتفاصيل والفتح</span>
             </div>
          </div>
        )}

        {/* Right Sidebar - Details */}
        {selectedFile && (
          <aside className="w-[450px] bg-white border-s border-slate-200 flex flex-col shadow-2xl animate-in slide-in-from-right duration-300 z-20 shrink-0">
            <div className="p-6 border-b border-slate-100 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 min-w-0 group">
                  <FileIcon type={selectedFile.type} className="w-12 h-12 shrink-0" />
                  <h2 className="text-lg font-black text-slate-800 tracking-tight truncate min-w-0" dir="auto" title={selectedFile.name}>{selectedFile.name}</h2>
                </div>
                <button onClick={() => setSelectedFile(null)} className="p-2.5 hover:bg-slate-100 rounded-full transition-colors text-slate-400 shrink-0"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
              <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                   <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 space-y-5">
                      <div className="flex justify-between items-center pb-4 border-b border-slate-50">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">نوع المستند</span>
                        <div className="flex items-center gap-2">
                           <span className="text-[11px] font-black text-blue-600 px-3 py-1 bg-blue-50 rounded-lg">{selectedFile.type}</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center pb-4 border-b border-slate-50">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الحجم</span>
                        <span className="text-[11px] font-black text-slate-800">{formatSize(selectedFile.size)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">التاريخ</span>
                        <span className="text-[11px] font-bold text-slate-600" dir="rtl">{new Date(selectedFile.lastModified).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      </div>
                   </div>

                   <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">المسار</span>
                        <button 
                          onClick={() => copyPath(selectedFile.path)} 
                          className={`flex items-center gap-2 text-[9px] font-black uppercase px-4 py-2 rounded-xl transition-all duration-300 ${copyStatus ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-900 hover:text-white'}`}
                        >
                          {copyStatus ? 'تم' : 'نسخ'}
                        </button>
                      </div>
                      <p className="text-[11px] font-bold text-slate-400 break-all dir-ltr text-left leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                        {selectedFile.path}
                      </p>
                   </div>
              </div>
            </div>

            <div className="p-6 bg-white border-t border-slate-100 shrink-0">
              <button 
                onClick={() => openFile(selectedFile)} 
                disabled={!selectedFile.handle} 
                className={`w-full flex items-center justify-center gap-3 py-4 rounded-[1.5rem] text-sm font-black uppercase tracking-widest transition-all shadow-xl active:scale-[0.98] group ${selectedFile.handle ? 'bg-slate-900 hover:bg-black text-white' : 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none'}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                <span>فتح المستند الأصلي</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      <footer className="bg-white border-t border-slate-200 px-6 py-2.5 flex items-center justify-between text-[9px] text-slate-400 font-black uppercase tracking-[0.2em] shrink-0">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${progress.isScanning ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`}></div><span>{progress.isScanning ? 'جار الاستكشاف...' : 'النظام جاهز'}</span></div>
          {progress.isScanning && <div className="text-blue-600 font-black">Scanned: {progress.scannedCount}</div>}
        </div>
        <span className="opacity-70">Smart Doc Explorer Pro v2.9</span>
      </footer>
    </div>
  );
};

export default App;
